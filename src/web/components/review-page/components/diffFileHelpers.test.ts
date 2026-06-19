import { parseDiff } from "react-diff-view";
import { describe, expect, it } from "vitest";

import { getFilePath, getSelectedLine } from "./diffFileHelpers.js";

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

    expect(getFilePath(file)).toBe("src/new.ts");
  });

  it("maps a clicked inserted change to a new-side line comment location", () => {
    const [file] = parseDiff(addedFileDiff);
    const [change] = file.hunks[0].changes;

    expect(getSelectedLine(change, "new", getFilePath(file))).toMatchObject({
      filePath: "src/new.ts",
      line: 1,
      side: "new",
    });
  });
});
