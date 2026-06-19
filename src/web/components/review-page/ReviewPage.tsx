import type { FC } from "react";
import { useMemo, useState } from "react";

import { submitComments, updateReviewSettings } from "../../api.js";
import type { ReviewFile } from "../../review-file.js";
import type { DraftComment, ReviewRecord, ReviewSettings } from "../../types.js";
import { DiffList } from "./components/DiffList.js";
import { FileExplorer } from "./components/FileExplorer.js";
import { ReviewActionModal } from "./components/ReviewActionModal.js";
import { ReviewHeader } from "./components/ReviewHeader.js";
import { getFileReviewMetrics, getGlobalDiffStats } from "./components/reviewMetrics.js";
import { ReviewSidebar } from "./components/ReviewSidebar.js";

type DraftsChangeHandler = (
  drafts: DraftComment[] | ((current: DraftComment[]) => DraftComment[]),
) => void;

type ReviewPageProps = {
  drafts: DraftComment[];
  files: ReviewFile[];
  generalComment: string;
  historicalReviews: ReviewRecord[];
  onDraftsChange: DraftsChangeHandler;
  onGeneralCommentChange: (value: string) => void;
  onReload: () => Promise<void>;
  review: ReviewRecord;
  settings: ReviewSettings;
};

/**
 * Renders the full review page layout.
 *
 * @returns Rendered React element.
 */
export const ReviewPage: FC<ReviewPageProps> = ({
  drafts,
  files,
  generalComment,
  historicalReviews,
  onDraftsChange,
  onGeneralCommentChange,
  onReload,
  review,
  settings,
}) => {
  const [viewType, setViewType] = useState<ReviewSettings["diffView"]>(settings.diffView);
  const [isActionModalOpen, setIsActionModalOpen] = useState(false);
  const discussionReview = useMemo(
    () => ({
      ...review,
      comments: [...historicalReviews.flatMap((item) => item.comments), ...review.comments],
      resolutions: [
        ...historicalReviews.flatMap((item) => item.resolutions),
        ...review.resolutions,
      ],
    }),
    [historicalReviews, review],
  );
  const fileMetrics = useMemo(
    () => getFileReviewMetrics(files, drafts, discussionReview),
    [discussionReview, drafts, files],
  );
  const globalStats = useMemo(() => getGlobalDiffStats(files), [files]);

  const changeViewType = (nextViewType: ReviewSettings["diffView"]): void => {
    setViewType(nextViewType);
    void updateReviewSettings({ diffView: nextViewType });
  };

  const addDraft = (draft: DraftComment): void => {
    if (settings.commentMode === "interactive") {
      void submitComments([draft]).then(onReload);

      return;
    }

    onDraftsChange((current) => [...current, draft]);
  };

  return (
    <main className="min-h-screen bg-slate-100 text-slate-950">
      <ReviewHeader
        drafts={drafts}
        onOpenActions={() => {
          setIsActionModalOpen(true);
        }}
        onReload={onReload}
        onViewTypeChange={changeViewType}
        review={review}
        viewType={viewType}
      />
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
      <ReviewActionModal
        drafts={drafts}
        generalComment={generalComment}
        isOpen={isActionModalOpen}
        onClose={() => {
          setIsActionModalOpen(false);
        }}
        onDraftsChange={(nextDrafts) => {
          onDraftsChange(nextDrafts);
        }}
        onGeneralCommentChange={onGeneralCommentChange}
        onReload={onReload}
        review={review}
      />
    </main>
  );
};
