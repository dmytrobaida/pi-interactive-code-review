import type { FC } from "react";

import type { DraftComment, ReviewRecord } from "../../../types.js";

type ReviewActionModalButtonsProps = {
  drafts: DraftComment[];
  generalComment: string;
  onApprove: () => Promise<void>;
  onClose: () => void;
  onSubmitReview: () => Promise<void>;
  review: ReviewRecord;
};

/**
 * Renders footer actions for approving or submitting the modal review.
 *
 * @returns Rendered React element.
 */
export const ReviewActionModalButtons: FC<ReviewActionModalButtonsProps> = ({
  drafts,
  generalComment,
  onApprove,
  onClose,
  onSubmitReview,
  review,
}) => (
  <div className="mt-5 flex justify-end gap-3">
    <button className="rounded-md border border-slate-300 px-4 py-2 font-medium" onClick={onClose}>
      Keep reviewing
    </button>
    <button
      className="rounded-md bg-emerald-600 px-4 py-2 font-medium text-white disabled:bg-slate-400"
      disabled={review.status === "approved" || review.status === "awaiting-agent"}
      onClick={() => void onApprove()}
    >
      Approve
    </button>
    <button
      className="rounded-md bg-blue-600 px-4 py-2 font-medium text-white disabled:bg-slate-400"
      disabled={
        review.status === "approved" ||
        review.status === "awaiting-agent" ||
        getSubmittedComments(drafts, generalComment).length === 0
      }
      onClick={() => void onSubmitReview()}
    >
      Submit comments
    </button>
  </div>
);

export function getSubmittedComments(
  drafts: DraftComment[],
  generalComment: string,
): DraftComment[] {
  const trimmedGeneralComment = generalComment.trim();

  return trimmedGeneralComment.length > 0
    ? [...drafts, { id: crypto.randomUUID(), body: trimmedGeneralComment }]
    : drafts;
}
