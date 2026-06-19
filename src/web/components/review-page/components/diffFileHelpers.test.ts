import { getReviewFilePath } from "@web/review-file.js";
import { getChangeKey, parseDiff } from "react-diff-view";
import { describe, expect, it } from "vitest";

import { getSelectedLine, getThreadWidgets } from "./diffFileHelpers.js";

const addedFileDiff = `diff --git a/src/new.ts b/src/new.ts
new file mode 100644
index 0000000..1111111
--- /dev/null
+++ b/src/new.ts
@@ -0,0 +1 @@
+export const value = 1;
`;

describe("diffFileHelpers", () => {
  it("uses the non-dev-null path for added files", () => {
    const [file] = parseDiff(addedFileDiff);

    expect(getReviewFilePath(file)).toBe("src/new.ts");
  });

  it("maps a clicked inserted change to a new-side line comment location", () => {
    const [file] = parseDiff(addedFileDiff);
    const [change] = file.hunks[0].changes;

    expect(getSelectedLine(change, "new", getReviewFilePath(file))).toMatchObject({
      filePath: "src/new.ts",
      line: 1,
      side: "new",
    });
  });

  it("adds agent resolution widgets to addressed diff locations", () => {
    const [file] = parseDiff(addedFileDiff);
    const [change] = file.hunks[0].changes;
    const widgets = getThreadWidgets({
      drafts: [],
      file,
      onAddDraft: () => undefined,
      onAskDraft: () => Promise.resolve(),
      onRemoveDraft: () => undefined,
      onUpdateDraft: () => undefined,
      review: {
        id: "review-1",
        headSha: "head",
        fileScope: "all",
        status: "awaiting-review",
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        comments: [],
        resolutions: [
          {
            id: "resolution-1",
            commentIds: ["general-comment"],
            kind: "fixed",
            summary: "Updated the changed line.",
            addressedLocations: [{ filePath: "src/new.ts", line: 1, side: "new" }],
            createdAt: "2026-01-01T00:00:00.000Z",
          },
        ],
        iterations: [],
      },
    });

    expect(widgets).toHaveProperty(getChangeKey(change));
  });
});
