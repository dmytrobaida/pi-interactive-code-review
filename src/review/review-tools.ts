import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";

import type { ReviewRecord, ReviewResolution } from "./types.js";

type ToolResult = { content: { type: "text"; text: string }[]; details: object };

type ReviewToolHandlers = {
  getCurrentReview: () => ReviewRecord | undefined;
  recordResolution: (
    resolution: Omit<ReviewResolution, "id" | "createdAt">,
  ) => Promise<ReviewRecord>;
  startReview: () => void;
};

/**
 * Registers agent-facing tools used by the browser review loop.
 *
 * @param pi Pi extension API that owns tool registration.
 * @param handlers Coordinator callbacks used by tool implementations.
 */
// eslint-disable-next-line max-lines-per-function -- Tool schemas are easier to audit when kept beside their handlers.
export function registerReviewTools(pi: ExtensionAPI, handlers: ReviewToolHandlers): void {
  pi.registerTool({
    name: "start_interactive_code_review",
    label: "Start Interactive Code Review",
    description: "Start or reopen the browser-based interactive code review.",
    parameters: Type.Object({}),
    execute: (): Promise<ToolResult> => {
      handlers.startReview();

      return Promise.resolve({
        content: [{ type: "text", text: "Queued /code-review." }],
        details: {},
      });
    },
  });

  pi.registerTool({
    name: "record_interactive_review_resolution",
    label: "Record Review Resolution",
    description:
      "Record how the agent addressed interactive review comments. Include addressedLocations for changed diff lines. If code changed, beforeAfter must be a small unified diff snippet, not a prose explanation.",
    parameters: Type.Object({
      commentIds: Type.Array(Type.String()),
      kind: Type.Union([Type.Literal("fixed"), Type.Literal("answered"), Type.Literal("wont-fix")]),
      summary: Type.String(),
      addressedLocations: Type.Optional(
        Type.Array(
          Type.Object({
            body: Type.Optional(Type.String()),
            filePath: Type.String(),
            line: Type.Number(),
            side: Type.Optional(Type.Union([Type.Literal("old"), Type.Literal("new")])),
          }),
        ),
      ),
      beforeAfter: Type.Optional(
        Type.String({
          description:
            "Small unified diff snippet for code changes. Do not use prose like 'Before:'/'After:' explanations.",
        }),
      ),
    }),
    execute: async (_toolCallId, params): Promise<ToolResult> => {
      if (handlers.getCurrentReview() === undefined) {
        return {
          content: [{ type: "text", text: "No active interactive review is open." }],
          details: {},
        };
      }

      const review = await handlers.recordResolution({
        commentIds: params.commentIds,
        kind: params.kind,
        summary: params.summary,
        addressedLocations: params.addressedLocations,
        beforeAfter: params.beforeAfter,
      });

      return {
        content: [{ type: "text", text: "Recorded interactive review resolution." }],
        details: { reviewId: review.id },
      };
    },
  });
}
