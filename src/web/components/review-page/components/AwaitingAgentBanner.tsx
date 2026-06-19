import type { FC } from "react";

/**
 * Shows that submitted comments are currently being handled by the agent.
 *
 * @returns Rendered React element.
 */
export const AwaitingAgentBanner: FC = () => (
  <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-900">
    Waiting for the agent to address submitted review comments…
  </div>
);
