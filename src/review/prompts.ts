import type { ReviewComment, ReviewRecord } from "./types.js";

/**
 * Builds the follow-up prompt that asks the agent to address browser review comments.
 *
 * @param review Active review metadata, including id and git HEAD baseline.
 * @param comments Submitted comments that should be answered or fixed in this agent turn.
 * @returns User-facing prompt text sent back into pi for the agent to act on.
 */
export function buildReviewSubmissionPrompt(
  review: ReviewRecord,
  comments: ReviewComment[],
): string {
  const commentText = comments.map(formatComment).join("\n\n");

  return `Interactive code review ${review.id} was submitted against git HEAD ${review.headSha}.

Review comments:

${commentText}

Please address these review comments. For each comment, either make the necessary code changes or explain why no change is needed. When a general comment causes code changes, include addressedLocations in record_interactive_review_resolution so the browser shows agent notes on the changed diff lines. When you are done, call the record_interactive_review_resolution tool with the comment ids, resolution kind, summary, a small unified diff snippet in beforeAfter for any code changes, and addressedLocations for the changed lines. The review loop must continue until the user approves in the browser.`;
}

function formatComment(comment: ReviewComment): string {
  return `- id: ${comment.id}\n  location: ${formatLocation(comment)}\n  comment: ${comment.body}`;
}

function formatLocation(comment: ReviewComment): string {
  if (comment.filePath === undefined) {
    return "General";
  }

  const lineSuffix = comment.line === undefined ? "" : `:${comment.line.toString()}`;

  return `${comment.filePath}${lineSuffix} ${comment.side ?? "new"}`;
}
