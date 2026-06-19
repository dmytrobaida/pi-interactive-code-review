import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { DEFAULT_SETTINGS, parseReviewSettings, SettingsStore } from "./settings.js";

let tempDirectory: string | undefined;

afterEach(async () => {
  if (tempDirectory !== undefined) {
    await rm(tempDirectory, { force: true, recursive: true });
    tempDirectory = undefined;
  }
});

describe("SettingsStore", () => {
  it("loads defaults when config is absent", async () => {
    const store = new SettingsStore(await createTempDirectory());

    await expect(store.load()).resolves.toEqual(DEFAULT_SETTINGS);
  });

  it("ignores legacy commentMode and invalid setting values", () => {
    expect(
      parseReviewSettings({
        autoAskReview: true,
        autoOpenBrowser: "yes",
        commentMode: "interactive",
        diffView: "side-by-side",
        showHistoricalDiscussions: false,
      }),
    ).toEqual({
      ...DEFAULT_SETTINGS,
      autoAskReview: true,
      showHistoricalDiscussions: false,
    });
  });

  it("loads persisted valid settings", async () => {
    const directory = await createTempDirectory();
    const store = new SettingsStore(directory);

    await store.ensureDirectories();
    await writeFile(
      path.join(store.reviewDir, "config.json"),
      JSON.stringify({ autoOpenBrowser: true, diffView: "unified" }),
      "utf8",
    );

    await expect(store.load()).resolves.toEqual({
      ...DEFAULT_SETTINGS,
      autoOpenBrowser: true,
      diffView: "unified",
    });
  });
});

async function createTempDirectory(): Promise<string> {
  tempDirectory = await mkdtemp(path.join(os.tmpdir(), "pi-review-settings-"));

  return tempDirectory;
}
