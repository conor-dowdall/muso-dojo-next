import { describe, expect, it } from "vitest";
import { getBuiltInProgressionSubtitle } from "../chordProgressions";

describe("getBuiltInProgressionSubtitle", () => {
  it("gives a named progression its numerals", () => {
    expect(getBuiltInProgressionSubtitle("majorTwoFiveOne")).toMatch(/^iim7/);
  });

  it("leaves out numerals that are already the name", () => {
    expect(getBuiltInProgressionSubtitle("oneFiveSixFour")).toBeUndefined();
  });
});
