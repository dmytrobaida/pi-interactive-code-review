import type { DraftComment, ReviewPayload } from "./types.js";

/**
 * Fetches the current review payload and project review settings from the local server.
 *
 * @returns Active review payload consumed by the browser UI.
 */
export async function fetchReview(): Promise<ReviewPayload> {
  const response = await fetch("/api/review");

  if (!response.ok) {
    throw new Error("Unable to load review.");
  }

  return (await response.json()) as ReviewPayload;
}

/**
 * Submits drafted browser comments to the extension server for agent follow-up.
 *
 * @param comments Line and general comments collected in the review UI.
 */
export async function submitComments(comments: DraftComment[]): Promise<void> {
  const response = await fetch("/api/comments", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      comments: comments.map((comment) => ({
        body: comment.body,
        filePath: comment.filePath,
        line: comment.line,
        side: comment.side,
      })),
    }),
  });

  if (!response.ok) {
    throw new Error("Unable to submit comments.");
  }
}

/** Marks the active review as approved on the extension server. */
export async function approveReview(): Promise<void> {
  const response = await fetch("/api/approve", { method: "POST" });

  if (!response.ok) {
    throw new Error("Unable to approve review.");
  }
}
