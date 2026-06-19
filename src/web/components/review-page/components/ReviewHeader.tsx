import type { FC } from "react";

import type { DraftComment, ReviewRecord, ReviewSettings } from "../../../types.js";

type ReviewHeaderProps = {
  drafts: DraftComment[];
  onOpenActions: () => void;
  onReload: () => Promise<void>;
  onViewTypeChange: (viewType: ReviewSettings["diffView"]) => void;
  review: ReviewRecord;
  viewType: ReviewSettings["diffView"];
};

/**
 * Renders review identity, status, the diff view toggle, and the combined review action.
 *
 * @returns Rendered React element.
 */
export const ReviewHeader: FC<ReviewHeaderProps> = ({
  drafts,
  onOpenActions,
  onReload,
  onViewTypeChange,
  review,
  viewType,
}) => (
  <header className="sticky top-0 z-10 border-b border-slate-300 bg-white/95 px-6 py-4 shadow-sm backdrop-blur">
    <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
      <div>
        <h1 className="text-xl font-semibold">Interactive Code Review</h1>
        <p className="text-sm text-slate-600">
          Review {review.id} · HEAD {review.headSha.slice(0, 12)} · {review.status}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <button
          className="rounded-md border border-slate-300 px-3 py-2 text-sm"
          onClick={() => void onReload()}
        >
          Reload
        </button>
        <div className="rounded-md border border-slate-300 bg-slate-100 p-1 text-sm">
          <button
            className={`rounded px-3 py-1 ${viewType === "split" ? "bg-white shadow-sm" : "text-slate-600"}`}
            onClick={() => {
              onViewTypeChange("split");
            }}
          >
            Split
          </button>
          <button
            className={`rounded px-3 py-1 ${viewType === "unified" ? "bg-white shadow-sm" : "text-slate-600"}`}
            onClick={() => {
              onViewTypeChange("unified");
            }}
          >
            Unified
          </button>
        </div>
        <button
          className="rounded-md bg-blue-600 px-4 py-2 font-medium text-white disabled:bg-slate-400"
          disabled={review.status === "approved" || review.status === "awaiting-agent"}
          onClick={onOpenActions}
        >
          Finish review{drafts.length === 0 ? "" : ` (${drafts.length.toString()})`}
        </button>
      </div>
    </div>
  </header>
);
