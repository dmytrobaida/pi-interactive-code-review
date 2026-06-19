import type { ReviewRecord } from "@web/types.js";
import type { FC } from "react";

type ReviewListPageProps = {
  activeReviewId?: string;
  reviews: ReviewRecord[];
};

/**
 * Lists persisted reviews so users can open active or historical review records.
 */
export const ReviewListPage: FC<ReviewListPageProps> = ({ activeReviewId, reviews }) => (
  <main className="min-h-screen bg-slate-100 p-6 text-slate-950">
    <div className="mx-auto max-w-5xl space-y-4">
      <h1 className="text-2xl font-semibold">Interactive reviews</h1>
      {reviews.length === 0 ? (
        <p className="rounded-lg bg-white p-4 text-slate-600 shadow">No reviews found.</p>
      ) : (
        <div className="space-y-3">
          {reviews.map((review) => (
            <a
              className="block rounded-lg bg-white p-4 shadow transition hover:bg-blue-50"
              href={`/review/${review.id}/conversation`}
              key={review.id}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="font-mono text-sm font-semibold">{review.id}</div>
                  <div className="mt-1 text-sm text-slate-600">
                    {review.comments.length.toString()} comments ·{" "}
                    {review.resolutions.length.toString()} resolutions ·{" "}
                    {review.iterations.length.toString()} iterations
                  </div>
                </div>
                <div className="text-right text-sm">
                  <span className={getStatusClassName(review.status, review.id === activeReviewId)}>
                    {review.id === activeReviewId ? "active" : review.status}
                  </span>
                  <div className="mt-1 text-xs text-slate-500">
                    Updated {formatDateTime(review.updatedAt)}
                  </div>
                </div>
              </div>
            </a>
          ))}
        </div>
      )}
    </div>
  </main>
);

function getStatusClassName(status: ReviewRecord["status"], isActive: boolean): string {
  const baseClassName = "rounded-full px-2 py-1 text-xs font-medium";

  if (isActive) {
    return `${baseClassName} bg-blue-100 text-blue-800`;
  }

  if (status === "approved") {
    return `${baseClassName} bg-emerald-100 text-emerald-800`;
  }

  if (status === "abandoned") {
    return `${baseClassName} bg-slate-100 text-slate-700`;
  }

  return `${baseClassName} bg-amber-100 text-amber-800`;
}

function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}
