import type { ReviewFile } from "@web/review-file.js";
import type { DraftComment, ReviewRecord, ReviewSettings } from "@web/types.js";
import type { FC, MouseEvent, ReactNode } from "react";
import { useMemo, useState } from "react";
import type { RenderGutter } from "react-diff-view";
import { Diff, Hunk, isDelete } from "react-diff-view";

import {
  getFilePath,
  getSelectedLine,
  getThreadWidgets,
  getTokens,
  isCollapsedByDefault,
  type SelectedLine,
} from "./diffFileHelpers.js";
import { InlineCommentForm } from "./InlineCommentForm.js";
import { getFileAnchorId } from "./reviewMetrics.js";

type DiffFileProps = {
  drafts: DraftComment[];
  file: ReviewFile;
  onAddDraft: (comment: DraftComment) => void;
  review: ReviewRecord;
  viewType: ReviewSettings["diffView"];
};

/**
 * Renders one changed file with syntax highlighting and GitHub-style inline commenting.
 * @returns Rendered React element.
 */
export const DiffFile: FC<DiffFileProps> = ({ drafts, file, onAddDraft, review, viewType }) => {
  const filePath = getFilePath(file);
  const anchorId = getFileAnchorId(file);
  const [selectedLine, setSelectedLine] = useState<SelectedLine>();
  const [isCollapsed, setIsCollapsed] = useState(isCollapsedByDefault(filePath));
  const tokens = useMemo(() => getTokens(file), [file]);

  return (
    <article className="scroll-mt-24 overflow-hidden rounded-lg bg-white shadow" id={anchorId}>
      <button
        className="flex w-full items-center justify-between border-b border-slate-200 px-4 py-3 text-left font-mono text-sm font-semibold"
        onClick={() => {
          setIsCollapsed((current) => !current);
        }}
        type="button"
      >
        <span>{filePath}</span>
        <span className="font-sans text-xs text-slate-500">
          {isCollapsed ? "Expand" : "Collapse"}
        </span>
      </button>
      {isCollapsed ? undefined : (
        <div className="overflow-x-auto text-sm">
          <Diff
            codeEvents={{
              onClick: ({ change, side }) => {
                setSelectedLine(getSelectedLine(change, side, filePath));
              },
            }}
            diffType={file.type}
            gutterEvents={{
              onClick: ({ change, side }) => {
                setSelectedLine(getSelectedLine(change, side, filePath));
              },
            }}
            hunks={file.hunks}
            renderGutter={renderGutter}
            tokens={tokens}
            viewType={viewType}
            widgets={getWidgets({
              drafts,
              file,
              onAddDraft,
              review,
              selectedLine,
              setSelectedLine,
            })}
          >
            {(hunks) => hunks.map((hunk) => <Hunk key={hunk.content} hunk={hunk} />)}
          </Diff>
        </div>
      )}
    </article>
  );
};

type WidgetOptions = {
  drafts: DraftComment[];
  file: ReviewFile;
  onAddDraft: (comment: DraftComment) => void;
  review: ReviewRecord;
  selectedLine: SelectedLine | undefined;
  setSelectedLine: (line: SelectedLine | undefined) => void;
};

function getWidgets(options: WidgetOptions): Record<string, ReactNode> {
  const widgets = getThreadWidgets(options);

  if (options.selectedLine !== undefined && widgets[options.selectedLine.changeKey] === undefined) {
    widgets[options.selectedLine.changeKey] = getSelectedLineWidget(options);
  }

  return widgets;
}

function getSelectedLineWidget(options: WidgetOptions): ReactNode {
  const { onAddDraft, selectedLine, setSelectedLine } = options;

  if (selectedLine === undefined) {
    return undefined;
  }

  return (
    <div className="space-y-3">
      <InlineCommentForm
        filePath={selectedLine.filePath}
        line={selectedLine.line}
        onCancel={() => {
          setSelectedLine(undefined);
        }}
        onSubmit={(comment) => {
          onAddDraft(comment);
          setSelectedLine(undefined);
        }}
        side={selectedLine.side}
      />
    </div>
  );
}

const renderGutter: RenderGutter = ({
  change,
  inHoverState,
  renderDefault,
  side,
  wrapInAnchor,
}) => {
  const showCommentAction = side !== "old" || isDelete(change);

  return wrapInAnchor(
    <button
      className="diff-comment-gutter inline-flex w-full items-center justify-end gap-1"
      onClick={(event: MouseEvent<HTMLButtonElement>) => {
        event.preventDefault();
      }}
      type="button"
    >
      {showCommentAction ? (
        <span className="diff-comment-plus text-blue-600 opacity-0 transition-opacity">+</span>
      ) : undefined}
      <span>{renderDefault()}</span>
      {showCommentAction && inHoverState ? <span className="sr-only">Add comment</span> : undefined}
    </button>,
  );
};
