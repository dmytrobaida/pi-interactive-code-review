import { readFile } from "node:fs/promises";
import path from "node:path";

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

import { filterReviewableFiles } from "./file-filter.js";
import type { ReviewFileScope } from "./types.js";

export type ReviewFileSelection = {
  files?: string[];
  scope: ReviewFileScope;
};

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
   * Lists changed files for the requested review scope.
   *
   * @param selection Review file scope and optional explicit touched files.
   * @returns Sorted project-relative paths that have reviewable changes.
   */
  public async getChangedFiles(selection: ReviewFileSelection): Promise<string[]> {
    const files = Array.from(new Set(await this.getRawChangedFiles(selection)));
    const reviewableFiles =
      selection.scope === "touched"
        ? await this.filterTouchedFiles(files)
        : await this.filterReviewableFiles(files);

    return reviewableFiles.sort((a, b) => a.localeCompare(b));
  }

  /**
   * Generates a unified diff for the requested review file selection.
   *
   * @param selection Review file scope and optional explicit file list.
   * @returns Unified git diff text for the selected files.
   */
  public async getDiff(selection: ReviewFileSelection): Promise<string> {
    const reviewFiles = selection.files ?? (await this.getChangedFiles(selection));

    if (reviewFiles.length === 0) {
      return "";
    }

    const tracked = await this.getTrackedDiff(selection.scope, reviewFiles);
    const untrackedFiles =
      selection.scope === "staged" ? [] : await this.getUntrackedFiles(reviewFiles);
    const addedDiffs = await Promise.all(untrackedFiles.map((file) => this.getAddedFileDiff(file)));

    return [tracked, ...addedDiffs].filter((diff) => diff.trim().length > 0).join("\n");
  }

  private async getRawChangedFiles(selection: ReviewFileSelection): Promise<string[]> {
    switch (selection.scope) {
      case "staged":
        return this.getCommandLines(["diff", "--name-only", "--cached", "HEAD", "--"]);
      case "unstaged":
        return [
          ...(await this.getCommandLines(["diff", "--name-only", "--"])),
          ...(await this.getUntrackedFileNames()),
        ];
      case "touched":
        return selection.files ?? [];
      case "all":
        return [
          ...(await this.getCommandLines(["diff", "--name-only", "HEAD", "--"])),
          ...(await this.getUntrackedFileNames()),
        ];
    }
  }

  private async getTrackedDiff(scope: ReviewFileScope, files: string[]): Promise<string> {
    const args = getDiffArgs(scope, files);
    const result = await this.pi.exec("git", args, { timeout: 10000 });

    if (result.code !== 0) {
      throw new Error("Unable to generate git diff for review.");
    }

    return result.stdout;
  }

  private async getCommandLines(args: string[]): Promise<string[]> {
    const result = await this.pi.exec("git", args, { timeout: 5000 });

    if (result.code !== 0) {
      throw new Error("Unable to list git changes for review.");
    }

    return lines(result.stdout);
  }

  private async filterTouchedFiles(files: string[]): Promise<string[]> {
    const localFiles = files.filter((file) => !isOutsideDirectory(file));
    const outsideFiles = files.filter(isOutsideDirectory);

    return [...(await this.filterReviewableFiles(localFiles)), ...outsideFiles];
  }

  private async filterReviewableFiles(files: string[]): Promise<string[]> {
    try {
      return filterReviewableFiles(
        files,
        await readFile(path.join(this.cwd, ".gitignore"), "utf8"),
      );
    } catch {
      return filterReviewableFiles(files);
    }
  }

  private async getUntrackedFileNames(): Promise<string[]> {
    return this.getCommandLines(["ls-files", "--others", "--exclude-standard"]);
  }

  private async getUntrackedFiles(files: string[]): Promise<string[]> {
    const allowed = new Set(files);

    return (await this.filterReviewableFiles(await this.getUntrackedFileNames())).filter((file) =>
      allowed.has(file),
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

function isOutsideDirectory(filePath: string): boolean {
  return filePath.startsWith("..") || path.isAbsolute(filePath);
}

function getDiffArgs(scope: ReviewFileScope, files: string[]): string[] {
  const baseArgs = ["diff", "--no-ext-diff", "--binary", "--find-renames", "-U3"];

  switch (scope) {
    case "staged":
      return [...baseArgs, "--cached", "HEAD", "--", ...files];
    case "unstaged":
    case "touched":
      return [...baseArgs, "--", ...files];
    case "all":
      return [...baseArgs, "HEAD", "--", ...files];
  }
}

function lines(value: string): string[] {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}
