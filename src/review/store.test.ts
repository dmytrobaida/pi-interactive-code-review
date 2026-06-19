import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { SettingsStore } from "./settings.js";
import { ReviewStore } from "./store.js";

let tempDirectory: string | undefined;

afterEach(async () => {
  if (tempDirectory !== undefined) {
    await rm(tempDirectory, { force: true, recursive: true });
    tempDirectory = undefined;
  }
});

describe("ReviewStore", () => {
  it("deletes empty pending reviews during inactive cleanup", async () => {
    const { reviewStore } = await createStores();
    const review = await reviewStore.create("head", "diff", "all");

    await expect(reviewStore.cleanupInactiveReviews()).resolves.toEqual({
      abandoned: 0,
      deleted: 1,
    });
    await expect(reviewStore.load(review.id)).rejects.toThrow();
  });

  it("keeps comment-bearing pending reviews as abandoned history", async () => {
    const { reviewStore } = await createStores();
    const review = await reviewStore.create("head", "diff", "all");

    await reviewStore.addSubmittedComments(review, [{ body: "Please check this." }]);
    await reviewStore.addIteration(review, "updated diff");

    await expect(reviewStore.cleanupInactiveReviews()).resolves.toEqual({
      abandoned: 1,
      deleted: 0,
    });
    await expect(reviewStore.load(review.id)).resolves.toMatchObject({ status: "abandoned" });
  });

  it("does not clean up the active pending review", async () => {
    const { reviewStore } = await createStores();
    const review = await reviewStore.create("head", "diff", "all");

    await expect(reviewStore.cleanupInactiveReviews(review.id)).resolves.toEqual({
      abandoned: 0,
      deleted: 0,
    });
    await expect(reviewStore.load(review.id)).resolves.toMatchObject({ status: "awaiting-review" });
  });
});

async function createStores(): Promise<{ reviewStore: ReviewStore }> {
  tempDirectory = await mkdtemp(path.join(os.tmpdir(), "pi-review-store-"));
  const settingsStore = new SettingsStore(tempDirectory);

  return { reviewStore: new ReviewStore(settingsStore) };
}
