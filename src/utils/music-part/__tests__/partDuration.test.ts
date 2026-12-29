import { describe, expect, it } from "vitest";
import { normalizePartDurationInBars } from "@/utils/music-part/partDuration";

describe("partDuration", () => {
  it("keeps the shares a bar can be split into", () => {
    expect(normalizePartDurationInBars(0.5)).toBe(0.5);
    expect(normalizePartDurationInBars(1 / 3)).toBeCloseTo(1 / 3);
    expect(normalizePartDurationInBars(4 / 7)).toBeCloseTo(4 / 7);
  });

  it("treats a whole bar, or a share nobody could author, as no share", () => {
    expect(normalizePartDurationInBars(1)).toBeUndefined();
    expect(normalizePartDurationInBars(0.33)).toBeUndefined();
    expect(normalizePartDurationInBars(0)).toBeUndefined();
  });
});
