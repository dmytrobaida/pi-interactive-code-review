import { readFile } from "node:fs/promises";
import path from "node:path";

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import ignore from "ignore";

const DEFAULT_IGNORED_REVIEW_FILES = [".review/**", "node_modules/**"];

/** Reads git state and generates review diffs against HEAD. */
export class GitReviewSource {
  /**
   * Creates a git-backed review source.
   *
   * @param pi Pi API used to execute git commands through the extension runtime.
   * @param cwd Project working directory used to normalize generated diff paths.
   */
  public constructor(
    private readonly pi: ExtensionAPI,
    private readonly cwd: string,
  ) {}

  /** Ensures the current project is inside a git work tree before review starts. */
  public async requireGitRepo(): Promise<void> {
    const result = await this.pi.exec("git", ["rev-parse", "--is-inside-work-tree"], {
      timeout: 5000,
    });

    if (result.code !== 0 || result.stdout.trim() !== "true") {
      throw new Error("Interactive code review requires a git repository.");
    }
  }

  /**
   * Returns the git HEAD SHA used as the immutable review baseline.
   *
   * @returns Full git commit SHA for HEAD.
   */
  public async getHeadSha(): Promise<string> {
    const result = await this.pi.exec("git", ["rev-parse", "HEAD"], { timeout: 5000 });

    if (result.code !== 0) {
      throw new Error("Unable to read git HEAD SHA.");
    }

    return result.stdout.trim();
  }

  /**
   * Lists tracked and untracked files that differ from the HEAD baseline.
   *
   * @returns Sorted project-relative paths that have reviewable changes.
   */
  public async getChangedFiles(): Promise<string[]> {
    const tracked = await this.pi.exec("git", ["diff", "--name-only", "HEAD", "--"], {
      timeout: 5000,
    });
    const untracked = await this.pi.exec("git", ["ls-files", "--others", "--exclude-standard"], {
      timeout: 5000,
    });

    if (tracked.code !== 0 || untracked.code !== 0) {
      throw new Error("Unable to list git changes for review.");
    }

    const reviewableFiles = await this.filterReviewableFiles(
      Array.from(new Set([...lines(tracked.stdout), ...lines(untracked.stdout)])),
    );

    return reviewableFiles.sort((a, b) => a.localeCompare(b));
  }

  /**
   * Generates a cumulative unified diff from git HEAD to the current working tree.
   *
   * @param files Optional file list to restrict the diff; untracked files are rendered as additions.
   * @returns Unified git diff text including tracked changes and untracked files as additions.
   */
  public async getDiff(files?: string[]): Promise<string> {
    const reviewFiles = files ?? (await this.getChangedFiles());
    const args = ["diff", "--no-ext-diff", "--binary", "--find-renames", "-U3", "HEAD", "--"];

    args.push(...reviewFiles);

    const tracked = await this.pi.exec("git", args, { timeout: 10000 });

    if (tracked.code !== 0) {
      throw new Error("Unable to generate git diff for review.");
    }

    const untrackedFiles = await this.getUntrackedFiles(files);
    const addedDiffs = await Promise.all(untrackedFiles.map((file) => this.getAddedFileDiff(file)));

    return [tracked.stdout, ...addedDiffs].filter((diff) => diff.trim().length > 0).join("\n");
  }

  private async filterReviewableFiles(files: string[]): Promise<string[]> {
    const matcher = ignore().add(DEFAULT_IGNORED_REVIEW_FILES);

    try {
      matcher.add(await readFile(path.join(this.cwd, ".gitignore"), "utf8"));
    } catch {
      // A project without .gitignore should still use the built-in review filters.
    }

    return matcher.filter(files);
  }

  private async getUntrackedFiles(files?: string[]): Promise<string[]> {
    const result = await this.pi.exec("git", ["ls-files", "--others", "--exclude-standard"], {
      timeout: 5000,
    });

    if (result.code !== 0) {
      throw new Error("Unable to list untracked files for review.");
    }

    const allowed = files === undefined ? undefined : new Set(files);

    return (await this.filterReviewableFiles(lines(result.stdout))).filter(
      (file) => allowed === undefined || allowed.has(file),
    );
  }

  private async getAddedFileDiff(file: string): Promise<string> {
    const result = await this.pi.exec("git", ["diff", "--no-index", "--", "/dev/null", file], {
      timeout: 10000,
    });

    if (result.code !== 0 && result.code !== 1) {
      throw new Error(`Unable to generate added-file diff for ${file}.`);
    }

    return result.stdout
      .replaceAll("--- /dev/null", "--- a/" + file)
      .replaceAll(`+++ ${this.cwd}/`, "+++ b/")
      .replaceAll(`+++ ${file}`, `+++ b/${file}`);
  }
}

function lines(value: string): string[] {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}
