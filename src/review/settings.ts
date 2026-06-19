import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import type { ReviewSettings } from "./types.js";

const REVIEW_DIR = ".review";
const CONFIG_FILE = "config.json";

const DEFAULT_SETTINGS: ReviewSettings = {
  autoAskReview: false,
  autoOpenBrowser: false,
  commentMode: "batch",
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
      const parsed = JSON.parse(content) as Partial<ReviewSettings>;

      return { ...DEFAULT_SETTINGS, ...parsed };
    } catch {
      return DEFAULT_SETTINGS;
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
