import type { ReviewFile } from "@web/review-file.js";
import { syntaxHighlighter } from "@web/syntaxHighlighter.js";
import type {
  DraftComment,
  ReviewComment,
  ReviewRecord,
  ReviewResolution,
  ReviewResolutionLocation,
} from "@web/types.js";
import type { ReactNode } from "react";
import type { ChangeData, ChangeEventArgs, HunkTokens } from "react-diff-view";
import { getChangeKey, isDelete, isInsert, isNormal, markEdits, tokenize } from "react-diff-view";

import { InlineThread, type InlineThreadResolution } from "./InlineThread.js";

export type SelectedLine = {
  changeKey: string;
  filePath: string;
  line: number;
  side: "old" | "new";
};

export type ThreadWidgetOptions = {
  drafts: DraftComment[];
  file: ReviewFile;
  onAddDraft: (comment: DraftComment) => void;
  onAskDraft: (comment: DraftComment) => Promise<void>;
  onRemoveDraft: (draftId: string) => void;
  onUpdateDraft: (draft: DraftComment) => void;
  review: ReviewRecord;
};

export function getThreadWidgets({
  drafts,
  file,
  onAddDraft,
  onAskDraft,
  onRemoveDraft,
  onUpdateDraft,
  review,
}: ThreadWidgetOptions): Record<string, ReactNode> {
  const filePath = getFilePath(file);
  const resolutionsById = new Map(
    review.resolutions.map((resolution) => [resolution.id, resolution]),
  );
  const threads = new Map<string, ThreadData>();

  for (const draft of drafts.filter((draft) => isLineItemForFile(draft, filePath))) {
    getThread(threads, file, draft)?.drafts.push(draft);
  }

  addSubmittedCommentsToThreads(review, file, filePath, resolutionsById, threads);
  addResolutionLocationsToThreads(review.resolutions, file, filePath, threads);

  return Object.fromEntries(
    [...threads.entries()].map(([changeKey, thread]) => [
      changeKey,
      <InlineThread
        comments={thread.comments}
        drafts={thread.drafts}
        filePath={filePath}
        key={changeKey}
        defaultCollapsed={!hasRecentThreadActivity(thread, review)}
        isAgentAnswering={review.status === "awaiting-agent"}
        line={thread.line}
        onAddDraft={onAddDraft}
        onAskDraft={onAskDraft}
        onRemoveDraft={onRemoveDraft}
        onUpdateDraft={onUpdateDraft}
        resolutions={thread.resolutions}
        side={thread.side}
      />,
    ]),
  );
}

export function getSelectedLine(
  change: ChangeData | null,
  side: ChangeEventArgs["side"],
  filePath: string,
): SelectedLine | undefined {
  if (change === null) {
    return undefined;
  }

  const line = getLineNumber(change, side);

  if (line === undefined) {
    return undefined;
  }

  return { changeKey: getChangeKey(change), filePath, line, side: getCommentSide(change, side) };
}

export function getFilePath(file: ReviewFile): string {
  if (file.newPath.length > 0 && file.newPath !== "/dev/null") {
    return file.newPath;
  }

  return file.oldPath;
}

export function getTokens(file: ReviewFile): HunkTokens {
  const language = getLanguage(getFilePath(file));

  if (language === undefined) {
    return tokenize(file.hunks, {
      enhancers: [markEdits(file.hunks)],
      highlight: false,
    });
  }

  return tokenize(file.hunks, {
    enhancers: [markEdits(file.hunks)],
    highlight: true,
    language,
    refractor: syntaxHighlighter,
  });
}

export function isCollapsedByDefault(filePath: string): boolean {
  const segments = filePath.split("/");
  const fileName = segments.at(-1) ?? filePath;

  return (
    segments.some((segment) => segment.startsWith(".")) ||
    fileName.endsWith(".lock") ||
    [
      "package.json",
      "package-lock.json",
      "pnpm-lock.yaml",
      "tsconfig.json",
      "tsconfig.tsbuildinfo",
      "yarn.lock",
    ].includes(fileName) ||
    /(^|\.)config\.[cm]?[jt]s$/.test(fileName) ||
    /^(eslint|postcss|prettier|tailwind|vite)\.config\.[cm]?[jt]s$/.test(fileName)
  );
}

type ThreadData = {
  comments: ReviewComment[];
  drafts: DraftComment[];
  line: number;
  resolutions: InlineThreadResolution[];
  side: "old" | "new";
};

function addSubmittedCommentsToThreads(
  review: ReviewRecord,
  file: ReviewFile,
  filePath: string,
  resolutionsById: Map<string, ReviewResolution>,
  threads: Map<string, ThreadData>,
): void {
  for (const comment of review.comments.filter((comment) => isLineItemForFile(comment, filePath))) {
    const thread = getThread(threads, file, comment);

    if (thread === undefined) {
      continue;
    }

    thread.comments.push(comment);
    addCommentResolution(comment, resolutionsById, thread);
  }
}

function addCommentResolution(
  comment: ReviewComment,
  resolutionsById: Map<string, ReviewResolution>,
  thread: ThreadData,
): void {
  const resolution =
    comment.resolutionId === undefined ? undefined : resolutionsById.get(comment.resolutionId);

  if (
    resolution !== undefined &&
    !thread.resolutions.some((item) => item.resolution.id === resolution.id)
  ) {
    thread.resolutions.push({ resolution });
  }
}

function addResolutionLocationsToThreads(
  resolutions: ReviewResolution[],
  file: ReviewFile,
  filePath: string,
  threads: Map<string, ThreadData>,
): void {
  for (const resolution of resolutions) {
    for (const location of resolution.addressedLocations ?? []) {
      if (!isLineItemForFile(location, filePath)) {
        continue;
      }

      const thread = getThread(threads, file, location);

      if (
        thread !== undefined &&
        !thread.resolutions.some((item) => item.resolution.id === resolution.id)
      ) {
        thread.resolutions.push({ body: location.body, resolution });
      }
    }
  }
}

function hasRecentThreadActivity(thread: ThreadData, review: ReviewRecord): boolean {
  const iteration = getRecentDiscussionIteration(review);

  if (iteration === undefined) {
    return false;
  }

  const recentCommentIds = new Set(iteration.submittedCommentIds);
  const recentResolutionIds = new Set(iteration.resolutionIds);

  return (
    thread.drafts.length > 0 ||
    thread.comments.some((comment) => recentCommentIds.has(comment.id)) ||
    thread.resolutions.some((item) => recentResolutionIds.has(item.resolution.id))
  );
}

function getRecentDiscussionIteration(
  review: ReviewRecord,
): ReviewRecord["iterations"][number] | undefined {
  return [...review.iterations]
    .reverse()
    .find(
      (iteration) => iteration.submittedCommentIds.length > 0 || iteration.resolutionIds.length > 0,
    );
}

function getThread(
  threads: Map<string, ThreadData>,
  file: ReviewFile,
  item: DraftComment | ReviewComment | ReviewResolutionLocation,
): ThreadData | undefined {
  if (item.line === undefined) {
    return undefined;
  }

  const changeKey = getChangeKeyForLine(file, item.line, item.side);

  if (changeKey === undefined) {
    return undefined;
  }

  const thread = threads.get(changeKey) ?? {
    comments: [],
    drafts: [],
    line: item.line,
    resolutions: [],
    side: item.side ?? "new",
  };

  threads.set(changeKey, thread);

  return thread;
}

function getLineNumber(change: ChangeData, side: ChangeEventArgs["side"]): number | undefined {
  if (isNormal(change)) {
    return side === "old" ? change.oldLineNumber : change.newLineNumber;
  }

  if (isInsert(change) || isDelete(change)) {
    return change.lineNumber;
  }

  return undefined;
}

function getCommentSide(change: ChangeData, side: ChangeEventArgs["side"]): "old" | "new" {
  if (isDelete(change)) {
    return "old";
  }

  if (isInsert(change)) {
    return "new";
  }

  return side === "old" ? "old" : "new";
}

function getChangeKeyForLine(
  file: ReviewFile,
  line: number | undefined,
  side: "old" | "new" | undefined,
): string | undefined {
  if (line === undefined) {
    return undefined;
  }

  const expectedSide = side ?? "new";
  const change = file.hunks
    .flatMap((hunk) => hunk.changes)
    .find(
      (item) =>
        getLineNumber(item, expectedSide) === line &&
        getCommentSide(item, expectedSide) === expectedSide,
    );

  return change === undefined ? undefined : getChangeKey(change);
}

function isLineItemForFile(
  item: DraftComment | ReviewComment | ReviewResolutionLocation,
  filePath: string,
): boolean {
  return item.filePath === filePath && item.line !== undefined;
}

function getLanguage(filePath: string): string | undefined {
  const extension = filePath.split(".").pop();

  switch (extension) {
    case "cjs":
    case "js":
    case "jsx":
    case "mjs":
      return "javascript";
    case "css":
      return "css";
    case "html":
      return "markup";
    case "json":
      return "json";
    case "md":
      return "markdown";
    case "ts":
    case "tsx":
      return "typescript";
    case "yml":
    case "yaml":
      return "yaml";
    default:
      return undefined;
  }
}
