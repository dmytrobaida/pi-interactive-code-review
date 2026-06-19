import ignore from "ignore";

export const DEFAULT_IGNORED_REVIEW_FILES = [".review/**", "dist-web/**", "node_modules/**"];

/**
 * Applies built-in and project gitignore rules to changed review files.
 *
 * @param files Project-relative file paths reported by git.
 * @param gitignoreContent Optional project `.gitignore` content.
 * @returns Files that should be included in the interactive review.
 */
export function filterReviewableFiles(files: string[], gitignoreContent?: string): string[] {
  const matcher = ignore().add(DEFAULT_IGNORED_REVIEW_FILES);

  if (gitignoreContent !== undefined) {
    matcher.add(gitignoreContent);
  }

  return matcher.filter(files);
}
