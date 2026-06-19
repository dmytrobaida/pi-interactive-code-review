import type { ReviewComment, ReviewRecord, ReviewResolution } from "@web/types.js";
import type { FC, ReactNode } from "react";

import { ReviewNavigation } from "./components/ReviewNavigation.js";

type ReviewConversationPageProps = {
  isActive: boolean;
  review: ReviewRecord;
};

/**
 * Shows review-level discussion and lifecycle events separately from file diffs.
 */
export const ReviewConversationPage: FC<ReviewConversationPageProps> = ({ isActive, review }) => {
  const events = getReviewEvents(review);

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-950">
      <div className="mx-auto max-w-5xl space-y-4">
        <ReviewNavigation isActive={isActive} review={review} />
        <section className="rounded-lg bg-white p-5 shadow">
          <h1 className="text-xl font-semibold">Review {review.id}</h1>
          <p className="mt-1 text-sm text-slate-600">
            {isActive ? "Active review" : "Readonly historical review"} · {review.status} ·{" "}
            {review.fileScope}
          </p>
        </section>
        <section className="space-y-3">
          {events.map((event) => (
            <article className="rounded-lg bg-white p-4 shadow" key={event.key}>
              <div className="text-xs font-medium text-slate-500">{event.meta}</div>
              {event.node}
            </article>
          ))}
        </section>
      </div>
    </main>
  );
};

type ReviewEvent = {
  key: string;
  meta: string;
  node: ReactNode;
};

function getReviewEvents(review: ReviewRecord): ReviewEvent[] {
  const events: ReviewEvent[] = [
    {
      key: `${review.id}-created`,
      meta: formatDateTime(review.createdAt),
      node: <p className="text-sm">Review created against {review.headSha.slice(0, 12)}.</p>,
    },
    ...review.comments.map((comment) => getCommentEvent(comment)),
    ...review.resolutions.map((resolution) => getResolutionEvent(resolution)),
    ...review.iterations.slice(1).map((iteration) => ({
      key: `${review.id}-iteration-${iteration.id.toString()}`,
      meta: formatDateTime(iteration.createdAt),
      node: (
        <p className="text-sm">
          Agent response recorded; diff iteration {iteration.id.toString()} created.
        </p>
      ),
    })),
  ];

  if (review.approvedAt !== undefined) {
    events.push({
      key: `${review.id}-approved`,
      meta: formatDateTime(review.approvedAt),
      node: <p className="text-sm">Review approved.</p>,
    });
  }

  return events.sort((left, right) => left.meta.localeCompare(right.meta));
}

function getCommentEvent(comment: ReviewComment): ReviewEvent {
  return {
    key: comment.id,
    meta: formatDateTime(comment.createdAt),
    node: (
      <div>
        <div className="text-sm font-medium">Comment · {formatLocation(comment)}</div>
        <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{comment.body}</p>
      </div>
    ),
  };
}

function getResolutionEvent(resolution: ReviewResolution): ReviewEvent {
  return {
    key: resolution.id,
    meta: formatDateTime(resolution.createdAt),
    node: (
      <div>
        <div className="text-sm font-medium">Agent {resolution.kind}</div>
        <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{resolution.summary}</p>
      </div>
    ),
  };
}

function formatLocation(comment: ReviewComment): string {
  if (comment.filePath === undefined) {
    return "General";
  }

  return comment.line === undefined
    ? comment.filePath
    : `${comment.filePath}:${comment.line.toString()} ${comment.side ?? "new"}`;
}

function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}
