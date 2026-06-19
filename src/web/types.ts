export type ReviewComment = {
  id: string;
  body: string;
  filePath?: string;
  line?: number;
  side?: "old" | "new";
  status: "draft" | "submitted" | "resolved" | "answered";
  createdAt: string;
  submittedAt?: string;
  resolutionId?: string;
};

export type ReviewResolution = {
  id: string;
  commentIds: string[];
  kind: "fixed" | "answered" | "wont-fix";
  summary: string;
  beforeAfter?: string;
  createdAt: string;
};

export type ReviewIteration = {
  id: number;
  createdAt: string;
  diff: string;
  submittedCommentIds: string[];
  resolutionIds: string[];
};

export type ReviewSettings = {
  autoAskReview: boolean;
  autoOpenBrowser: boolean;
  commentMode: "batch" | "interactive";
  diffView: "split" | "unified";
  showHistoricalDiscussions: boolean;
};

export type ReviewRecord = {
  id: string;
  headSha: string;
  status: "draft" | "awaiting-review" | "awaiting-agent" | "approved";
  createdAt: string;
  updatedAt: string;
  approvedAt?: string;
  approvedDiffAgainst?: string;
  commentsResolved?: number;
  comments: ReviewComment[];
  resolutions: ReviewResolution[];
  iterations: ReviewIteration[];
};

export type DraftComment = {
  id: string;
  body: string;
  filePath?: string;
  line?: number;
  side?: "old" | "new";
};

export type ReviewPayload = {
  historicalReviews: ReviewRecord[];
  review: ReviewRecord;
  settings: ReviewSettings;
};
