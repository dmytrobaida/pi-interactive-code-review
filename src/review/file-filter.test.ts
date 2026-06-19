import { describe, expect, it } from "vitest";

import { filterReviewableFiles } from "./file-filter.js";

describe("filterReviewableFiles", () => {
  it("removes built-in generated review paths", () => {
    expect(
      filterReviewableFiles([
        "src/index.ts",
        ".review/reviews/active.json",
        "dist-web/assets/index.js",
        "node_modules/pkg/index.js",
      ]),
    ).toEqual(["src/index.ts"]);
  });

  it("applies project gitignore rules in addition to defaults", () => {
    expect(
      filterReviewableFiles(
        ["src/index.ts", "coverage/report.json", "tmp/output.log"],
        "coverage/\ntmp/*.log\n",
      ),
    ).toEqual(["src/index.ts"]);
  });
});
