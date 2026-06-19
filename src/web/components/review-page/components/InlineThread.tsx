/* eslint-disable max-lines -- Conversation rendering groups ordering, stale-state labels, and inline replies in one place. */
import { Button } from "@web/components/ui/index.js";
import type { DraftComment, ReviewComment, ReviewResolution } from "@web/types.js";
import type { FC, ReactNode } from "react";
import { useEffect, useRef, useState } from "react";

import { DraftConversationMessage } from "./components/DraftConversationMessage.js";
import { ConversationDiffSnippet } from "./ConversationDiffSnippet.js";
import { InlineCommentForm } from "./InlineCommentForm.js";

export type InlineThreadResolution = {
  body?: string;
  resolution: ReviewResolution;
};

type InlineThreadProps = {
  comments: ReviewComment[];
  defaultCollapsed: boolean;
  drafts: DraftComment[];
  filePath: string;
  isAgentAnswering: boolean;
  line: number;
  onAddDraft: (comment: DraftComment) => void;
  onAskDraft: (comment: DraftComment) => Promise<void>;
  onRemoveDraft: (draftId: string) => void;
  onUpdateDraft: (draft: DraftComment) => void;
  resolutions: InlineThreadResolution[];
  side: "old" | "new";
};

/**
 * Shows a user/agent discussion next to the diff line it belongs to.
 *
 * @returns Rendered React element.
 */
export const InlineThread: FC<InlineThreadProps> = ({
  comments,
  defaultCollapsed,
  drafts,
  filePath,
  isAgentAnswering,
  line,
  onAddDraft,
  onAskDraft,
  onRemoveDraft,
  onUpdateDraft,
  resolutions,
  side,
  // eslint-disable-next-line max-lines-per-function -- Thread state, collapse behavior, and inline reply composer are clearer together.
}) => {
  const [isCollapsed, setIsCollapsed] = useState(defaultCollapsed);

  const messages = getConversationMessages({
    comments,
    drafts,
    isAgentAnswering,
    onAddDraft,
    onAskDraft,
    onRemoveDraft,
    onUpdateDraft,
    resolutions,
  });
  const previousMessageCount = useRef(messages.length);
  const hasNewMessageActivity =
    drafts.length > 0 || comments.some((comment) => comment.status === "submitted");
  const isThreadCollapsed = isCollapsed && !hasNewMessageActivity;

  useEffect(() => {
    if (!defaultCollapsed || messages.length > previousMessageCount.current) {
      setIsCollapsed(false);
    }

    previousMessageCount.current = messages.length;
  }, [defaultCollapsed, messages.length]);

  return (
    <div className="space-y-2 rounded-md border border-slate-200 bg-white p-3 shadow-sm">
      <button
        className="flex w-full items-center justify-between text-left text-sm font-medium text-slate-700"
        onClick={() => {
          setIsCollapsed((current) => !current);
        }}
        type="button"
      >
        <span>Conversation · {messages.length.toString()} messages</span>
        <span className="text-xs text-slate-500">{isThreadCollapsed ? "Expand" : "Collapse"}</span>
      </button>
      {isThreadCollapsed ? undefined : (
        <div className="space-y-2">
          {messages.map((item) => item.node)}
          <InlineCommentForm
            autoFocus={false}
            filePath={filePath}
            line={line}
            onAsk={onAskDraft}
            onSubmit={onAddDraft}
            side={side}
          />
        </div>
      )}
    </div>
  );
};

type ConversationMessage = {
  createdAt: string;
  node: ReactNode;
};

type ConversationMessageOptions = Pick<
  InlineThreadProps,
  | "comments"
  | "drafts"
  | "isAgentAnswering"
  | "onAddDraft"
  | "onAskDraft"
  | "onRemoveDraft"
  | "onUpdateDraft"
  | "resolutions"
>;

function getConversationMessages(options: ConversationMessageOptions): ConversationMessage[] {
  const latestResolutionId = getLatestResolutionId(options.resolutions);
  const resolutionsById = new Map(
    options.resolutions.map(
      (item) => [item.resolution.id, item] satisfies [string, InlineThreadResolution],
    ),
  );
  const renderedResolutionIds = new Set<string>();
  const messages: ConversationMessage[] = [
    ...options.drafts.map((draft) =>
      getDraftMessage({
        draft,
        onAskDraft: options.onAskDraft,
        onRemoveDraft: options.onRemoveDraft,
        onUpdateDraft: options.onUpdateDraft,
      }),
    ),
    ...options.comments.flatMap((comment) =>
      getCommentMessages({
        comment,
        isAgentAnswering: options.isAgentAnswering,
        latestResolutionId,
        onAddDraft: options.onAddDraft,
        renderedResolutionIds,
        resolutionsById,
      }),
    ),
  ];

  messages.push(
    ...options.resolutions
      .filter((item) => !renderedResolutionIds.has(item.resolution.id))
      .map((item) => getAgentMessage(item, item.resolution.id !== latestResolutionId)),
  );

  return messages.sort((left, right) => left.createdAt.localeCompare(right.createdAt));
}

type DraftMessageOptions = {
  draft: DraftComment;
  onAskDraft: (draft: DraftComment) => Promise<void>;
  onRemoveDraft: (draftId: string) => void;
  onUpdateDraft: (draft: DraftComment) => void;
};

function getDraftMessage(options: DraftMessageOptions): ConversationMessage {
  return {
    createdAt: new Date().toISOString(),
    node: <DraftConversationMessage key={options.draft.id} {...options} />,
  };
}

type SubmittedCommentOptions = {
  comment: ReviewComment;
  isAgentAnswering: boolean;
  latestResolutionId: string | undefined;
  onAddDraft: (comment: DraftComment) => void;
  renderedResolutionIds: Set<string>;
  resolutionsById: Map<string, InlineThreadResolution>;
};

function getCommentMessages(options: SubmittedCommentOptions): ConversationMessage[] {
  const resolution =
    options.comment.resolutionId === undefined
      ? undefined
      : options.resolutionsById.get(options.comment.resolutionId);
  const messages: ConversationMessage[] = [
    getUserCommentMessage(options.comment, options.onAddDraft),
  ];

  if (resolution !== undefined) {
    options.renderedResolutionIds.add(resolution.resolution.id);
    messages.push(
      getAgentMessage(resolution, resolution.resolution.id !== options.latestResolutionId),
    );
  } else if (shouldShowAgentTyping(options.comment, options.isAgentAnswering)) {
    messages.push({
      createdAt: new Date().toISOString(),
      node: renderAgentTyping(options.comment.id),
    });
  }

  return messages;
}

function getUserCommentMessage(
  comment: ReviewComment,
  onAddDraft: (comment: DraftComment) => void,
): ConversationMessage {
  return {
    createdAt: comment.createdAt,
    node: renderConversationMessage({
      body: comment.body,
      footer: renderAbandonedCommentAction(comment, onAddDraft),
      key: comment.id,
      meta: formatUserMeta(comment),
      speaker: "user",
    }),
  };
}

function formatUserMeta(comment: ReviewComment): string {
  const status = getCommentStatusLabel(comment);

  return ["You", formatDateTime(comment.createdAt), status].filter(Boolean).join(" · ");
}

function getCommentStatusLabel(comment: ReviewComment): string | undefined {
  if (comment.sourceReviewStatus === "abandoned") {
    return "not relevant";
  }

  return comment.status === "submitted" ? "submitted" : undefined;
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
    return undefined;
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

function getAgentMessage(item: InlineThreadResolution, isEarlier: boolean): ConversationMessage {
  const text = item.body ?? item.resolution.summary;

  return {
    createdAt: item.resolution.createdAt,
    node: renderConversationMessage({
      body: text,
      footer:
        item.resolution.beforeAfter === undefined ? undefined : (
          <div className="mt-2">
            <div className="mb-1 text-xs font-medium text-emerald-800">Changed diff</div>
            <ConversationDiffSnippet diff={item.resolution.beforeAfter} />
          </div>
        ),
      key: item.resolution.id,
      isEarlier,
      meta: formatAgentMeta(item.resolution, isEarlier),
      speaker: "agent",
    }),
  };
}

function formatAgentMeta(resolution: ReviewResolution, isEarlier: boolean): string {
  return ["Agent", formatDateTime(resolution.createdAt), isEarlier ? "earlier" : undefined]
    .filter(Boolean)
    .join(" · ");
}

function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

type ConversationBubbleOptions = {
  body: string;
  footer?: ReactNode;
  isEarlier?: boolean;
  key: string;
  meta: string;
  speaker: "agent" | "user";
};

function renderConversationMessage(options: ConversationBubbleOptions): ReactNode {
  const isUser = options.speaker === "user";
  const bubbleClassName = getBubbleClassName(options.speaker, options.isEarlier === true);
  const metaClassName = isUser ? "text-blue-800" : "text-emerald-800";

  return (
    <div className={`rounded-lg border px-3 py-2 shadow-sm ${bubbleClassName}`} key={options.key}>
      <div className={`text-xs font-medium ${metaClassName}`}>{options.meta}</div>
      {options.isEarlier === true ? (
        <p className="mt-1 text-xs text-slate-500">
          Earlier agent response. It may refer to a previous version of this line.
        </p>
      ) : undefined}
      <p className="mt-1 whitespace-pre-wrap text-sm">{options.body}</p>
      {options.footer}
    </div>
  );
}

function getBubbleClassName(speaker: "agent" | "user", isEarlier: boolean): string {
  if (speaker === "user") {
    return "border-blue-200 bg-blue-50 text-blue-950";
  }

  return isEarlier
    ? "border-slate-200 bg-slate-50 text-slate-700 opacity-80"
    : "border-emerald-200 bg-emerald-50 text-emerald-950";
}

function getLatestResolutionId(resolutions: InlineThreadResolution[]): string | undefined {
  return [...resolutions]
    .sort((left, right) => left.resolution.createdAt.localeCompare(right.resolution.createdAt))
    .at(-1)?.resolution.id;
}

function shouldShowAgentTyping(comment: ReviewComment, isAgentAnswering: boolean): boolean {
  return isAgentAnswering && comment.status === "submitted";
}

function renderAgentTyping(commentId: string): ReactNode {
  return (
    <div className="flex justify-start" key={`${commentId}-agent-typing`}>
      <div className="max-w-[78%] rounded-2xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-emerald-950 shadow-sm">
        <div className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
          Agent is answering
        </div>
        <div className="mt-2 flex items-center gap-1 text-xs text-emerald-700">
          <span className="typing-dot" />
          <span className="typing-dot animation-delay-150" />
          <span className="typing-dot animation-delay-300" />
        </div>
      </div>
    </div>
  );
}
