import { describe, expect, it } from "vitest";
import {
  getNearestSlotIndex,
  getShiftedIndex,
} from "@/hooks/interaction/useDragReorder";

// Two columns, two rows, the last slot empty.
const slots = [
  { height: 50, left: 0, top: 0, width: 100 },
  { height: 50, left: 110, top: 0, width: 100 },
  { height: 50, left: 0, top: 60, width: 100 },
];

describe("drag reorder geometry", () => {
  it("finds the nearest slot across rows and beyond the edges", () => {
    expect(getNearestSlotIndex(slots, 60, 20)).toBe(0);
    expect(getNearestSlotIndex(slots, 150, 30)).toBe(1);
    expect(getNearestSlotIndex(slots, 20, 80)).toBe(2);
    expect(getNearestSlotIndex(slots, 900, -40)).toBe(1);
  });

  it.each([
    { from: 0, to: 2, expected: ["b", "c", "a", "d"] },
    { from: 3, to: 1, expected: ["a", "d", "b", "c"] },
    { from: 1, to: 1, expected: ["a", "b", "c", "d"] },
  ])("previews moving $from to $to", ({ expected, from, to }) => {
    const preview: string[] = [];
    ["a", "b", "c", "d"].forEach((item, index) => {
      preview[getShiftedIndex(index, from, to)] = item;
    });
    expect(preview).toEqual(expected);
  });
});
