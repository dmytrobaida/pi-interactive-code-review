import type { ReviewSettings } from "./types.js";

/**
 * Formats settings as selectable command entries.
 *
 * @param settings Current persisted review settings.
 * @returns Human-readable setting toggle options.
 */
export function formatSettingsOptions(settings: ReviewSettings): string[] {
  return [
    `autoAskReview: ${String(settings.autoAskReview)}`,
    `autoOpenBrowser: ${String(settings.autoOpenBrowser)}`,
    `commentMode: ${settings.commentMode}`,
    `diffView: ${settings.diffView}`,
    `showHistoricalDiscussions: ${String(settings.showHistoricalDiscussions)}`,
  ];
}

/**
 * Mutates the setting represented by a selected command option.
 *
 * @param settings Settings object to update.
 * @param choice Selected option text from the settings menu.
 */
export function toggleSelectedSetting(settings: ReviewSettings, choice: string): void {
  if (choice.startsWith("autoAskReview")) {
    settings.autoAskReview = !settings.autoAskReview;
  } else if (choice.startsWith("autoOpenBrowser")) {
    settings.autoOpenBrowser = !settings.autoOpenBrowser;
  } else if (choice.startsWith("commentMode")) {
    settings.commentMode = settings.commentMode === "batch" ? "interactive" : "batch";
  } else if (choice.startsWith("diffView")) {
    settings.diffView = settings.diffView === "split" ? "unified" : "split";
  } else if (choice.startsWith("showHistoricalDiscussions")) {
    settings.showHistoricalDiscussions = !settings.showHistoricalDiscussions;
  }
}
