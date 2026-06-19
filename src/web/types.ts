import type {
  ReviewComment,
  ReviewIteration,
  ReviewRecord,
  ReviewResolution,
  ReviewSettings,
} from "../review/types.js";

export type { ReviewComment, ReviewIteration, ReviewRecord, ReviewResolution, ReviewSettings };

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
