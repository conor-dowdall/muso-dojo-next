import { chordProgressions } from "@musodojo/music-theory-data";
import { describe, expect, it } from "vitest";
import {
  getChordProgressionDisplayLabels,
  getChordProgressionDisplaySummary,
} from "@/utils/music-theory/chordProgressions";

describe("chord progression display", () => {
  it("uses practical chord names without losing theoretical Roman analysis", () => {
    const summary = getChordProgressionDisplaySummary(
      "C♯",
      chordProgressions.jazzBlues,
    );

    expect(summary.chordNames).toContain("G°7");
    expect(summary.chordNames.join(" ")).not.toContain("F𝄪");
    expect(summary.romanNames.join(" ")).toContain("♯iv°7");
  });

  it("separates resolved chord and Roman summaries by bar", () => {
    expect(
      getChordProgressionDisplayLabels("C", "oneOneFiveFive"),
    ).toMatchObject({
      chordLabel: "C | C | G | G",
      romanLabel: "I | I | V | V",
    });
  });
});
