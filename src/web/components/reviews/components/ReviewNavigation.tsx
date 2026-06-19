import type { ReviewRecord } from "@web/types.js";
import type { FC } from "react";

type ReviewNavigationProps = {
  isActive: boolean;
  review: ReviewRecord;
};

/**
 * Renders links between the review list, conversation, and files pages.
 */
export const ReviewNavigation: FC<ReviewNavigationProps> = ({ isActive, review }) => (
  <nav className="flex items-center gap-3 text-sm">
    <a className="text-blue-700 hover:underline" href="/reviews">
      Reviews
    </a>
    <span className="text-slate-400">/</span>
    <a
      className="font-medium text-blue-700 hover:underline"
      href={`/review/${review.id}/conversation`}
    >
      Conversation
    </a>
    <a className="text-blue-700 hover:underline" href={`/review/${review.id}/files`}>
      Files changed{isActive ? "" : " (readonly)"}
    </a>
  </nav>
);
