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
  historicalReviews: ReviewRecord[];
  review: ReviewRecord;
  settings: ReviewSettings;
};
