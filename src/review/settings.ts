import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import type { ReviewSettings } from "./types.js";

const REVIEW_DIR = ".review";
const CONFIG_FILE = "config.json";

export const DEFAULT_SETTINGS: ReviewSettings = {
  autoAskReview: false,
  autoOpenBrowser: false,
  diffView: "split",
  showHistoricalDiscussions: true,
};

/** Manages project-local review settings and `.review` directory paths. */
export class SettingsStore {
  /**
   * Creates a settings store rooted at the active project directory.
   *
   * @param cwd Project working directory where `.review` is stored.
   */
  public constructor(private readonly cwd: string) {}

  /**
   * Returns the project-local review knowledge base directory.
   *
   * @returns Absolute path to `.review` in the current project.
   */
  public get reviewDir(): string {
    return path.join(this.cwd, REVIEW_DIR);
  }

  /**
   * Returns the directory containing one JSON file per review.
   *
   * @returns Absolute path to `.review/reviews`.
   */
  public get reviewsDir(): string {
    return path.join(this.reviewDir, "reviews");
  }

  /**
   * Loads project settings, falling back to defaults when config is absent.
   *
   * @returns Effective review settings for the project.
   */
  public async load(): Promise<ReviewSettings> {
    try {
      const content = await readFile(this.configPath, "utf8");

      return parseReviewSettings(JSON.parse(content));
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  /**
   * Persists project-local review settings to `.review/config.json`.
   *
   * @param settings Settings selected by the user through the pi command.
   */
  public async save(settings: ReviewSettings): Promise<void> {
    await this.ensureDirectories();
    await writeFile(this.configPath, `${JSON.stringify(settings, null, 2)}\n`, "utf8");
  }

  /** Ensures `.review` and `.review/reviews` exist before writing state. */
  public async ensureDirectories(): Promise<void> {
    await mkdir(this.reviewsDir, { recursive: true });
  }

  private get configPath(): string {
    return path.join(this.reviewDir, CONFIG_FILE);
  }
}

/**
 * Normalizes persisted settings and ignores legacy or unknown config keys.
 *
 * @param value Parsed JSON value from `.review/config.json`.
 * @returns Complete settings object using defaults for absent or invalid values.
 */
export function parseReviewSettings(value: unknown): ReviewSettings {
  if (!isRecord(value)) {
    return { ...DEFAULT_SETTINGS };
  }

  return {
    autoAskReview:
      typeof value.autoAskReview === "boolean"
        ? value.autoAskReview
        : DEFAULT_SETTINGS.autoAskReview,
    autoOpenBrowser:
      typeof value.autoOpenBrowser === "boolean"
        ? value.autoOpenBrowser
        : DEFAULT_SETTINGS.autoOpenBrowser,
    diffView:
      value.diffView === "split" || value.diffView === "unified"
        ? value.diffView
        : DEFAULT_SETTINGS.diffView,
    showHistoricalDiscussions:
      typeof value.showHistoricalDiscussions === "boolean"
        ? value.showHistoricalDiscussions
        : DEFAULT_SETTINGS.showHistoricalDiscussions,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
