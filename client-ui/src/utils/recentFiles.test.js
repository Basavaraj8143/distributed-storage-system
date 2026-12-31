import { beforeEach, describe, expect, it } from "vitest";
import { addRecentFile, getRecentFiles } from "./recentFiles";

describe("recent files", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("stores and returns recent uploads", () => {
    addRecentFile({ fileId: "file-1", filename: "report.pdf" });

    expect(getRecentFiles()).toEqual([
      { fileId: "file-1", filename: "report.pdf" }
    ]);
  });

  it("deduplicates files and keeps the newest entry first", () => {
    addRecentFile({ fileId: "file-1", filename: "old-name.txt" });
    addRecentFile({ fileId: "file-1", filename: "new-name.txt" });

    expect(getRecentFiles()).toHaveLength(1);
    expect(getRecentFiles()[0].filename).toBe("new-name.txt");
  });
});
