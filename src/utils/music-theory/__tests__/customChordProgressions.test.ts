import {
  chordProgression,
  chordProgressions,
  flatChordRootDegrees,
} from "@musodojo/music-theory-data";
import { describe, expect, it } from "vitest";
import {
  createCustomProgressionBars,
  createCustomProgressionFromBars,
  customChordProgressionFlatDegrees,
  getCustomProgressionCompatiblePositionCounts,
  normalizeCustomChordProgression,
  normalizeSavedChordProgressions,
  removeCustomProgressionDraftChord,
  selectCustomProgressionBarPosition,
  setCustomProgressionBarMeter,
} from "@/utils/music-theory/customChordProgressions";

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
    const bars = createCustomProgressionBars(chordProgressions.oneOneFiveFive);

    expect(bars).toEqual([
      {
        chords: [
          { degree: "1", chordCollectionKey: "major", durationInBars: 1 },
        ],
      },
      {
        chords: [
          { degree: "1", chordCollectionKey: "major", durationInBars: 1 },
        ],
      },
      {
        chords: [
          { degree: "5", chordCollectionKey: "major", durationInBars: 1 },
        ],
      },
      {
        chords: [
          { degree: "5", chordCollectionKey: "major", durationInBars: 1 },
        ],
      },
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
            durationInBars: 1 / 9,
          },
          {
            degree: "5",
            chordCollectionKey: "major",
            durationInBars: 8 / 9,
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
            chordCollectionKey: "major9",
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
      chords: [
        {
          degree: "1" as const,
          chordCollectionKey: "major" as const,
          durationInBars: 1,
        },
      ],
    };
    const positionThree = selectCustomProgressionBarPosition(wholeBar, 4, 2);

    expect(positionThree).toEqual({
      bar: {
        chords: [
          { degree: "1", chordCollectionKey: "major", durationInBars: 0.5 },
          { degree: "1", chordCollectionKey: "major", durationInBars: 0.5 },
        ],
      },
      chordIndex: 1,
      inserted: true,
    });

    const positionFour =
      positionThree &&
      selectCustomProgressionBarPosition(positionThree.bar, 4, 3);
    expect(
      positionFour?.bar.chords.map((chord) => chord.durationInBars),
    ).toEqual([0.5, 0.25, 0.25]);

    const removed =
      positionFour && removeCustomProgressionDraftChord(positionFour.bar, 1);
    expect(removed?.chords.map((chord) => chord.durationInBars)).toEqual([
      0.75, 0.25,
    ]);
  });

  it("offers only position counts that preserve every chord boundary", () => {
    const bars = [
      {
        chords: [
          {
            degree: "1" as const,
            chordCollectionKey: "major" as const,
            durationInBars: 0.5,
          },
          {
            degree: "5" as const,
            chordCollectionKey: "major" as const,
            durationInBars: 0.5,
          },
        ],
      },
    ];

    expect(getCustomProgressionCompatiblePositionCounts(bars)).toEqual([
      2, 4, 6, 8,
    ]);
  });

  it("normalizes unique saved progression names and editing grid metadata", () => {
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
          editingGridPositionCount: 6,
          id: "one",
          name: "My Changes",
          progression,
        },
        { id: "two", name: " my changes ", progression },
      ]),
    ).toEqual([
      {
        editingGridPositionCount: 6,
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

  it("derives a compatible editing grid for legacy or invalid metadata", () => {
    const progression = {
      chords: [
        {
          degree: "1",
          chordCollectionKey: "major",
          durationInBars: 0.5,
        },
        {
          degree: "5",
          chordCollectionKey: "major",
          durationInBars: 0.5,
        },
      ],
    };

    expect(
      normalizeSavedChordProgressions([
        { id: "legacy", name: "Legacy", progression },
        {
          editingGridPositionCount: 3,
          id: "invalid-grid",
          name: "Invalid Grid",
          progression,
        },
      ]),
    ).toMatchObject([
      { editingGridPositionCount: 4, id: "legacy" },
      { editingGridPositionCount: 4, id: "invalid-grid" },
    ]);
  });

  it("moves chords to the nearest beats when a bar's time signature changes", () => {
    const chord = (degree: "1" | "4" | "5", durationInBars: number) => ({
      chordCollectionKey: "major" as const,
      degree,
      durationInBars,
    });
    const bar = {
      chords: [chord("1", 0.5), chord("4", 0.25), chord("5", 0.25)],
    };
    const sevenEight = setCustomProgressionBarMeter(
      bar,
      { beats: 7, beatUnit: 8 },
      4,
    )!;

    expect(
      sevenEight.chords.map(({ durationInBars }) =>
        Math.round(durationInBars * 7),
      ),
    ).toEqual([4, 1, 2]);
    expect(sevenEight.chords.map(({ degree }) => degree)).toEqual([
      "1",
      "4",
      "5",
    ]);
    expect(setCustomProgressionBarMeter(sevenEight, undefined, 4)).toEqual(bar);
    expect(
      setCustomProgressionBarMeter(bar, { beats: 3, beatUnit: 4 }, 4)?.chords,
    ).toHaveLength(3);
    expect(
      setCustomProgressionBarMeter(bar, { beats: 2, beatUnit: 4 }, 4),
    ).toBeUndefined();
  });

  it("saves one time signature per bar and drops unusable ones", () => {
    const saved = {
      id: "riff",
      name: "Riff",
      progression: {
        chords: ["4", "1", "5"].map((degree) => ({
          chordCollectionKey: "major",
          degree,
          durationInBars: 1,
        })),
      },
    };
    const barMeters = [
      { beats: 3, beatUnit: 8 },
      { beats: 11, beatUnit: 8 },
    ];

    expect(
      normalizeSavedChordProgressions([{ ...saved, barMeters }])?.[0]
        ?.barMeters,
    ).toEqual([{ beats: 3, beatUnit: 8 }, null, null]);
    expect(
      normalizeSavedChordProgressions([{ ...saved, barMeters: [null] }])?.[0],
    ).not.toHaveProperty("barMeters");
  });
});
