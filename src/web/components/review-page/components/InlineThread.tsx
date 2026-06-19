import { Button } from "@web/components/ui/index.js";
import type { DraftComment, ReviewComment, ReviewResolution } from "@web/types.js";
import type { FC, ReactNode } from "react";

import { InlineCommentForm } from "./InlineCommentForm.js";

type InlineThreadProps = {
  comments: ReviewComment[];
  drafts: DraftComment[];
  filePath: string;
  line: number;
  onAddDraft: (comment: DraftComment) => void;
  resolutions: ReviewResolution[];
  side: "old" | "new";
};

/**
 * Shows a user/agent discussion next to the diff line it belongs to.
 *
 * @returns Rendered React element.
 */
export const InlineThread: FC<InlineThreadProps> = ({
  comments,
  drafts,
  filePath,
  line,
  onAddDraft,
  resolutions,
  side,
}) => {
  const resolutionsById = new Map(resolutions.map((resolution) => [resolution.id, resolution]));
  const renderedResolutionIds = new Set<string>();

  return (
    <div className="space-y-2 rounded-md border border-slate-200 bg-white p-3 shadow-sm">
      {drafts.map(renderDraftMessage)}
      {comments.flatMap((comment) =>
        renderSubmittedComment(comment, resolutionsById, renderedResolutionIds, onAddDraft),
      )}
      {resolutions
        .filter((resolution) => !renderedResolutionIds.has(resolution.id))
        .map(renderAgentMessage)}
      <InlineCommentForm
        autoFocus={false}
        filePath={filePath}
        line={line}
        onSubmit={onAddDraft}
        side={side}
      />
    </div>
  );
};

function renderDraftMessage(draft: DraftComment): ReactNode {
  return (
    <div key={draft.id} className="rounded border border-blue-200 bg-blue-50 p-2">
      <div className="text-xs font-semibold uppercase tracking-wide text-blue-800">
        You · draft{draft.side === undefined ? "" : ` · ${draft.side}`}
      </div>
      <p className="mt-1 whitespace-pre-wrap text-sm">{draft.body}</p>
    </div>
  );
}

function renderSubmittedComment(
  comment: ReviewComment,
  resolutionsById: Map<string, ReviewResolution>,
  renderedResolutionIds: Set<string>,
  onAddDraft: (comment: DraftComment) => void,
): ReactNode[] {
  const resolution =
    comment.resolutionId === undefined ? undefined : resolutionsById.get(comment.resolutionId);
  const messages: ReactNode[] = [
    <div key={comment.id} className="rounded border border-slate-200 p-2">
      <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        You · {getCommentLabel(comment)}
        {comment.side === undefined ? "" : ` · ${comment.side}`}
      </div>
      <p className="mt-1 whitespace-pre-wrap text-sm">{comment.body}</p>
      {renderAbandonedCommentAction(comment, onAddDraft)}
      <div className="mt-1 font-mono text-[11px] text-slate-500">{comment.id}</div>
    </div>,
  ];

  if (resolution !== undefined) {
    renderedResolutionIds.add(resolution.id);
    messages.push(renderAgentMessage(resolution));
  }

  return messages;
}

function getCommentLabel(comment: ReviewComment): string {
  if (comment.sourceReviewStatus === "abandoned") {
    return "abandoned · not addressed by agent";
  }

  return comment.status;
}

function renderAbandonedCommentAction(
  comment: ReviewComment,
  onAddDraft: (comment: DraftComment) => void,
): ReactNode {
  if (comment.sourceReviewStatus !== "abandoned") {
    return undefined;
  }

  if (
    comment.canResubmit !== true ||
    comment.filePath === undefined ||
    comment.line === undefined
  ) {
    return (
      <div className="mt-2 text-xs text-slate-500">
        Cannot address again because the current diff no longer matches this abandoned review.
      </div>
    );
  }

  return (
    <Button
      className="mt-2 px-3 py-1 text-xs"
      onClick={() => {
        onAddDraft({
          id: crypto.randomUUID(),
          body: comment.body,
          filePath: comment.filePath,
          line: comment.line,
          side: comment.side,
        });
      }}
      variant="link"
    >
      Address this comment again
    </Button>
  );
}

function renderAgentMessage(resolution: ReviewResolution): ReactNode {
  return (
    <div key={resolution.id} className="rounded border border-emerald-200 bg-emerald-50 p-2">
      <div className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
        Agent · {resolution.kind}
      </div>
      <p className="mt-1 whitespace-pre-wrap text-sm">{resolution.summary}</p>
      {resolution.beforeAfter === undefined ? undefined : (
        <pre className="mt-2 whitespace-pre-wrap rounded border border-emerald-100 bg-white p-2 text-xs">
          {resolution.beforeAfter}
        </pre>
      )}
    </div>
  );
}
