import type { FC } from "react";

import { approveReview } from "../../../api.js";
import type { ReviewRecord } from "../../../types.js";

type ReviewHeaderProps = {
  onReload: () => Promise<void>;
  review: ReviewRecord;
};

/**
 * Renders review identity, status, and the approve action.
 * @returns Rendered React element.
 *
 */
export const ReviewHeader: FC<ReviewHeaderProps> = ({ onReload, review }) => (
  <header className="sticky top-0 z-10 border-b border-slate-300 bg-white/95 px-6 py-4 shadow-sm backdrop-blur">
    <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
      <div>
        <h1 className="text-xl font-semibold">Interactive Code Review</h1>
        <p className="text-sm text-slate-600">
          Review {review.id} · HEAD {review.headSha.slice(0, 12)} · {review.status}
        </p>
      </div>
      <button
        className="rounded-md bg-emerald-600 px-4 py-2 font-medium text-white disabled:bg-slate-400"
        disabled={review.status === "approved" || review.status === "awaiting-agent"}
        onClick={() => void approveReview().then(onReload)}
      >
        Approve
      </button>
    </div>
  </header>
);
