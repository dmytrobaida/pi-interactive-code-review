import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

import { ReviewCoordinator } from "./review/coordinator.js";

/**
 * Registers the interactive code review extension.
 *
 * @param pi Pi extension API.
 */
export default function registerInteractiveCodeReview(pi: ExtensionAPI): void {
  const review = new ReviewCoordinator(pi, process.cwd());

  review.register();
}
