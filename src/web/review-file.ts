import { parseDiff } from "react-diff-view";

export type ReviewFile = ReturnType<typeof parseDiff>[number];
