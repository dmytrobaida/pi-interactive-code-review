import type { FC, ReactNode } from "react";

import type { DraftComment, ReviewRecord } from "../../../types.js";
import { AwaitingAgentBanner } from "./AwaitingAgentBanner.js";
import { DraftCommentList } from "./DraftCommentList.js";
import type { DiffStats, FileReviewMetrics } from "./reviewMetrics.js";

type ReviewSidebarProps = {
  drafts: DraftComment[];
  files: FileReviewMetrics[];
  globalStats: DiffStats;
  review: ReviewRecord;
};

/**
 * Renders sticky review totals and draft summary while conversations stay inline on diff lines.
 * @returns Rendered React element.
 */
export const ReviewSidebar: FC<ReviewSidebarProps> = ({ drafts, files, globalStats, review }) => (
  <aside className="sticky top-24 max-h-[calc(100vh-7rem)] space-y-4 overflow-y-auto">
    {review.status === "awaiting-agent" ? <AwaitingAgentBanner /> : undefined}
    <section className="rounded-lg bg-white p-4 shadow">
      <h2 className="font-semibold">Review summary</h2>
      <dl className="mt-3 space-y-2 text-sm text-slate-600">
        {renderSummaryRow("Files", files.length.toString())}
        {renderSummaryRow("Added", `+${globalStats.added.toString()}`, "text-emerald-700")}
        {renderSummaryRow("Deleted", `-${globalStats.deleted.toString()}`, "text-red-700")}
        {renderSummaryRow("Drafts", drafts.length.toString())}
        {renderSummaryRow("Submitted", review.comments.length.toString())}
        {renderSummaryRow("Agent messages", review.resolutions.length.toString())}
      </dl>
      <p className="mt-3 text-xs text-slate-500">
        Conversations stay on their diff lines. Click the same line to continue a discussion.
      </p>
    </section>
    {drafts.length === 0 ? undefined : (
      <section className="rounded-lg bg-white p-4 shadow">
        <h2 className="font-semibold">Drafts</h2>
        <DraftCommentList drafts={drafts} />
      </section>
    )}
  </aside>
);

function renderSummaryRow(label: string, value: string, valueClassName?: string): ReactNode {
  return (
    <div className="flex justify-between gap-3" key={label}>
      <dt>{label}</dt>
      <dd className={valueClassName}>{value}</dd>
    </div>
  );
}
