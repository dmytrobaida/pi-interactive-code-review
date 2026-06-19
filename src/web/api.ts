import type {
  DraftComment,
  ReviewDetailPayload,
  ReviewListPayload,
  ReviewPayload,
  ReviewSettings,
} from "./types.js";

function getApiUrl(path: string): string {
  const baseUrl = getBrowserBaseUrl();

  return baseUrl === undefined ? path : new URL(path, baseUrl).toString();
}

function getBrowserBaseUrl(): string | undefined {
  const port = getLocalReviewPort();

  if (port !== undefined) {
    return `http://127.0.0.1:${port}`;
  }

  const { host, protocol } = window.location;

  if ((protocol === "http:" || protocol === "https:") && host.length > 0 && !host.startsWith(":")) {
    return `${protocol}//${host}`;
  }

  return undefined;
}

function getLocalReviewPort(): string | undefined {
  const { host, href, port } = window.location;

  if (isPort(port)) {
    return port;
  }

  const hostPort = /:(\d+)$/.exec(host)?.[1];

  if (hostPort !== undefined && isPort(hostPort)) {
    return hostPort;
  }

  const hrefPort = /^https?:\/\/[^/]*:(\d+)(?:\/|$)/.exec(href)?.[1];

  return hrefPort !== undefined && isPort(hrefPort) ? hrefPort : undefined;
}

function isPort(value: string): boolean {
  return /^\d+$/.test(value);
}

/**
 * Builds an absolute URL for local review API requests.
 *
 * @param path API route path beginning with `/`.
 * @returns Browser-safe URL for the local review server.
 */
export function getReviewApiUrl(path: string): string {
  return getApiUrl(path);
}

/**
 * Fetches the current review payload and project review settings from the local server.
 *
 * @returns Active review payload consumed by the browser UI.
 */
export async function fetchReview(): Promise<ReviewPayload> {
  const response = await fetch(getApiUrl("/api/review"));

  if (!response.ok) {
    throw new Error("Unable to load review.");
  }

  return (await response.json()) as ReviewPayload;
}

/**
 * Fetches all persisted review records for review-list navigation.
 *
 * @returns Reviews ordered for browser navigation.
 */
export async function fetchReviews(): Promise<ReviewListPayload> {
  const response = await fetch(getApiUrl("/api/reviews"));

  if (!response.ok) {
    throw new Error("Unable to load reviews.");
  }

  return (await response.json()) as ReviewListPayload;
}

/**
 * Fetches one persisted review record by id.
 *
 * @param id Review id from `.review/reviews`.
 * @returns Review detail payload.
 */
export async function fetchReviewById(id: string): Promise<ReviewDetailPayload> {
  const response = await fetch(getApiUrl(`/api/reviews/${encodeURIComponent(id)}`));

  if (!response.ok) {
    throw new Error("Unable to load review.");
  }

  return (await response.json()) as ReviewDetailPayload;
}

/**
 * Submits drafted browser comments to the extension server for agent follow-up.
 *
 * @param comments Line and general comments collected in the review UI.
 */
export async function submitComments(comments: DraftComment[]): Promise<void> {
  await postComments("/api/comments", comments);
}

/**
 * Sends one comment to the agent immediately without submitting the whole review batch.
 *
 * @param comment Comment or question to ask the agent about immediately.
 */
export async function askAgent(comment: DraftComment): Promise<void> {
  await postComments("/api/ask", [comment]);
}

async function postComments(path: string, comments: DraftComment[]): Promise<void> {
  const response = await fetch(getApiUrl(path), {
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

/**
 * Persists project review settings changed from the browser UI.
 *
 * @param settings Partial settings update to save server-side.
 */
export async function updateReviewSettings(settings: Partial<ReviewSettings>): Promise<void> {
  const response = await fetch(getApiUrl("/api/settings"), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(settings),
  });

  if (!response.ok) {
    throw new Error("Unable to update review settings.");
  }
}

/** Marks the active review as approved on the extension server. */
export async function approveReview(): Promise<void> {
  const response = await fetch(getApiUrl("/api/approve"), { method: "POST" });

  if (!response.ok) {
    throw new Error("Unable to approve review.");
  }
}
