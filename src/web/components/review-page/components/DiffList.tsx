import type { FC } from "react";

import type { ReviewFile } from "../../../review-file.js";
import type { ReviewRecord, ReviewSettings } from "../../../types.js";
import { AwaitingAgentBanner } from "./AwaitingAgentBanner.js";
import { DiffFile } from "./DiffFile.js";

type DiffListProps = {
  files: ReviewFile[];
  review: ReviewRecord;
  settings: ReviewSettings;
};

/**
 * Renders status and all changed files in the active review iteration.
 * @returns Rendered React element.
 *
 */
export const DiffList: FC<DiffListProps> = ({ files, review, settings }) => (
  <section className="space-y-6">
    {review.status === "awaiting-agent" ? <AwaitingAgentBanner /> : undefined}
    {files.map((file) => (
      <DiffFile file={file} key={`${file.oldPath}-${file.newPath}`} settings={settings} />
    ))}
  </section>
);
