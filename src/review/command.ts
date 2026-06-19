import type { ReviewFileSelection } from "./git.js";
import type { ReviewFileScope } from "./types.js";

export type CodeReviewCommand =
  | { selection: ReviewFileSelection; subcommand: "review" }
  | { subcommand: "settings" };

/**
 * Parses `/code-review` arguments into a subcommand and file selection.
 *
 * @param args Raw command argument string from pi.
 * @returns Parsed code-review command.
 */
export function parseCodeReviewCommand(args: string): CodeReviewCommand {
  const parts = args
    .trim()
    .split(/\s+/)
    .filter((part) => part.length > 0);

  if (parts[0] === "settings") {
    return { subcommand: "settings" };
  }

  return { selection: { scope: getRequestedScope(parts) }, subcommand: "review" };
}

/**
 * Resolves agent-touched files for the special touched review scope.
 *
 * @param selection Parsed file selection.
 * @param touchedFiles Files edited by the agent in the previous request.
 * @returns Selection with files attached when scope is touched.
 */
export function resolveSelectionFiles(
  selection: ReviewFileSelection,
  touchedFiles: string[],
): ReviewFileSelection {
  if (selection.scope !== "touched") {
    return selection;
  }

  return { files: touchedFiles, scope: "touched" };
}

function getRequestedScope(parts: string[]): ReviewFileScope {
  if (parts.includes("--staged")) {
    return "staged";
  }

  if (parts.includes("--unstaged") || parts.includes("--not-staged")) {
    return "unstaged";
  }

  if (parts.includes("--touched")) {
    return "touched";
  }

  return "all";
}
