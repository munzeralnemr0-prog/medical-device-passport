import { describe, expect, it } from "vitest";
import { LABEL_SIZES, LABEL_SIZE_IDS } from "@/lib/labels";

describe("label print sizes", () => {
  it("offers a five-column size", () => {
    expect(LABEL_SIZE_IDS).toContain("mini");
    expect(LABEL_SIZES.mini.columns).toBe(5);
  });
});