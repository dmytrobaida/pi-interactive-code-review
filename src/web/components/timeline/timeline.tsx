import type { FC } from "react";

import type { ReviewRecord } from "../../types.js";

type TimelineProps = {
  review: ReviewRecord;
};

/**
 * Renders submitted review comments and agent resolutions.
 * @returns Rendered React element.
 *
 */
export const Timeline: FC<TimelineProps> = ({ review }) => (
  <section className="rounded-lg bg-white p-4 shadow">
    <h2 className="font-semibold">Comments & resolutions</h2>
    <div className="mt-3 space-y-3 text-sm">
      {review.comments.map((comment) => (
        <div key={comment.id} className="rounded border border-slate-200 p-2">
          <div className="font-mono text-xs text-slate-500">{comment.id}</div>
          <div>{comment.body}</div>
          <div className="mt-1 text-xs text-slate-600">{comment.status}</div>
        </div>
      ))}
      {review.resolutions.map((resolution) => (
        <div key={resolution.id} className="rounded border border-emerald-200 bg-emerald-50 p-2">
          <div className="text-xs font-semibold text-emerald-800">{resolution.kind}</div>
          <div>{resolution.summary}</div>
          {resolution.beforeAfter === undefined ? undefined : (
            <pre className="mt-2 whitespace-pre-wrap rounded bg-white p-2 text-xs">
              {resolution.beforeAfter}
            </pre>
          )}
        </div>
      ))}
    </div>
  </section>
);
