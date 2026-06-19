import type { ReactNode } from "react";
import type { ChangeData, ChangeEventArgs, HunkTokens, TokenNode } from "react-diff-view";
import { getChangeKey, isDelete, isInsert, isNormal, markEdits, tokenize } from "react-diff-view";
import { refractor } from "refractor/all";

import type { ReviewFile } from "../../../review-file.js";
import type {
  DraftComment,
  ReviewComment,
  ReviewRecord,
  ReviewResolution,
} from "../../../types.js";
import { InlineThread } from "./InlineThread.js";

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
  review: ReviewRecord;
};

export function getThreadWidgets({
  drafts,
  file,
  onAddDraft,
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

  return Object.fromEntries(
    [...threads.entries()].map(([changeKey, thread]) => [
      changeKey,
      <InlineThread
        comments={thread.comments}
        drafts={thread.drafts}
        filePath={filePath}
        key={changeKey}
        line={thread.line}
        onAddDraft={onAddDraft}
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

  return line === undefined
    ? undefined
    : { changeKey: getChangeKey(change), filePath, line, side: getCommentSide(change, side) };
}

export function getFilePath(file: ReviewFile): string {
  if (file.newPath.length > 0 && file.newPath !== "/dev/null") {
    return file.newPath;
  }

  return file.oldPath;
}

export function getTokens(file: ReviewFile): HunkTokens {
  const language = getLanguage(getFilePath(file));

  return tokenize(file.hunks, {
    enhancers: [markEdits(file.hunks)],
    ...(language === undefined
      ? { highlight: false as const }
      : { highlight: true as const, language, refractor: legacyRefractor }),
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
  resolutions: ReviewResolution[];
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

  if (resolution !== undefined && !thread.resolutions.some((item) => item.id === resolution.id)) {
    thread.resolutions.push(resolution);
  }
}

function getThread(
  threads: Map<string, ThreadData>,
  file: ReviewFile,
  item: DraftComment | ReviewComment,
): ThreadData | undefined {
  const changeKey = getChangeKeyForLine(file, item.line, item.side);

  if (changeKey === undefined || item.line === undefined) {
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

const legacyRefractor = {
  highlight: (code: string, language: string): TokenNode[] =>
    refractor.highlight(code, language).children,
};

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

function isLineItemForFile(item: DraftComment | ReviewComment, filePath: string): boolean {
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
      return "html";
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
