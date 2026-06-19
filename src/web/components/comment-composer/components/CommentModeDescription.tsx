import type { FC } from "react";

import type { ReviewSettings } from "../../../types.js";

type CommentModeDescriptionProps = {
  mode: ReviewSettings["commentMode"];
};

/**
 * Explains whether line comments are batched or sent immediately.
 * @returns Rendered React element.
 *
 */
export const CommentModeDescription: FC<CommentModeDescriptionProps> = ({ mode }) => (
  <p className="mt-1 text-xs text-slate-500">
    {mode === "interactive"
      ? "Comments are sent to the agent immediately."
      : "Comments are drafted until you submit the review."}
  </p>
);
