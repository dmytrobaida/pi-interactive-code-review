import type { FC } from "react";
import { Diff, Hunk } from "react-diff-view";

import type { ReviewFile } from "../../../review-file.js";
import type { ReviewSettings } from "../../../types.js";

type DiffFileProps = {
  file: ReviewFile;
  settings: ReviewSettings;
};

/**
 * Renders one changed file using the configured split or unified diff view.
 * @returns Rendered React element.
 *
 */
export const DiffFile: FC<DiffFileProps> = ({ file, settings }) => (
  <article className="overflow-hidden rounded-lg bg-white shadow">
    <div className="border-b border-slate-200 px-4 py-3 font-mono text-sm font-semibold">
      {file.newPath}
    </div>
    <div className="overflow-x-auto text-sm">
      <Diff viewType={settings.diffView} diffType={file.type} hunks={file.hunks}>
        {(hunks) => hunks.map((hunk) => <Hunk key={hunk.content} hunk={hunk} />)}
      </Diff>
    </div>
  </article>
);
