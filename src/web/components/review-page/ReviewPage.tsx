import type { ReviewFile } from "@web/review-file.js";
import type { DraftComment, ReviewRecord, ReviewSettings } from "@web/types.js";
import type { FC } from "react";

import { ReviewActionModal } from "./components/ReviewActionModal.js";
import { ReviewHeader } from "./components/ReviewHeader.js";
import { ReviewPageLayout } from "./components/ReviewPageLayout.js";
import { useReviewPageState } from "./useReviewPageState.js";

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
  const state = useReviewPageState({
    drafts,
    files,
    historicalReviews,
    onDraftsChange,
    onReload,
    review,
    settings,
  });

  const openActionModal = (): void => {
    state.setIsActionModalOpen(true);
  };

  const closeActionModal = (): void => {
    state.setIsActionModalOpen(false);
  };

  return (
    <main className="min-h-screen bg-slate-100 text-slate-950">
      <ReviewHeader
        drafts={drafts}
        onOpenActions={openActionModal}
        onViewTypeChange={state.changeViewType}
        review={review}
        viewType={state.viewType}
      />
      <ReviewPageLayout
        addDraft={state.addDraft}
        drafts={drafts}
        discussionReview={state.discussionReview}
        fileMetrics={state.fileMetrics}
        globalStats={state.globalStats}
        viewType={state.viewType}
      />
      <ReviewActionModal
        drafts={drafts}
        generalComment={generalComment}
        isOpen={state.isActionModalOpen}
        onClose={closeActionModal}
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
