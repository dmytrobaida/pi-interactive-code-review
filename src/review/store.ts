import { createHash } from "node:crypto";
import { readdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

import { SettingsStore } from "./settings.js";
import type { ReviewComment, ReviewFileScope, ReviewRecord, ReviewResolution } from "./types.js";

/** Persists review records as project-local JSON files under `.review/reviews`. */
export class ReviewStore {
  /**
   * Creates a review store bound to the configured project review directory.
   *
   * @param settingsStore Store that resolves `.review` paths and ensures directories exist.
   */
  public constructor(private readonly settingsStore: SettingsStore) {}

  /**
   * Creates a new review record with its first HEAD-to-working-tree diff iteration.
   *
   * @param headSha Git HEAD SHA used as the review baseline.
   * @param diff Unified git diff captured for the initial review iteration.
   * @param fileScope File scope used to build the review diff.
   * @returns Newly persisted review record.
   */
  public async create(
    headSha: string,
    diff: string,
    fileScope: ReviewFileScope,
  ): Promise<ReviewRecord> {
    await this.settingsStore.ensureDirectories();

    const now = new Date().toISOString();
    const review: ReviewRecord = {
      id: createTimestampId(),
      headSha,
      fileScope,
      status: "awaiting-review",
      createdAt: now,
      updatedAt: now,
      comments: [],
      resolutions: [],
      iterations: [
        {
          id: 1,
          createdAt: now,
          diff,
          diffHash: hashDiff(diff),
          submittedCommentIds: [],
          resolutionIds: [],
        },
      ],
    };

    await this.save(review);

    return review;
  }

  /**
   * Writes the complete review record to its timestamp-named JSON file.
   *
   * @param review Review record to persist.
   */
  public async save(review: ReviewRecord): Promise<void> {
    await this.settingsStore.ensureDirectories();
    await writeFile(this.getReviewPath(review.id), `${JSON.stringify(review, null, 2)}\n`, "utf8");
  }

  /**
   * Loads one persisted review record by timestamp id.
   *
   * @param id Timestamp review id without the `.json` extension.
   * @returns Parsed review record from `.review/reviews`.
   */
  public async load(id: string): Promise<ReviewRecord> {
    const content = await readFile(this.getReviewPath(id), "utf8");

    return normalizeReview(JSON.parse(content) as ReviewRecord);
  }

  /**
   * Loads historical reviews for optional cross-review discussion context.
   *
   * @param activeReviewId Review id to exclude from historical results.
   * @returns Previously persisted reviews ordered from oldest to newest.
   */
  public async listHistorical(activeReviewId: string): Promise<ReviewRecord[]> {
    await this.settingsStore.ensureDirectories();
    const reviewIds = (await this.listReviewIds()).filter((id) => id !== activeReviewId);

    return Promise.all(reviewIds.map((id) => this.load(id)));
  }

  /**
   * Deletes empty pending reviews and marks comment-bearing pending reviews abandoned.
   *
   * @param activeReviewId Optional review id to leave untouched during cleanup.
   * @returns Number of deleted and abandoned records.
   */
  public async cleanupInactiveReviews(
    activeReviewId?: string,
  ): Promise<{ abandoned: number; deleted: number }> {
    await this.settingsStore.ensureDirectories();
    const reviewIds = await this.listReviewIds();
    let abandoned = 0;
    let deleted = 0;

    for (const id of reviewIds.filter((reviewId) => reviewId !== activeReviewId)) {
      const review = await this.load(id);

      if (review.status !== "awaiting-review") {
        continue;
      }

      if (hasDiscussion(review)) {
        await this.abandon(review);
        abandoned += 1;
      } else {
        await unlink(this.getReviewPath(review.id));
        deleted += 1;
      }
    }

    return { abandoned, deleted };
  }

  /**
   * Abandons a pending review or deletes it when it has no discussion history.
   *
   * @param review Review to abandon or delete.
   * @returns Abandoned review when kept, otherwise undefined after deletion.
   */
  public async abandonOrDelete(review: ReviewRecord): Promise<ReviewRecord | undefined> {
    if (!hasDiscussion(review)) {
      await unlink(this.getReviewPath(review.id));

      return undefined;
    }

    return this.abandon(review);
  }

  /**
   * Appends submitted browser comments and marks the review as waiting for agent work.
   *
   * @param review Active review record to update.
   * @param comments Browser-submitted comments before ids and timestamps are assigned.
   * @returns Updated review record with submitted comments attached.
   */
  public async addSubmittedComments(
    review: ReviewRecord,
    comments: Omit<ReviewComment, "id" | "createdAt" | "status" | "submittedAt">[],
  ): Promise<ReviewRecord> {
    const now = new Date().toISOString();
    const created = comments.map((comment) => ({
      ...comment,
      id: crypto.randomUUID(),
      status: "submitted" as const,
      createdAt: now,
      submittedAt: now,
    }));

    review.comments.push(...created);
    review.status = "awaiting-agent";
    review.updatedAt = now;
    review.iterations.at(-1)?.submittedCommentIds.push(...created.map((comment) => comment.id));
    await this.save(review);

    return review;
  }

  /**
   * Adds a fresh review iteration after the agent has responded to comments.
   *
   * @param review Active review record to update.
   * @param diff Latest cumulative git diff from HEAD to the working tree.
   * @returns Updated review record with a new diff iteration.
   */
  public async addIteration(review: ReviewRecord, diff: string): Promise<ReviewRecord> {
    const now = new Date().toISOString();

    review.status = "awaiting-review";
    review.updatedAt = now;
    review.iterations.push({
      id: review.iterations.length + 1,
      createdAt: now,
      diff,
      diffHash: hashDiff(diff),
      submittedCommentIds: [],
      resolutionIds: [],
    });
    await this.save(review);

    return review;
  }

  /**
   * Records the agent's structured answer or fix for submitted review comments.
   *
   * @param review Active review record to update.
   * @param resolution Resolution payload supplied by the agent review tool.
   * @returns Updated review record with comment statuses linked to the resolution.
   */
  public async addResolution(
    review: ReviewRecord,
    resolution: Omit<ReviewResolution, "id" | "createdAt">,
  ): Promise<ReviewRecord> {
    const now = new Date().toISOString();
    const created = { ...resolution, id: crypto.randomUUID(), createdAt: now };

    review.resolutions.push(created);
    review.updatedAt = now;

    for (const comment of review.comments) {
      if (created.commentIds.includes(comment.id)) {
        comment.status = created.kind === "fixed" ? "resolved" : "answered";
        comment.resolutionId = created.id;
      }
    }

    review.iterations.at(-1)?.resolutionIds.push(created.id);
    await this.save(review);

    return review;
  }

  /**
   * Marks the review as approved and stores final approval metadata.
   *
   * @param review Active review record to approve.
   * @returns Approved review record with approval timestamp and resolved count.
   */
  public async approve(review: ReviewRecord): Promise<ReviewRecord> {
    const now = new Date().toISOString();

    review.status = "approved";
    review.approvedAt = now;
    review.approvedDiffAgainst = review.headSha;
    review.commentsResolved = review.comments.filter(
      (comment) => comment.status === "resolved" || comment.status === "answered",
    ).length;
    review.updatedAt = now;
    await this.save(review);

    return review;
  }

  private async abandon(review: ReviewRecord): Promise<ReviewRecord> {
    review.status = "abandoned";
    review.updatedAt = new Date().toISOString();
    await this.save(review);

    return review;
  }

  private async listReviewIds(): Promise<string[]> {
    const entries = await readdir(this.settingsStore.reviewsDir);

    return entries
      .filter((entry) => entry.endsWith(".json"))
      .map((entry) => entry.replace(/\.json$/, ""))
      .sort();
  }

  private getReviewPath(id: string): string {
    return path.join(this.settingsStore.reviewsDir, `${id}.json`);
  }
}

function createTimestampId(): string {
  return new Date()
    .toISOString()
    .replaceAll(":", "-")
    .replace(/\.\d{3}Z$/, "Z");
}

function normalizeReview(review: ReviewRecord): ReviewRecord {
  const persistedReview = review as Omit<ReviewRecord, "fileScope"> & {
    fileScope?: ReviewFileScope;
  };

  persistedReview.fileScope ??= "all";

  for (const iteration of persistedReview.iterations) {
    const persistedIteration = iteration as { diff: string; diffHash?: string };

    persistedIteration.diffHash ??= hashDiff(iteration.diff);
  }

  return persistedReview as ReviewRecord;
}

function hasDiscussion(review: ReviewRecord): boolean {
  return review.comments.length > 0 || review.resolutions.length > 0;
}

/**
 * Creates a stable hash for comparing review diff snapshots.
 *
 * @param diff Unified diff text captured for a review iteration.
 * @returns SHA-256 hex digest for the diff.
 */
export function hashDiff(diff: string): string {
  return createHash("sha256").update(diff).digest("hex");
}
