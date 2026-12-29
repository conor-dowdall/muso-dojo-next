import { describe, expect, it } from "vitest";
import { progressionPrefersSwing } from "@/utils/music-theory/chordProgressionRhythm";

describe("progressionPrefersSwing", () => {
  it("swings Jazz and Blues, and nothing else", () => {
    expect(progressionPrefersSwing("twelveBarBlues")).toBe(true);
    expect(progressionPrefersSwing("majorTwoFiveOne")).toBe(true);
    expect(progressionPrefersSwing("oneOneFiveFive")).toBe(false);
    expect(
      progressionPrefersSwing({
        chords: [
          { chordCollectionKey: "major", degree: "1", durationInBars: 1 },
        ],
      }),
    ).toBe(false);
  });
});
