import type { FC } from "react";

import { submitComments } from "../../../api.js";
import type { DraftComment, ReviewRecord } from "../../../types.js";
import { DraftCommentList } from "./DraftCommentList.js";

type DraftCommentsProps = {
  drafts: DraftComment[];
  generalComment: string;
  onDraftsChange: (drafts: DraftComment[]) => void;
  onGeneralCommentChange: (value: string) => void;
  onReload: () => Promise<void>;
  review: ReviewRecord;
};

/**
 * Renders batched draft comments and submits them as one review.
 * @returns Rendered React element.
 *
 */
export const DraftComments: FC<DraftCommentsProps> = ({
  drafts,
  generalComment,
  onDraftsChange,
  onGeneralCommentChange,
  onReload,
  review,
}) => {
  const submit = async (): Promise<void> => {
    const comments =
      generalComment.trim().length > 0
        ? [...drafts, { id: crypto.randomUUID(), body: generalComment.trim() }]
        : drafts;

    if (comments.length === 0) {
      return;
    }

    await submitComments(comments);
    onDraftsChange([]);
    onGeneralCommentChange("");
    await onReload();
  };

  return (
    <section className="rounded-lg bg-white p-4 shadow">
      <h2 className="font-semibold">Draft comments</h2>
      <DraftCommentList drafts={drafts} />
      <button
        className="mt-4 w-full rounded-md bg-blue-600 px-4 py-2 font-medium text-white disabled:bg-slate-400"
        disabled={review.status === "approved" || review.status === "awaiting-agent"}
        onClick={() => void submit()}
      >
        Submit review
      </button>
    </section>
  );
};
