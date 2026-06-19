import path from "node:path";

import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import open from "open";

import {
  type CommentSubmissionMode,
  ReviewServer,
  type SubmittedCommentInput,
} from "../server/review-server.js";
import { parseCodeReviewCommand, resolveSelectionFiles } from "./command.js";
import { GitReviewSource, type ReviewFileSelection } from "./git.js";
import { buildReviewSubmissionPrompt } from "./prompts.js";
import { registerReviewTools } from "./review-tools.js";
import { SettingsStore } from "./settings.js";
import { formatSettingsOptions, toggleSelectedSetting } from "./settings-options.js";
import { hashDiff, ReviewStore } from "./store.js";
import type { ReviewRecord, ReviewSettings } from "./types.js";

/** Coordinates pi events, browser review state, and agent follow-up prompts. */
export class ReviewCoordinator {
  private changedSinceLastOffer = false;
  private currentReview?: ReviewRecord;
  private currentTouchedFiles = new Set<string>();
  private lastSubmissionMode: CommentSubmissionMode = "review";
  private lastTouchedFiles: string[] = [];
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
        this.recordTouchedFile(event.input.path);
      }
    });

    this.pi.on("agent_end", async (_event, ctx): Promise<void> => {
      await this.handleAgentEnd(ctx);
    });

    this.pi.on("session_shutdown", (): void => {
      this.server?.stop();
    });

    this.pi.registerCommand("code-review", {
      description: "Start, reopen, or configure the interactive browser code review",
      handler: async (args, ctx): Promise<void> => {
        await ctx.waitForIdle();
        await this.handleCodeReviewCommand(args, ctx);
      },
    });

    registerReviewTools(this.pi, {
      getCurrentReview: (): ReviewRecord | undefined => this.currentReview,
      recordResolution: async (resolution): Promise<ReviewRecord> =>
        this.recordResolution(resolution),
      startReview: (): void => {
        this.pi.sendUserMessage("/code-review", { deliverAs: "followUp" });
      },
    });
  }

  private recordTouchedFile(value: unknown): void {
    if (typeof value !== "string" || value.length === 0) {
      return;
    }

    this.currentTouchedFiles.add(normalizeTouchedPath(value, this.cwd));
  }

  private async handleCodeReviewCommand(args: string, ctx: ExtensionContext): Promise<void> {
    const command = parseCodeReviewCommand(args);

    if (command.subcommand === "settings") {
      await this.configure(ctx);

      return;
    }

    await this.startOrOpenReview(ctx, true, command.selection);
  }

  private async recordResolution(
    resolution: Parameters<ReviewStore["addResolution"]>[1],
  ): Promise<ReviewRecord> {
    if (this.currentReview === undefined) {
      throw new Error("No active interactive review is open.");
    }

    this.currentReview = await this.reviewStore.addResolution(this.currentReview, resolution);
    this.server?.publish("review-updated");

    return this.currentReview;
  }

  private async handleAgentEnd(ctx: ExtensionContext): Promise<void> {
    this.lastTouchedFiles = [...this.currentTouchedFiles];
    this.currentTouchedFiles.clear();

    if (this.currentReview?.status === "awaiting-agent") {
      await this.refreshReviewAfterAgent(ctx);

      return;
    }

    const settings = await this.getSettings();

    if (!this.changedSinceLastOffer || this.currentReview?.status === "awaiting-review") {
      return;
    }

    this.changedSinceLastOffer = false;

    if (settings.autoAskReview) {
      await this.startOrOpenReview(ctx, settings.autoOpenBrowser, { scope: "all" });

      return;
    }

    if (!ctx.hasUI) {
      ctx.ui.notify("The agent changed files. Run /code-review to review them.", "info");

      return;
    }

    const shouldReview = await ctx.ui.confirm(
      "Review generated code?",
      "The agent changed files. Start an interactive browser review?",
    );

    if (shouldReview) {
      await this.startOrOpenReview(ctx, settings.autoOpenBrowser, { scope: "all" });
    }
  }

  private async startOrOpenReview(
    ctx: ExtensionContext,
    shouldOpenBrowser: boolean,
    selection: ReviewFileSelection,
  ): Promise<void> {
    try {
      const resolvedSelection = resolveSelectionFiles(selection, this.lastTouchedFiles);

      await this.git.requireGitRepo();
      await this.reviewStore.cleanupInactiveReviews(this.currentReview?.id);
      const review = await this.getReviewToOpen(resolvedSelection);
      const url = await this.ensureServer(review);

      if (shouldOpenBrowser) {
        await open(url);
      } else {
        await this.offerBrowserOpen(ctx, url);
      }

      ctx.ui.notify(`Interactive review ready: ${url}`, "info");
    } catch (error) {
      ctx.ui.notify(
        error instanceof Error ? error.message : "Unable to start interactive review",
        "error",
      );
    }
  }

  private async offerBrowserOpen(ctx: ExtensionContext, url: string): Promise<void> {
    ctx.ui.notify(`Interactive review URL: ${url}`, "info");

    if (!ctx.hasUI) {
      return;
    }

    const shouldOpen = await ctx.ui.confirm(
      "Open review in browser?",
      `Press Enter to open the review page, or cancel and open it manually: ${url}`,
    );

    if (shouldOpen) {
      await open(url);
    }
  }

  private async getReviewToOpen(selection: ReviewFileSelection): Promise<ReviewRecord> {
    if (
      this.currentReview === undefined ||
      this.currentReview.status === "approved" ||
      this.currentReview.status === "abandoned"
    ) {
      return this.createReview(selection);
    }

    if (this.currentReview.status === "awaiting-agent") {
      return this.currentReview;
    }

    if (this.currentReview.fileScope !== selection.scope) {
      return this.replaceCurrentReview(selection);
    }

    const isFreshReview = await this.isCurrentReviewStillFresh(this.currentReview, selection);

    return isFreshReview ? this.currentReview : this.replaceCurrentReview(selection);
  }

  private async replaceCurrentReview(selection: ReviewFileSelection): Promise<ReviewRecord> {
    if (this.currentReview !== undefined) {
      this.currentReview = await this.reviewStore.abandonOrDelete(this.currentReview);
    }

    return this.createReview(selection);
  }

  private async isCurrentReviewStillFresh(
    review: ReviewRecord,
    selection: ReviewFileSelection,
  ): Promise<boolean> {
    const currentDiff = await this.git.getDiff(selection);
    const currentDiffHash = hashDiff(currentDiff);
    const reviewDiffHash = review.iterations.at(-1)?.diffHash;

    return reviewDiffHash === currentDiffHash;
  }

  private async createReview(selection: ReviewFileSelection): Promise<ReviewRecord> {
    const changedFiles = await this.git.getChangedFiles(selection);

    if (changedFiles.length === 0) {
      throw new Error("No git changes found to review.");
    }

    const headSha = await this.git.getHeadSha();
    const diff = await this.git.getDiff({ files: changedFiles, scope: selection.scope });

    this.currentReview = await this.reviewStore.create(headSha, diff, selection.scope);

    return this.currentReview;
  }

  private async ensureServer(review: ReviewRecord): Promise<string> {
    this.server ??= new ReviewServer({
      getReview: (): ReviewRecord | undefined => this.currentReview,
      getReviewById: async (id): Promise<ReviewRecord | undefined> => {
        try {
          return await this.reviewStore.load(id);
        } catch {
          return undefined;
        }
      },
      getReviews: (): Promise<ReviewRecord[]> => this.reviewStore.listAll(),
      getSettings: (): Promise<ReviewSettings> => this.getSettings(),
      submitComments: (comments, mode): Promise<void> => this.submitComments(comments, mode),
      approve: (): Promise<void> => this.approve(),
      updateSettings: (settings): Promise<void> => this.updateSettings(settings),
    });

    const baseUrl = await this.server.start();

    this.currentReview = review;

    return `${baseUrl}/review/${review.id}/files`;
  }

  private async submitComments(
    comments: SubmittedCommentInput[],
    mode: CommentSubmissionMode,
  ): Promise<void> {
    if (this.currentReview === undefined || comments.length === 0) {
      return;
    }

    this.lastSubmissionMode = mode;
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

    const diff = await this.git.getDiff({ scope: this.currentReview.fileScope });

    this.currentReview = await this.reviewStore.addIteration(this.currentReview, diff);
    this.server?.publish("review-updated");

    const settings = await this.getSettings();

    if (this.lastSubmissionMode === "ask") {
      this.lastSubmissionMode = "review";

      return;
    }

    if (ctx.hasUI) {
      const shouldReview = await ctx.ui.confirm(
        "Review updated changes?",
        "The agent addressed review feedback. Reopen the browser review?",
      );

      if (shouldReview) {
        await this.startOrOpenReview(ctx, settings.autoOpenBrowser, {
          scope: this.currentReview.fileScope,
        });
      }
    } else if (settings.autoOpenBrowser) {
      await this.startOrOpenReview(ctx, true, { scope: this.currentReview.fileScope });
    }
  }

  private async configure(ctx: ExtensionContext): Promise<void> {
    const settings = await this.getSettings();
    const choice = await ctx.ui.select(
      "Interactive code review setting",
      formatSettingsOptions(settings),
    );

    if (choice === undefined) {
      return;
    }

    toggleSelectedSetting(settings, choice);
    await this.settingsStore.save(settings);
    this.settings = settings;
    ctx.ui.notify("Interactive code review settings saved.", "info");
  }

  private async getSettings(): Promise<ReviewSettings> {
    this.settings ??= await this.settingsStore.load();

    return this.settings;
  }
}

function normalizeTouchedPath(value: string, cwd: string): string {
  const absolutePath = path.isAbsolute(value) ? value : path.resolve(cwd, value);
  const relativePath = path.relative(cwd, absolutePath);

  return isOutsideDirectory(relativePath) ? absolutePath : relativePath;
}

function isOutsideDirectory(relativePath: string): boolean {
  return relativePath.startsWith("..") || path.isAbsolute(relativePath);
}
