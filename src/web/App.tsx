import type { FC } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { parseDiff } from "react-diff-view";

import { fetchReview, getReviewApiUrl } from "./api.js";
import { ReviewPage } from "./components/review-page/index.js";
import type { DraftComment, ReviewRecord, ReviewSettings } from "./types.js";

/**
 * Renders the browser review application.
 *
 * @returns Root React application element.
 */
export const App: FC = () => {
  const [review, setReview] = useState<ReviewRecord>();
  const [historicalReviews, setHistoricalReviews] = useState<ReviewRecord[]>([]);
  const [settings, setSettings] = useState<ReviewSettings>();
  const [drafts, setDrafts] = useState<DraftComment[]>([]);
  const [generalComment, setGeneralComment] = useState("");
  const [error, setError] = useState<string>();

  const reload = useCallback(async (): Promise<void> => {
    try {
      const payload = await fetchReview();

      setHistoricalReviews(payload.historicalReviews);
      setReview(payload.review);
      setSettings(payload.settings);
      setError(undefined);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load review.");
    }
  }, []);

  useReviewUpdates(reload);

  const files = useMemo(() => parseDiff(review?.iterations.at(-1)?.diff ?? ""), [review]);

  useHashAnchorScroll(review?.id, files.length);

  if (error !== undefined) {
    return <div className="mx-auto max-w-3xl p-8 text-red-700">{error}</div>;
  }

  if (review === undefined || settings === undefined) {
    return <div className="mx-auto max-w-3xl p-8">Loading review…</div>;
  }

  return (
    <ReviewPage
      drafts={drafts}
      files={files}
      generalComment={generalComment}
      historicalReviews={historicalReviews}
      onDraftsChange={setDrafts}
      onGeneralCommentChange={setGeneralComment}
      onReload={reload}
      review={review}
      settings={settings}
    />
  );
};

function useHashAnchorScroll(reviewId: string | undefined, fileCount: number): void {
  useEffect(() => {
    if (reviewId === undefined || fileCount === 0 || window.location.hash.length === 0) {
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
    });

    return (): void => {
      window.cancelAnimationFrame(frame);
    };
  }, [fileCount, reviewId]);
}

function useReviewUpdates(reload: () => Promise<void>): void {
  useEffect(() => {
    void reload();

    const events = new EventSource(getReviewApiUrl("/api/events"));

    events.addEventListener("review-updated", () => {
      void reload();
    });

    return (): void => {
      events.close();
    };
  }, [reload]);
}
