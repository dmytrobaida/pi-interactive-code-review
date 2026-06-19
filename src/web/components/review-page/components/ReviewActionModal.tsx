import { approveReview, submitComments } from "@web/api.js";
import { Button } from "@web/components/ui/index.js";
import type { DraftComment, ReviewRecord } from "@web/types.js";
import type { FC, ReactNode } from "react";

import { DraftCommentList } from "./DraftCommentList.js";
import { getSubmittedComments, ReviewActionModalButtons } from "./ReviewActionModalButtons.js";

type ReviewActionModalProps = {
  drafts: DraftComment[];
  generalComment: string;
  isOpen: boolean;
  onClose: () => void;
  onDraftsChange: (drafts: DraftComment[]) => void;
  onGeneralCommentChange: (value: string) => void;
  onReload: () => Promise<void>;
  review: ReviewRecord;
};

/**
 * Collects final review actions in one dialog: approve, general note, or submit comments.
 *
 * @returns Rendered React element.
 */
export const ReviewActionModal: FC<ReviewActionModalProps> = (props) => {
  if (!props.isOpen) {
    return undefined;
  }

  const submitReview = async (): Promise<void> => {
    const comments = getSubmittedComments(props.drafts, props.generalComment);

    if (comments.length === 0) {
      return;
    }

    await submitComments(comments);
    props.onDraftsChange([]);
    props.onGeneralCommentChange("");
    await props.onReload();
    closeReviewPage();
  };

  const approve = async (): Promise<void> => {
    await approveReview();
    await props.onReload();
    closeReviewPage();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-6">
      <section className="w-full max-w-2xl rounded-xl bg-white p-5 shadow-2xl">
        {renderModalHeader(props.onClose)}
        {renderReviewCommentField(props.onGeneralCommentChange, props.generalComment)}
        <div className="mt-4">
          <h3 className="font-medium">Draft line comments</h3>
          <DraftCommentList drafts={props.drafts} />
        </div>
        <ReviewActionModalButtons
          drafts={props.drafts}
          generalComment={props.generalComment}
          onApprove={approve}
          onClose={props.onClose}
          onSubmitReview={submitReview}
          review={props.review}
        />
      </section>
    </div>
  );
};

function renderModalHeader(onClose: () => void): ReactNode {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <h2 className="text-lg font-semibold">Finish review</h2>
        <p className="mt-1 text-sm text-slate-600">
          Approve the changes or submit your drafted line comments for the agent.
        </p>
      </div>
      <Button className="px-3 py-1 text-sm" onClick={onClose}>
        Close
      </Button>
    </div>
  );
}

function renderReviewCommentField(onChange: (value: string) => void, value: string): ReactNode {
  return (
    <>
      <label className="mt-4 block text-sm font-medium text-slate-700" htmlFor="general-comment">
        General comment
      </label>
      <textarea
        className="mt-2 h-28 w-full rounded-md border border-slate-300 p-2"
        id="general-comment"
        onChange={(event) => {
          onChange(event.target.value);
        }}
        placeholder="Optional whole-review comment"
        value={value}
      />
    </>
  );
}

function closeReviewPage(): void {
  window.close();
  window.setTimeout(() => {
    document.body.innerHTML =
      '<main style="font-family: system-ui; padding: 2rem;">Review submitted. You can close this tab.</main>';
  }, 150);
}
