import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import open from "open";
import { Type } from "typebox";

import { ReviewServer, type SubmittedCommentInput } from "../server/review-server.js";
import { GitReviewSource } from "./git.js";
import { buildReviewSubmissionPrompt } from "./prompts.js";
import { SettingsStore } from "./settings.js";
import { hashDiff, ReviewStore } from "./store.js";
import type { ReviewRecord, ReviewSettings } from "./types.js";

const REVIEW_COMMAND = "review-generated-code";
const SETTINGS_COMMAND = "interactive-code-review-settings";

/** Coordinates pi events, browser review state, and agent follow-up prompts. */
export class ReviewCoordinator {
  private changedSinceLastOffer = false;
  private currentReview?: ReviewRecord;
  private server?: ReviewServer;
  private settings?: ReviewSettings;
  private readonly settingsStore: SettingsStore;
  private readonly reviewStore: ReviewStore;
  private readonly git: GitReviewSource;

  /**
   * Creates the coordinator for one pi session and project directory.
   *
   * @param pi Pi extension API used for events, commands, tools, and agent messages.
   * @param cwd Project working directory where git and `.review` state live.
   */
  public constructor(
    private readonly pi: ExtensionAPI,
    private readonly cwd: string,
  ) {
    this.settingsStore = new SettingsStore(cwd);
    this.reviewStore = new ReviewStore(this.settingsStore);
    this.git = new GitReviewSource(pi, cwd);
  }

  /** Registers event handlers, slash commands, and review-related agent tools. */
  public register(): void {
    void this.reviewStore.cleanupInactiveReviews();

    this.pi.on("tool_call", (event): void => {
      if (event.toolName === "write" || event.toolName === "edit") {
        this.changedSinceLastOffer = true;
      }
    });

    this.pi.on("agent_end", async (_event, ctx): Promise<void> => {
      await this.handleAgentEnd(ctx);
    });

    this.pi.on("session_shutdown", (): void => {
      this.server?.stop();
    });

    this.pi.registerCommand(REVIEW_COMMAND, {
      description: "Start or reopen the interactive browser code review",
      handler: async (_args, ctx): Promise<void> => {
        await ctx.waitForIdle();
        await this.startOrOpenReview(ctx, true);
      },
    });

    this.pi.registerCommand(SETTINGS_COMMAND, {
      description: "Configure interactive code review settings for this project",
      handler: async (_args, ctx): Promise<void> => {
        await this.configure(ctx);
      },
    });

    this.registerTools();
  }

  private registerTools(): void {
    this.pi.registerTool({
      name: "start_interactive_code_review",
      label: "Start Interactive Code Review",
      description: "Start or reopen the browser-based interactive code review.",
      parameters: Type.Object({}),
      execute: (): Promise<{ content: { type: "text"; text: string }[]; details: object }> => {
        this.pi.sendUserMessage(`/${REVIEW_COMMAND}`, { deliverAs: "followUp" });

        return Promise.resolve({
          content: [{ type: "text", text: `Queued /${REVIEW_COMMAND}.` }],
          details: {},
        });
      },
    });

    this.pi.registerTool({
      name: "record_interactive_review_resolution",
      label: "Record Review Resolution",
      description:
        "Record how the agent addressed interactive review comments after answering or changing code.",
      parameters: Type.Object({
        commentIds: Type.Array(Type.String()),
        kind: Type.Union([
          Type.Literal("fixed"),
          Type.Literal("answered"),
          Type.Literal("wont-fix"),
        ]),
        summary: Type.String(),
        beforeAfter: Type.Optional(Type.String()),
      }),
      execute: async (
        _toolCallId,
        params,
      ): Promise<{ content: { type: "text"; text: string }[]; details: object }> => {
        if (this.currentReview === undefined) {
          return {
            content: [{ type: "text", text: "No active interactive review is open." }],
            details: {},
          };
        }

        this.currentReview = await this.reviewStore.addResolution(this.currentReview, {
          commentIds: params.commentIds,
          kind: params.kind,
          summary: params.summary,
          beforeAfter: params.beforeAfter,
        });
        this.server?.publish("review-updated");

        return {
          content: [{ type: "text", text: "Recorded interactive review resolution." }],
          details: { reviewId: this.currentReview.id },
        };
      },
    });
  }

  private async handleAgentEnd(ctx: ExtensionContext): Promise<void> {
    if (this.currentReview?.status === "awaiting-agent") {
      await this.refreshReviewAfterAgent(ctx);

      return;
    }

    const settings = await this.getSettings();

    if (
      !settings.autoAskReview ||
      !this.changedSinceLastOffer ||
      this.currentReview?.status === "awaiting-review"
    ) {
      return;
    }

    this.changedSinceLastOffer = false;

    if (!ctx.hasUI) {
      await this.startOrOpenReview(ctx, settings.autoOpenBrowser);

      return;
    }

    const shouldReview = await ctx.ui.confirm(
      "Review generated code?",
      "The agent changed files. Open an interactive browser review?",
    );

    if (shouldReview) {
      await this.startOrOpenReview(ctx, settings.autoOpenBrowser);
    }
  }

  private async startOrOpenReview(
    ctx: ExtensionContext,
    shouldOpenBrowser: boolean,
  ): Promise<void> {
    try {
      await this.git.requireGitRepo();
      await this.reviewStore.cleanupInactiveReviews(this.currentReview?.id);
      const review = await this.getReviewToOpen();
      const url = await this.ensureServer(review);

      if (shouldOpenBrowser) {
        await open(url);
      }

      ctx.ui.notify(`Interactive review ready: ${url}`, "info");
    } catch (error) {
      ctx.ui.notify(
        error instanceof Error ? error.message : "Unable to start interactive review",
        "error",
      );
    }
  }

  private async getReviewToOpen(): Promise<ReviewRecord> {
    if (
      this.currentReview === undefined ||
      this.currentReview.status === "approved" ||
      this.currentReview.status === "abandoned"
    ) {
      return this.createReview();
    }

    if (this.currentReview.status === "awaiting-agent") {
      return this.currentReview;
    }

    const isFreshReview = await this.isCurrentReviewStillFresh(this.currentReview);

    if (isFreshReview) {
      return this.currentReview;
    }

    this.currentReview = await this.reviewStore.abandonOrDelete(this.currentReview);

    return this.createReview();
  }

  private async isCurrentReviewStillFresh(review: ReviewRecord): Promise<boolean> {
    const currentDiff = await this.git.getDiff();
    const currentDiffHash = hashDiff(currentDiff);
    const reviewDiffHash = review.iterations.at(-1)?.diffHash;

    return reviewDiffHash === currentDiffHash;
  }

  private async createReview(): Promise<ReviewRecord> {
    const changedFiles = await this.git.getChangedFiles();

    if (changedFiles.length === 0) {
      throw new Error("No git changes found to review.");
    }

    const headSha = await this.git.getHeadSha();
    const diff = await this.git.getDiff(changedFiles);

    this.currentReview = await this.reviewStore.create(headSha, diff);

    return this.currentReview;
  }

  private async ensureServer(review: ReviewRecord): Promise<string> {
    this.server ??= new ReviewServer({
      getHistoricalReviews: (activeReview, settings): Promise<ReviewRecord[]> =>
        settings.showHistoricalDiscussions
          ? this.reviewStore.listHistorical(activeReview.id)
          : Promise.resolve([]),
      getReview: (): ReviewRecord | undefined => this.currentReview,
      getSettings: (): Promise<ReviewSettings> => this.getSettings(),
      submitComments: (comments): Promise<void> => this.submitComments(comments),
      approve: (): Promise<void> => this.approve(),
      updateSettings: (settings): Promise<void> => this.updateSettings(settings),
    });

    const baseUrl = await this.server.start();

    this.currentReview = review;

    return `${baseUrl}/review/${review.id}`;
  }

  private async submitComments(comments: SubmittedCommentInput[]): Promise<void> {
    if (this.currentReview === undefined || comments.length === 0) {
      return;
    }

    this.currentReview = await this.reviewStore.addSubmittedComments(this.currentReview, comments);
    const submittedIds = new Set(this.currentReview.iterations.at(-1)?.submittedCommentIds ?? []);
    const submitted = this.currentReview.comments.filter((comment) => submittedIds.has(comment.id));

    this.pi.sendUserMessage(buildReviewSubmissionPrompt(this.currentReview, submitted), {
      deliverAs: "followUp",
    });
  }

  private async approve(): Promise<void> {
    if (this.currentReview === undefined) {
      return;
    }

    this.currentReview = await this.reviewStore.approve(this.currentReview);
  }

  private async updateSettings(settings: Partial<ReviewSettings>): Promise<void> {
    const current = await this.getSettings();

    this.settings = { ...current, ...settings };
    await this.settingsStore.save(this.settings);
  }

  private async refreshReviewAfterAgent(ctx: ExtensionContext): Promise<void> {
    if (this.currentReview === undefined) {
      return;
    }

    const diff = await this.git.getDiff();

    this.currentReview = await this.reviewStore.addIteration(this.currentReview, diff);
    this.server?.publish("review-updated");

    const settings = await this.getSettings();

    if (ctx.hasUI) {
      const shouldReview = await ctx.ui.confirm(
        "Review updated changes?",
        "The agent addressed review feedback. Reopen the browser review?",
      );

      if (shouldReview) {
        await this.startOrOpenReview(ctx, settings.autoOpenBrowser);
      }
    } else if (settings.autoOpenBrowser) {
      await this.startOrOpenReview(ctx, true);
    }
  }

  private async configure(ctx: ExtensionContext): Promise<void> {
    const settings = await this.getSettings();
    const choice = await ctx.ui.select("Interactive code review setting", [
      `autoAskReview: ${String(settings.autoAskReview)}`,
      `autoOpenBrowser: ${String(settings.autoOpenBrowser)}`,
      `commentMode: ${settings.commentMode}`,
      `diffView: ${settings.diffView}`,
      `showHistoricalDiscussions: ${String(settings.showHistoricalDiscussions)}`,
    ]);

    if (choice === undefined) {
      return;
    }

    if (choice.startsWith("autoAskReview")) {
      settings.autoAskReview = !settings.autoAskReview;
    } else if (choice.startsWith("autoOpenBrowser")) {
      settings.autoOpenBrowser = !settings.autoOpenBrowser;
    } else if (choice.startsWith("commentMode")) {
      settings.commentMode = settings.commentMode === "batch" ? "interactive" : "batch";
    } else if (choice.startsWith("diffView")) {
      settings.diffView = settings.diffView === "split" ? "unified" : "split";
    } else if (choice.startsWith("showHistoricalDiscussions")) {
      settings.showHistoricalDiscussions = !settings.showHistoricalDiscussions;
    }

    await this.settingsStore.save(settings);
    this.settings = settings;
    ctx.ui.notify("Interactive code review settings saved.", "info");
  }

  private async getSettings(): Promise<ReviewSettings> {
    this.settings ??= await this.settingsStore.load();

    return this.settings;
  }
}
