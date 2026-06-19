import type { FC } from "react";

import type { ReviewFile } from "../../review-file.js";
import type { DraftComment, ReviewRecord, ReviewSettings } from "../../types.js";
import { DiffList } from "./components/DiffList.js";
import { ReviewHeader } from "./components/ReviewHeader.js";
import { ReviewSidebar } from "./components/ReviewSidebar.js";

type DraftsChangeHandler = (
  drafts: DraftComment[] | ((current: DraftComment[]) => DraftComment[]),
) => void;

type ReviewPageProps = {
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
 * Renders the full review page layout.
 * @returns Rendered React element.
 *
 */
export const ReviewPage: FC<ReviewPageProps> = ({
  drafts,
  files,
  generalComment,
  onDraftsChange,
  onGeneralCommentChange,
  onReload,
  review,
  settings,
}) => (
  <main className="min-h-screen bg-slate-100 text-slate-950">
    <ReviewHeader onReload={onReload} review={review} />
    <div className="mx-auto grid max-w-7xl grid-cols-[1fr_360px] gap-6 px-6 py-6">
      <DiffList files={files} review={review} settings={settings} />
      <ReviewSidebar
        drafts={drafts}
        files={files}
        generalComment={generalComment}
        onDraftsChange={onDraftsChange}
        onGeneralCommentChange={onGeneralCommentChange}
        onReload={onReload}
        review={review}
        settings={settings}
      />
    </div>
  </main>
);
