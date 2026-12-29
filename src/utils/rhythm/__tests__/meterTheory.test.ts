import { describe, expect, it } from "vitest";
import {
  getGroupedBeatEighths,
  getMeterBeats,
  getNoteValueLabel,
} from "@/utils/rhythm/meterTheory";

describe("meter theory", () => {
  it("counts the beats a bar is felt in", () => {
    const getBeats = (beats: number, beatUnit: 4 | 8) => {
      const { count, eighths } = getMeterBeats({ beats, beatUnit });
      return [count, eighths];
    };

    expect(getBeats(4, 4)).toEqual([4, 2]);
    expect(getBeats(6, 4)).toEqual([6, 2]);
    expect(getBeats(3, 8)).toEqual([3, 1]);
    expect(getBeats(7, 8)).toEqual([7, 1]);
    expect(getBeats(6, 8)).toEqual([2, 3]);
    expect(getBeats(12, 8)).toEqual([4, 3]);
  });

  it("feels evenly grouped eighths in bigger beats", () => {
    expect(getGroupedBeatEighths([3, 3])).toBe(3);
    expect(getGroupedBeatEighths([3, 3, 3, 3])).toBe(3);
    expect(getGroupedBeatEighths([4, 4])).toBe(2);
    expect(getGroupedBeatEighths([2, 2, 2, 3])).toBe(1);
    expect(getGroupedBeatEighths([3])).toBe(1);
  });

  it("names the notes that divide each kind of beat", () => {
    const getLabels = (beatEighths: 1 | 2 | 3) =>
      [1, 2, 3, 4, 5, 6, 7, 8].map((count) =>
        getNoteValueLabel(count, beatEighths),
      );

    expect(getLabels(2)).toEqual([
      "Quarter Notes",
      "Eighth Notes",
      "Eighth-Note Triplets",
      "Sixteenth Notes",
      "Quintuplets",
      "Sixteenth-Note Triplets",
      "Septuplets",
      "Thirty-Second Notes",
    ]);
    expect(getLabels(1)).toEqual([
      "Eighth Notes",
      "Sixteenth Notes",
      "Sixteenth-Note Triplets",
      "Thirty-Second Notes",
      "Quintuplets",
      "Thirty-Second-Note Triplets",
      "Septuplets",
      "Sixty-Fourth Notes",
    ]);
    expect(getLabels(3)).toEqual([
      "Dotted Quarter Notes",
      "Dotted Eighth Notes",
      "Eighth Notes",
      "Dotted Sixteenth Notes",
      "Quintuplets",
      "Sixteenth Notes",
      "Septuplets",
      "Dotted Thirty-Second Notes",
    ]);
  });
});
