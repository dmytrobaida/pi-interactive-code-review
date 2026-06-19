import type { FC } from "react";

import type { DraftComment } from "../../../types.js";

type DraftCommentListProps = {
  drafts: DraftComment[];
};

/**
 * Lists line comments that will be included in the next batched review submission.
 * @returns Rendered React element.
 *
 */
export const DraftCommentList: FC<DraftCommentListProps> = ({ drafts }) => (
  <ul className="mt-3 space-y-2 text-sm">
    {drafts.map((draft) => (
      <li key={draft.id} className="rounded border border-slate-200 p-2">
        <div className="font-mono text-xs text-slate-500">
          {draft.filePath ?? "General"}
          {draft.line === undefined ? "" : `:${draft.line.toString()}`}
        </div>
        {draft.body}
      </li>
    ))}
  </ul>
);
