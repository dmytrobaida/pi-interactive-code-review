import type { FC } from "react";

import type { ReviewFile } from "../../../review-file.js";
import type { DraftComment, ReviewRecord, ReviewSettings } from "../../../types.js";
import { DiffFile } from "./DiffFile.js";

type DiffListProps = {
  drafts: DraftComment[];
  files: ReviewFile[];
  onAddDraft: (comment: DraftComment) => void;
  review: ReviewRecord;
  viewType: ReviewSettings["diffView"];
};

/**
 * Renders all changed files in the active review iteration.
 *
 * @returns Rendered React element.
 */
export const DiffList: FC<DiffListProps> = ({ drafts, files, onAddDraft, review, viewType }) => (
  <section className="space-y-6">
    {files.map((file) => (
      <DiffFile
        drafts={drafts}
        file={file}
        key={`${file.oldPath}-${file.newPath}`}
        onAddDraft={onAddDraft}
        review={review}
        viewType={viewType}
      />
    ))}
  </section>
);
