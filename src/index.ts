import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";

type ChangedFile = {
  path: string;
  source: string;
};

const REVIEW_COMMAND = "review-generated-code";

/**
 * Registers the interactive code review extension.
 *
 * @param pi Pi extension API.
 */
export default function registerInteractiveCodeReview(pi: ExtensionAPI): void {
  const review = new ReviewCoordinator(pi);

  review.register();
}

class ReviewCoordinator {
  private readonly changedFiles = new Map<string, ChangedFile>();

  public constructor(private readonly pi: ExtensionAPI) {}

  public register(): void {
    this.pi.on("tool_call", (event): void => {
      this.recordToolChange(event.toolName, event.input);
    });

    this.pi.on("agent_end", async (_event, ctx): Promise<void> => {
      await this.offerReview(ctx);
    });

    this.pi.registerCommand(REVIEW_COMMAND, {
      description: "Start an interactive review for files changed by the last agent run",
      handler: async (_args, ctx): Promise<void> => {
        await ctx.waitForIdle();
        await this.startReview(ctx);
      },
    });

    this.pi.registerTool({
      name: "start_interactive_code_review",
      label: "Start Interactive Code Review",
      description: "Start an interactive code review for files changed by recent agent work.",
      parameters: Type.Object({}),
      execute: (): Promise<{
        content: { type: "text"; text: string }[];
        details: Record<string, never>;
      }> => {
        this.pi.sendUserMessage(`/${REVIEW_COMMAND}`, { deliverAs: "followUp" });

        return Promise.resolve({
          content: [
            {
              type: "text",
              text: `Queued /${REVIEW_COMMAND} as a follow-up command.`,
            },
          ],
          details: {},
        });
      },
    });
  }

  private recordToolChange(toolName: string, input: unknown): void {
    if (toolName !== "write" && toolName !== "edit") {
      return;
    }

    const path = getStringProperty(input, "path");

    if (path === undefined) {
      return;
    }

    this.changedFiles.set(path, { path, source: toolName });
  }

  private async offerReview(ctx: ExtensionContext): Promise<void> {
    if (!ctx.hasUI || this.changedFiles.size === 0) {
      return;
    }

    const files = this.getChangedFilePaths();
    const shouldReview = await ctx.ui.confirm(
      "Review generated code?",
      `The agent changed ${files.length.toString()} file(s). Start an interactive review now?`,
    );

    if (!shouldReview) {
      return;
    }

    await this.startReview(ctx);
  }

  private async startReview(ctx: ExtensionContext): Promise<void> {
    const files = this.getChangedFilePaths();

    if (files.length === 0) {
      ctx.ui.notify("No generated file changes have been tracked yet.", "info");

      return;
    }

    const selectedFiles = await this.selectFiles(ctx, files);

    if (selectedFiles.length === 0) {
      return;
    }

    this.changedFiles.clear();

    this.pi.sendUserMessage(buildReviewPrompt(selectedFiles), { deliverAs: "followUp" });
  }

  private async selectFiles(ctx: ExtensionContext, files: string[]): Promise<string[]> {
    if (!ctx.hasUI || files.length === 1) {
      return files;
    }

    const choices = ["Review all files", ...files];
    const choice = await ctx.ui.select("Choose files to review", choices);

    if (choice === undefined) {
      return [];
    }

    if (choice === choices[0]) {
      return files;
    }

    return [choice];
  }

  private getChangedFilePaths(): string[] {
    return Array.from(this.changedFiles.values())
      .map((file) => file.path)
      .sort((a, b) => a.localeCompare(b));
  }
}

function getStringProperty(value: unknown, property: string): string | undefined {
  if (!isRecord(value)) {
    return undefined;
  }

  const propertyValue = value[property];

  return typeof propertyValue === "string" ? propertyValue : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function buildReviewPrompt(files: string[]): string {
  const fileList = files.map((file) => `- ${file}`).join("\n");

  return `Please perform an interactive code review of the agent-generated changes in these files:\n\n${fileList}\n\nFocus on correctness, regressions, missed edge cases, maintainability, and whether the implementation matches the user's request. Ask me before making any review-driven changes.`;
}
