import { createDefaultSessionBackingBandConfig } from "@/utils/session/sessionBackingBand";
import { createSessionBarPlan } from "@/utils/music-part/sessionBarPlan";
import { describe, expect, it } from "vitest";
import {
  normalizeRootNoteString,
  resolvePracticalRootNote,
  rootNotes,
  chordProgressions,
  type ChordProgressionKey,
} from "@musodojo/music-theory-data";
import { createChordProgressionParts } from "@/utils/music-part/createChordProgressionParts";
import { DEFAULT_RHYTHM_SELECTION } from "@/utils/rhythm/rhythmConfig";
import { resolvePartBackingBand } from "@/utils/music-part/resolvePartBackingBand";

describe("createChordProgressionParts", () => {
  it("uses practical Part roots while retaining theoretical progression spelling", () => {
    const jazzBluesParts = createChordProgressionParts({
      chordListMode: "full-song-order",
      rootNote: "C♯",
      progressionKey: "jazzBlues",
      moduleRequests: [],
    });
    const sharpFour = jazzBluesParts.find(
      (part) => part.authoredProgression?.romanSymbol === "♯iv°7",
    );
    const flatOne = createChordProgressionParts({
      chordListMode: "full-song-order",
      rootNote: "B♭",
      progression: {
        chords: [
          {
            degree: "♭1",
            chordCollectionKey: "major",
            durationInBars: 1,
          },
        ],
      },
      progressionName: "Flat Tonic",
      moduleRequests: [],
    })[0];

    expect(sharpFour).toMatchObject({
      rootNote: "G",
      authoredProgression: {
        rootNote: "F𝄪",
        romanSymbol: "♯iv°7",
      },
    });
    expect(flatOne).toMatchObject({
      rootNote: "A",
      authoredProgression: {
        rootNote: "B𝄫",
        romanSymbol: "♭I",
      },
    });
  });

  it("creates pitch-safe Parts for every built-in progression and tonal center", () => {
    const progressionKeys = Object.keys(
      chordProgressions,
    ) as ChordProgressionKey[];

    for (const rootNote of rootNotes) {
      for (const progressionKey of progressionKeys) {
        const parts = createChordProgressionParts({
          chordListMode: "full-song-order",
          rootNote,
          progressionKey,
          moduleRequests: [],
        });

        for (const part of parts) {
          const practicalRoot = normalizeRootNoteString(part.rootNote);
          const authored = part.authoredProgression;

          expect(practicalRoot).toBeDefined();
          expect(authored).toBeDefined();
          if (practicalRoot && authored) {
            expect(practicalRoot).toBe(
              resolvePracticalRootNote(authored.rootNote),
            );
          }
        }
      }
    }
  });

  it("creates fractional Parts with independent custom provenance", () => {
    const progression = {
      chords: [
        {
          degree: "1" as const,
          chordCollectionKey: "major" as const,
          durationInBars: 0.5,
        },
        {
          degree: "5" as const,
          chordCollectionKey: "dominant7" as const,
          durationInBars: 0.5,
        },
      ],
    } as const;
    const parts = createChordProgressionParts({
      chordListMode: "full-song-order",
      rootNote: "D",
      progression,
      progressionName: "Custom Turnaround",
      moduleRequests: [],
    });

    expect(parts).toHaveLength(2);
    expect(parts.map((part) => part.durationInBars)).toEqual([0.5, 0.5]);
    expect(parts.map((part) => part.rootNote)).toEqual(["D", "A"]);
    expect(parts[0]?.authoredProgression).toMatchObject({
      source: { kind: "custom", name: "Custom Turnaround" },
      romanSymbol: "I",
      tonalCenter: "D",
    });
    expect(parts[1]?.authoredProgression).toMatchObject({
      source: { kind: "custom", name: "Custom Turnaround" },
      romanSymbol: "V7",
    });
    expect(parts[0]?.authoredProgression?.progressionInstanceId).toBe(
      parts[1]?.authoredProgression?.progressionInstanceId,
    );
  });

  it("supports custom progressions as a unique-chord practice palette", () => {
    const progression = {
      chords: [
        {
          degree: "1" as const,
          chordCollectionKey: "major" as const,
          durationInBars: 0.5,
        },
        {
          degree: "5" as const,
          chordCollectionKey: "dominant7" as const,
          durationInBars: 0.5,
        },
        {
          degree: "1" as const,
          chordCollectionKey: "major" as const,
          durationInBars: 1,
        },
      ],
    } as const;
    const parts = createChordProgressionParts({
      chordListMode: "each-chord-once",
      rootNote: "E♭",
      progression,
      progressionName: "Custom Changes",
      moduleRequests: [],
    });

    expect(parts.map((part) => part.rootNote)).toEqual(["E♭", "B♭"]);
    expect(parts.every((part) => part.durationInBars === undefined)).toBe(true);
    expect(parts.every((part) => part.authoredProgression === undefined)).toBe(
      true,
    );
  });

  it("copies the requested module set to every progression part", () => {
    const parts = createChordProgressionParts({
      rootNote: "C",
      progressionKey: "oneOneFiveFive",
      moduleRequests: [
        {
          type: "instrument",
          settings: {
            instrumentType: "fretboard",
          },
        },
        {
          type: "instrument",
          settings: {
            instrumentType: "keyboard",
          },
        },
        {
          type: "drone",
        },
      ],
    });

    expect(parts.length).toBeGreaterThan(0);

    parts.forEach((part) => {
      expect(part.modules).toHaveLength(3);
      expect(part.modules.map((module) => module.type)).toEqual([
        "instrument",
        "instrument",
        "drone",
      ]);
      expect(part.modules[0]).toMatchObject({
        instrument: {
          type: "fretboard",
        },
      });
      expect(part.modules[1]).toMatchObject({
        instrument: {
          type: "keyboard",
        },
      });
    });
  });

  it("creates independent selected Rhythm sources in every progression Part", () => {
    const parts = createChordProgressionParts({
      rootNote: "C",
      progressionKey: "oneOneFiveFive",
      moduleRequests: [{ type: "rhythm" }],
    });
    const rhythmModules = parts.map((part) => part.modules[0]);
    const rhythmModuleIds = rhythmModules.map((module) => module?.id);

    expect(new Set(rhythmModuleIds).size).toBe(parts.length);
    parts.forEach((part, index) => {
      expect(part.band?.rhythm).toEqual({
        mode: "module",
        moduleId: rhythmModuleIds[index],
      });
    });
    expect(rhythmModules[0]).not.toBe(rhythmModules[1]);
  });

  it("expands full progressions into a duration-aware timeline", () => {
    const parts = createChordProgressionParts({
      chordListMode: "full-song-order",
      rootNote: "C",
      progressionKey: "oneFourOneFiveSplitReturn",
      moduleRequests: [{ type: "rhythm" }],
    });

    expect(parts).toHaveLength(9);
    expect(parts.map((part) => part.rootNote)).toEqual([
      "C",
      "F",
      "C",
      "G",
      "C",
      "F",
      "C",
      "G",
      "C",
    ]);
    expect(parts[6]).toMatchObject({
      automaticRhythm: { style: "standard" },
      durationInBars: 0.5,
      rootNote: "C",
    });
    expect(parts[7]).toMatchObject({
      durationInBars: 0.5,
      rootNote: "G",
    });
    // Drums are the same in every bar, however its chords share it.
    parts.forEach((part) => {
      expect(part.modules[0]).toMatchObject({
        rhythm: DEFAULT_RHYTHM_SELECTION,
      });
    });
    expect(parts[8]).not.toHaveProperty("durationInBars");

    const progressionInstanceIds = parts.map(
      (part) => part.authoredProgression?.progressionInstanceId,
    );
    expect(new Set(progressionInstanceIds).size).toBe(1);
    expect(parts[0]?.authoredProgression).toMatchObject({
      kind: "chord-progression",
      noteCollectionKey: "major",
      source: {
        kind: "built-in",
        progressionKey: "oneFourOneFiveSplitReturn",
      },
      romanSymbol: "I",
      rootNote: "C",
      tonalCenter: "C",
    });
    expect(parts[7]?.authoredProgression).toMatchObject({
      romanSymbol: "V",
      rootNote: "G",
    });
  });

  it("keeps unique-chord mode as a one-part-per-chord practice palette", () => {
    const parts = createChordProgressionParts({
      chordListMode: "each-chord-once",
      rootNote: "C",
      progressionKey: "oneFourOneFiveSplitReturn",
      moduleRequests: [],
    });

    expect(parts.map((part) => part.rootNote)).toEqual(["C", "F", "G"]);
    expect(parts.every((part) => part.modules.length === 0)).toBe(true);
    expect(parts.every((part) => part.authoredProgression === undefined)).toBe(
      true,
    );
  });

  it("builds Rhythm Changes sections as separate progression options", () => {
    const aSectionParts = createChordProgressionParts({
      chordListMode: "full-song-order",
      rootNote: "C",
      progressionKey: "rhythmChangesA",
      moduleRequests: [],
    });
    const bridgeParts = createChordProgressionParts({
      chordListMode: "full-song-order",
      rootNote: "C",
      progressionKey: "rhythmChangesBridge",
      moduleRequests: [],
    });

    expect(aSectionParts).toHaveLength(15);
    expect(aSectionParts.slice(0, 4).map((part) => part.rootNote)).toEqual([
      "C",
      "A",
      "D",
      "G",
    ]);
    expect(
      aSectionParts.slice(0, -1).every((part) => part.durationInBars === 0.5),
    ).toBe(true);
    expect(aSectionParts.at(-1)?.durationInBars).toBeUndefined();
    expect(
      aSectionParts.every((part) => part.automaticRhythm?.style === "swing"),
    ).toBe(true);

    expect(bridgeParts).toHaveLength(8);
    expect(bridgeParts.map((part) => part.rootNote)).toEqual([
      "E",
      "E",
      "A",
      "A",
      "D",
      "D",
      "G",
      "G",
    ]);
    expect(bridgeParts.every((part) => part.durationInBars === undefined)).toBe(
      true,
    );
  });

  it("authors Swing for Jazz and Blues and Standard rhythm elsewhere", () => {
    const jazz = createChordProgressionParts({
      rootNote: "C",
      progressionKey: "majorTwoFiveOne",
      moduleRequests: [],
    });
    const blues = createChordProgressionParts({
      rootNote: "C",
      progressionKey: "twelveBarBlues",
      moduleRequests: [],
    });
    const common = createChordProgressionParts({
      rootNote: "C",
      progressionKey: "oneOneFiveFive",
      moduleRequests: [],
    });

    expect(jazz.every((part) => part.automaticRhythm?.style === "swing")).toBe(
      true,
    );
    expect(blues.every((part) => part.automaticRhythm?.style === "swing")).toBe(
      true,
    );
    expect(
      common.every((part) => part.automaticRhythm?.style === "standard"),
    ).toBe(true);
  });

  it("stores the share of the bar each chord fills", () => {
    const progression = {
      chords: [
        {
          chordCollectionKey: "major",
          degree: "1",
          durationInBars: 1 / 3,
        },
        {
          chordCollectionKey: "major",
          degree: "5",
          durationInBars: 2 / 3,
        },
      ],
    } as const;
    const parts = createChordProgressionParts({
      chordListMode: "full-song-order",
      rootNote: "C",
      progression,
      progressionName: "Third Bar Regression",
      moduleRequests: [
        {
          type: "instrument",
          settings: {
            instrumentType: "fretboard",
          },
        },
      ],
    });

    expect(parts).toHaveLength(2);
    expect(parts[0]).toMatchObject({
      rootNote: "C",
    });
    expect(parts[0]?.durationInBars).toBeCloseTo(1 / 3);
    expect(parts[1]).toMatchObject({
      rootNote: "G",
    });
    expect(parts[1]?.durationInBars).toBeCloseTo(2 / 3);
  });

  it("gives each Part its bar's time signature, whichever drums are chosen", () => {
    const createParts = (
      moduleRequests: Parameters<
        typeof createChordProgressionParts
      >[0]["moduleRequests"],
    ) =>
      createChordProgressionParts({
        barMeters: [
          { beats: 3, beatUnit: 8 },
          { beats: 4, beatUnit: 4 },
          { beats: 7, beatUnit: 8 },
        ],
        chordListMode: "full-song-order",
        moduleRequests,
        progression: {
          chords: [
            { chordCollectionKey: "major", degree: "4", durationInBars: 1 },
            { chordCollectionKey: "major", degree: "1", durationInBars: 1 },
            { chordCollectionKey: "major", degree: "5", durationInBars: 4 / 7 },
            { chordCollectionKey: "major", degree: "1", durationInBars: 3 / 7 },
          ],
        },
        progressionName: "Riff",
        rootNote: "D",
      });

    for (const parts of [createParts([]), createParts([{ type: "rhythm" }])]) {
      expect(
        parts.map((part) => resolvePartBackingBand(part).durationBeats),
      ).toEqual([1.5, 4, 2, 1.5]);
    }
  });

  it("leaves bars in the Session's time signature to follow it", () => {
    const parts = createChordProgressionParts({
      barMeters: [
        { beats: 3, beatUnit: 4 },
        { beats: 4, beatUnit: 4 },
      ],
      chordListMode: "full-song-order",
      moduleRequests: [],
      progression: {
        chords: [
          { chordCollectionKey: "major", degree: "1", durationInBars: 1 },
          { chordCollectionKey: "major", degree: "4", durationInBars: 1 },
        ],
      },
      progressionName: "Waltz",
      rootNote: "C",
      sessionMeter: { beats: 3, beatUnit: 4 },
    });

    expect(parts.map(({ barMeter }) => barMeter)).toEqual([
      undefined,
      { beats: 4, beatUnit: 4 },
    ]);
  });

  it("gives a chord on any part of a beat its exact share of the bar", () => {
    const backingBand = createDefaultSessionBackingBandConfig();

    for (const beats of [2, 3, 4, 5, 6, 7]) {
      for (const placesPerBeat of [1, 2, 3, 4]) {
        const share = 1 / (beats * placesPerBeat);
        const parts = createChordProgressionParts({
          barMeters: [{ beats, beatUnit: 4 }],
          chordListMode: "full-song-order",
          moduleRequests: [],
          progression: {
            chords: [
              {
                chordCollectionKey: "major",
                degree: "1",
                durationInBars: 1 - share,
              },
              {
                chordCollectionKey: "major",
                degree: "5",
                durationInBars: share,
              },
            ],
          },
          progressionName: "Push",
          rootNote: "C",
        });
        const [bar, ...otherBars] = createSessionBarPlan(
          parts,
          backingBand,
        ).entries;
        const lengths = bar?.segments.map(
          ({ resolvedBand }) => resolvedBand.durationBeats,
        );

        expect(otherBars).toEqual([]);
        expect(lengths?.[1]).toBeCloseTo(1 / placesPerBeat, 5);
        expect(lengths?.[0]).toBeCloseTo(beats - 1 / placesPerBeat, 5);
        // The drums carry on underneath instead of starting again.
        expect(bar?.barRhythm?.beats).toBe(beats);
      }
    }
  });
});
