import type { DraftComment, ReviewRecord, ReviewSettings } from "@web/types.js";
import type { FC } from "react";

import { DiffList } from "./DiffList.js";
import { FileExplorer } from "./FileExplorer.js";
import type { DiffStats, FileReviewMetrics } from "./reviewMetrics.js";
import { ReviewSidebar } from "./ReviewSidebar.js";

type ReviewPageLayoutProps = {
  addDraft: (draft: DraftComment) => void;
  drafts: DraftComment[];
  discussionReview: ReviewRecord;
  fileMetrics: FileReviewMetrics[];
  globalStats: DiffStats;
  viewType: ReviewSettings["diffView"];
};

/**
 * Renders the three-column review workspace: explorer, diff, and summary.
 *
 * @returns Rendered React element.
 */
export const ReviewPageLayout: FC<ReviewPageLayoutProps> = ({
  addDraft,
  drafts,
  discussionReview,
  fileMetrics,
  globalStats,
  viewType,
}) => (
  <div className="grid w-full grid-cols-[300px_minmax(0,1fr)_280px] gap-4 px-4 py-6">
    <FileExplorer files={fileMetrics} />
    <DiffList
      drafts={drafts}
      files={fileMetrics.map((file) => file.file)}
      onAddDraft={addDraft}
      review={discussionReview}
      viewType={viewType}
    />
    <ReviewSidebar
      drafts={drafts}
      files={fileMetrics}
      globalStats={globalStats}
      review={discussionReview}
    />
  </div>
);
