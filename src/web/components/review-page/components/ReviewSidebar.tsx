import type { FC } from "react";

import { submitComments } from "../../../api.js";
import type { ReviewFile } from "../../../review-file.js";
import type { DraftComment, ReviewRecord, ReviewSettings } from "../../../types.js";
import { CommentComposer } from "../../comment-composer/index.js";
import { Timeline } from "../../timeline/index.js";
import { DraftComments } from "./DraftComments.js";
import { GeneralCommentBox } from "./GeneralCommentBox.js";

type DraftsChangeHandler = (
  drafts: DraftComment[] | ((current: DraftComment[]) => DraftComment[]),
) => void;

type ReviewSidebarProps = {
  drafts: DraftComment[];
  files: ReviewFile[];
  generalComment: string;
  onDraftsChange: DraftsChangeHandler;
  onGeneralCommentChange: (value: string) => void;
  onReload: () => Promise<void>;
  review: ReviewRecord;
  settings: ReviewSettings;
};

/**
 * Renders review comment controls and the comment/resolution timeline.
 * @returns Rendered React element.
 *
 */
export const ReviewSidebar: FC<ReviewSidebarProps> = ({
  drafts,
  files,
  generalComment,
  onDraftsChange,
  onGeneralCommentChange,
  onReload,
  review,
  settings,
}) => {
  const addDraft = (draft: DraftComment): void => {
    if (settings.commentMode === "interactive") {
      void submitComments([draft]).then(onReload);

      return;
    }

    onDraftsChange((current) => [...current, draft]);
  };

  return (
    <aside className="space-y-4">
      <CommentComposer
        files={files.map((file) => file.newPath)}
        mode={settings.commentMode}
        onAdd={addDraft}
      />
      <GeneralCommentBox onChange={onGeneralCommentChange} value={generalComment} />
      <DraftComments
        drafts={drafts}
        generalComment={generalComment}
        onDraftsChange={onDraftsChange}
        onGeneralCommentChange={onGeneralCommentChange}
        onReload={onReload}
        review={review}
      />
      <Timeline review={review} />
    </aside>
  );
};
