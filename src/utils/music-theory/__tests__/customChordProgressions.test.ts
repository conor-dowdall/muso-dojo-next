import {
  chordProgression,
  chordProgressions,
  flatChordRootDegrees,
} from "@musodojo/music-theory-data";
import { describe, expect, it } from "vitest";
import { type RhythmMeter } from "@/data/rhythmPresets";
import { type ChordPlacement } from "@/types/custom-chord-progression";
import {
  createCustomProgressionBars,
  createCustomProgressionFromBars,
  customChordProgressionFlatDegrees,
  formatBarMeters,
  getMainBarMeter,
  normalizeCustomChordProgression,
  matchCustomProgressionBar,
  normalizeSavedChordProgressions,
  removeCustomProgressionDraftChord,
  selectCustomProgressionBarPosition,
  setCustomProgressionBarMeter,
} from "@/utils/music-theory/customChordProgressions";

const twoFour = { beats: 2, beatUnit: 4 } as const;
const threeFour = { beats: 3, beatUnit: 4 } as const;
const fourFour = { beats: 4, beatUnit: 4 } as const;
const fiveFour = { beats: 5, beatUnit: 4 } as const;
const sixEight = { beats: 6, beatUnit: 8 } as const;
const sevenEight = { beats: 7, beatUnit: 8 } as const;

function chord(degree: "1" | "4" | "5", durationInBars: number) {
  return { chordCollectionKey: "major" as const, degree, durationInBars };
}

/** Where each chord starts, counted in positions of the bar. */
function getStarts(
  bar: { chords: readonly { durationInBars: number }[] } | undefined,
  positionCount: number,
) {
  let elapsed = 0;
  return bar?.chords.map(({ durationInBars }) => {
    const start = Math.round(elapsed * positionCount);
    elapsed += durationInBars;
    return start;
  });
}

describe("customChordProgressions", () => {
  it("uses the package flat intervals and preserves optional sharp spellings", () => {
    expect(customChordProgressionFlatDegrees).toBe(flatChordRootDegrees);

    const progression = createCustomProgressionFromBars([
      {
        chords: [
          {
            degree: "♯4",
            chordCollectionKey: "diminishedTriad",
            durationInBars: 1,
          },
        ],
      },
    ]);

    expect(progression?.chords[0]?.degree).toBe("♯4");
    expect(
      progression && chordProgression.getDirectRomanSymbols(progression),
    ).toEqual(["♯iv°"]);
  });

  it("converts visual bar slots into exact fractional chord events", () => {
    const progression = createCustomProgressionFromBars([
      {
        chords: [
          { degree: "1", chordCollectionKey: "major", durationInBars: 1 },
        ],
      },
      {
        chords: [
          { degree: "4", chordCollectionKey: "major", durationInBars: 0.5 },
          {
            degree: "5",
            chordCollectionKey: "dominant7",
            durationInBars: 0.5,
          },
        ],
      },
      {
        chords: [
          {
            degree: "1",
            chordCollectionKey: "major",
            durationInBars: 1 / 3,
          },
          {
            degree: "3",
            chordCollectionKey: "minor",
            durationInBars: 1 / 3,
          },
          {
            degree: "6",
            chordCollectionKey: "minor",
            durationInBars: 1 / 3,
          },
        ],
      },
      {
        chords: [
          {
            degree: "2",
            chordCollectionKey: "minor7",
            durationInBars: 0.25,
          },
          {
            degree: "5",
            chordCollectionKey: "dominant7",
            durationInBars: 0.25,
          },
          {
            degree: "1",
            chordCollectionKey: "major7",
            durationInBars: 0.25,
          },
          {
            degree: "6",
            chordCollectionKey: "minor7",
            durationInBars: 0.25,
          },
        ],
      },
    ]);

    expect(progression?.chords.map((chord) => chord.durationInBars)).toEqual([
      1,
      0.5,
      0.5,
      1 / 3,
      1 / 3,
      1 / 3,
      0.25,
      0.25,
      0.25,
      0.25,
    ]);
  });

  it("expands multi-bar built-in events into editable complete bars", () => {
    const bars = createCustomProgressionBars({
      barMeters: [fourFour, fourFour, threeFour, fourFour],
      barPlacements: ["beat", "bar", "beat", "half-beat"],
      progression: chordProgressions.oneOneFiveFive,
    });

    expect(bars).toMatchObject([
      { chords: [chord("1", 1)], meter: fourFour, placement: "beat" },
      { chords: [chord("1", 1)], meter: fourFour, placement: "bar" },
      { chords: [chord("5", 1)], meter: threeFour, placement: "beat" },
      { chords: [chord("5", 1)], meter: fourFour, placement: "half-beat" },
    ]);
  });

  it("accepts uneven grid-aligned bars and rejects incomplete or unsupported bars", () => {
    expect(
      normalizeCustomChordProgression({
        chords: [
          {
            degree: "1",
            chordCollectionKey: "major",
            durationInBars: 0.5,
          },
        ],
      }),
    ).toBeUndefined();
    expect(
      normalizeCustomChordProgression({
        chords: [
          {
            degree: "1",
            chordCollectionKey: "major",
            durationInBars: 0.75,
          },
          {
            degree: "5",
            chordCollectionKey: "major",
            durationInBars: 0.25,
          },
        ],
      }),
    ).toBeDefined();
    expect(
      normalizeCustomChordProgression({
        chords: [
          {
            degree: "1",
            chordCollectionKey: "major",
            durationInBars: 1 / 11,
          },
          {
            degree: "5",
            chordCollectionKey: "major",
            durationInBars: 10 / 11,
          },
        ],
      }),
    ).toBeUndefined();
    expect(
      normalizeCustomChordProgression({
        chords: [
          {
            degree: "9",
            chordCollectionKey: "major",
            durationInBars: 1,
          },
        ],
      }),
    ).toBeUndefined();
    expect(
      normalizeCustomChordProgression({
        chords: [
          {
            degree: "1",
            chordCollectionKey: "ionian",
            durationInBars: 1,
          },
        ],
      }),
    ).toBeUndefined();
  });

  it("enforces the visual composer's bar and chord limits", () => {
    const tonic = {
      degree: "1" as const,
      chordCollectionKey: "major" as const,
      durationInBars: 1,
    };

    expect(
      createCustomProgressionFromBars(
        Array.from({ length: 33 }, () => ({ chords: [tonic] })),
      ),
    ).toBeUndefined();
    expect(
      createCustomProgressionFromBars([
        { chords: Array.from({ length: 9 }, () => tonic) },
      ]),
    ).toBeUndefined();
  });

  it("creates chord changes at grid positions and preserves the complete bar", () => {
    const wholeBar = {
      meter: fourFour,
      placement: "beat" as const,
      chords: [
        {
          degree: "1" as const,
          chordCollectionKey: "major" as const,
          durationInBars: 1,
        },
      ],
    };
    const positionThree = selectCustomProgressionBarPosition(wholeBar, 2);

    expect(positionThree).toEqual({
      bar: {
        meter: fourFour,
        placement: "beat",
        chords: [
          { degree: "1", chordCollectionKey: "major", durationInBars: 0.5 },
          { degree: "1", chordCollectionKey: "major", durationInBars: 0.5 },
        ],
      },
      chordIndex: 1,
      inserted: true,
    });

    const positionFour =
      positionThree && selectCustomProgressionBarPosition(positionThree.bar, 3);
    expect(
      positionFour?.bar.chords.map((chord) => chord.durationInBars),
    ).toEqual([0.5, 0.25, 0.25]);

    const removed =
      positionFour && removeCustomProgressionDraftChord(positionFour.bar, 1);
    expect(removed?.chords.map((chord) => chord.durationInBars)).toEqual([
      0.75, 0.25,
    ]);
  });

  it("keeps the places chosen for a bar, unless its chords need others", () => {
    const getPlacement = (
      chords: ReturnType<typeof chord>[],
      meter: RhythmMeter,
      saved?: string,
    ) =>
      normalizeSavedChordProgressions([
        {
          barMeters: [meter],
          barPlacements: [saved],
          id: "one",
          name: "One",
          progression: { chords },
        },
      ])?.[0]?.barPlacements[0];
    const whole = [chord("1", 1)];
    const halves = [chord("1", 0.5), chord("5", 0.5)];

    expect(getPlacement(whole, fourFour)).toBe("beat");
    expect(getPlacement(whole, fourFour, "bar")).toBe("bar");
    expect(getPlacement(whole, fourFour, "quarter-beat")).toBe("quarter-beat");
    expect(getPlacement(halves, fourFour, "bar")).toBe("beat");
    expect(getPlacement(halves, threeFour)).toBe("half-beat");
    expect(getPlacement(halves, sixEight, "half-beat")).toBe("beat");
    expect(
      getPlacement([chord("1", 11 / 12), chord("5", 1 / 12)], fourFour),
    ).toBe("third-beat");
    expect(
      getPlacement([chord("1", 15 / 16), chord("5", 1 / 16)], fourFour),
    ).toBe("quarter-beat");
  });

  it("normalizes unique saved progression names", () => {
    const progression = {
      chords: [
        {
          degree: "5",
          chordCollectionKey: "dominant7",
          durationInBars: 1,
          analysis: { romanSymbol: "V7/ii" },
        },
      ],
    };

    expect(
      normalizeSavedChordProgressions([
        {
          barMeters: [sixEight],
          barPlacements: ["beat"],
          id: "one",
          name: "My Changes",
          progression,
        },
        { id: "two", name: " my changes ", progression },
      ]),
    ).toEqual([
      {
        barMeters: [sixEight],
        barPlacements: ["beat"],
        id: "one",
        name: "My Changes",
        progression: {
          chords: [
            {
              degree: "5",
              chordCollectionKey: "dominant7",
              durationInBars: 1,
            },
          ],
        },
      },
    ]);
  });

  it("gives bars saved before they had a time signature the one they imply", () => {
    const getMeters = (
      chords: ReturnType<typeof chord>[],
      saved: Record<string, unknown> = {},
    ) =>
      normalizeSavedChordProgressions([
        { ...saved, id: "old", name: "Old", progression: { chords } },
      ])?.[0]?.barMeters;
    const whole = [chord("1", 1)];
    const pushed = [chord("1", 3 / 8), chord("5", 5 / 8)];

    expect(getMeters(whole)).toEqual([fourFour]);
    expect(getMeters(whole, { editingGridPositionCount: 3 })).toEqual([
      threeFour,
    ]);
    expect(getMeters(whole, { editingGridPositionCount: 6 })).toEqual([
      sixEight,
    ]);
    expect(getMeters(pushed, { editingGridPositionCount: 8 })).toEqual([
      fourFour,
    ]);
    // Chords that a grid or time signature cannot place decide for themselves.
    expect(getMeters(pushed, { editingGridPositionCount: 3 })).toEqual([
      fourFour,
    ]);
    expect(
      getMeters([chord("1", 1 / 3), chord("5", 2 / 3)], {
        barMeters: [sevenEight],
      }),
    ).toEqual([threeFour]);
    expect(
      getMeters([chord("4", 1), chord("1", 1), chord("5", 1)], {
        barMeters: [sevenEight, null, { beats: 11, beatUnit: 8 }],
      }),
    ).toEqual([sevenEight, fourFour, fourFour]);
  });

  it("keeps chords on their beats when a bar's time signature changes", () => {
    const bar = {
      chords: [chord("1", 0.5), chord("4", 0.25), chord("5", 0.25)],
      meter: fourFour,
      placement: "beat" as const,
    };
    const change = (meter: RhythmMeter, placement?: ChordPlacement) =>
      setCustomProgressionBarMeter(bar, meter, placement);

    expect(getStarts(change(fiveFour), 5)).toEqual([0, 2, 3]);
    expect(getStarts(change(fourFour, "half-beat"), 8)).toEqual([0, 4, 6]);
    // Another kind of beat keeps the shape of the bar instead.
    expect(getStarts(change(sixEight), 6)).toEqual([0, 3, 5]);
    expect(getStarts(change(sevenEight), 7)).toEqual([0, 4, 5]);
    expect(getStarts(change(threeFour), 3)).toEqual([0, 1, 2]);
    expect(getStarts(change(fourFour, "third-beat"), 12)).toEqual([0, 6, 9]);
    expect(change(twoFour)).toBeUndefined();
    expect(change(fourFour, "bar")).toBeUndefined();
    expect(getStarts(change(twoFour, "half-beat"), 4)).toEqual([0, 2, 3]);
  });

  it("places chords on any part of a quarter note, but not of an eighth", () => {
    const bar = { chords: [chord("1", 1)], meter: fourFour };
    const parts = [
      ["bar", 1],
      ["beat", 4],
      ["half-beat", 8],
      ["third-beat", 12],
      ["quarter-beat", 16],
    ] as const;

    parts.forEach(([placement, positionCount]) => {
      const last = selectCustomProgressionBarPosition(
        { ...bar, placement },
        positionCount - 1,
      );
      expect(last?.inserted).toBe(placement !== "bar");
      expect(
        normalizeCustomChordProgression({ chords: last?.bar.chords }),
      ).toBeDefined();
      expect(
        selectCustomProgressionBarPosition(
          { ...bar, placement },
          positionCount,
        ),
      ).toBeUndefined();
    });
    expect(
      selectCustomProgressionBarPosition(
        { ...bar, meter: sixEight, placement: "quarter-beat" },
        6,
      ),
    ).toBeUndefined();
  });

  it("matches one bar to another without moving its chords", () => {
    const beats = {
      chords: [chord("1", 0.75), chord("5", 0.25)],
      meter: fourFour,
      placement: "beat" as const,
    };

    expect(
      matchCustomProgressionBar(beats, {
        meter: fourFour,
        placement: "third-beat",
      }),
    ).toEqual({ ...beats, placement: "third-beat" });
    expect(
      matchCustomProgressionBar(beats, { meter: threeFour, placement: "bar" }),
    ).toMatchObject({ meter: threeFour, placement: "beat" });
  });

  it("finds the main time signature and lists each one once", () => {
    const barMeters = [twoFour, fourFour, twoFour, fourFour, fourFour];

    expect(getMainBarMeter(barMeters)).toEqual(fourFour);
    expect(getMainBarMeter([threeFour, fourFour])).toEqual(threeFour);
    expect(formatBarMeters(barMeters)).toBe("2/4, 4/4");
  });
});
