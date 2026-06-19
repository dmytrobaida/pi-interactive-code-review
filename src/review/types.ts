export type ReviewStatus = "awaiting-review" | "awaiting-agent" | "approved" | "abandoned";

export type ReviewFileScope = "all" | "staged" | "unstaged" | "touched";

export type ReviewSettings = {
  autoAskReview: boolean;
  autoOpenBrowser: boolean;
  commentMode: "batch" | "interactive";
  diffView: "split" | "unified";
  showHistoricalDiscussions: boolean;
};

export type ReviewComment = {
  id: string;
  body: string;
  filePath?: string;
  line?: number;
  side?: "old" | "new";
  status: "submitted" | "resolved" | "answered";
  createdAt: string;
  submittedAt?: string;
  resolutionId?: string;
  sourceReviewId?: string;
  sourceReviewStatus?: ReviewStatus;
  canResubmit?: boolean;
};

export type ReviewResolutionLocation = {
  body?: string;
  filePath: string;
  line: number;
  side?: "old" | "new";
};

export type ReviewResolution = {
  id: string;
  commentIds: string[];
  kind: "fixed" | "answered" | "wont-fix";
  summary: string;
  beforeAfter?: string;
  addressedLocations?: ReviewResolutionLocation[];
  createdAt: string;
};

export type ReviewIteration = {
  id: number;
  createdAt: string;
  diff: string;
  diffHash: string;
  submittedCommentIds: string[];
  resolutionIds: string[];
};

export type ReviewRecord = {
  id: string;
  headSha: string;
  fileScope: ReviewFileScope;
  status: ReviewStatus;
  createdAt: string;
  updatedAt: string;
  approvedAt?: string;
  approvedDiffAgainst?: string;
  commentsResolved?: number;
  comments: ReviewComment[];
  resolutions: ReviewResolution[];
  iterations: ReviewIteration[];
};
