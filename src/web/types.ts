import type {
  ReviewComment,
  ReviewIteration,
  ReviewRecord,
  ReviewResolution,
  ReviewResolutionLocation,
  ReviewSettings,
} from "../review/types.js";

export type {
  ReviewComment,
  ReviewIteration,
  ReviewRecord,
  ReviewResolution,
  ReviewResolutionLocation,
  ReviewSettings,
};

export type DraftComment = {
  id: string;
  body: string;
  filePath?: string;
  line?: number;
  side?: "old" | "new";
};

export type ReviewPayload = {
  isActive: boolean;
  review: ReviewRecord;
  settings: ReviewSettings;
};

export type ReviewDetailPayload = {
  isActive: boolean;
  review: ReviewRecord;
  settings: ReviewSettings;
};

export type ReviewListPayload = {
  activeReviewId?: string;
  reviews: ReviewRecord[];
};
