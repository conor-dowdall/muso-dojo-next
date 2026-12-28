import { describe, expect, it } from "vitest";
import { createPartSequencePlaybackPlan } from "@/audio/partSequencePlanning";
import { type RhythmMeter } from "@/data/rhythmPresets";
import {
  type MusicPartConfig,
  type SessionBackingBandConfig,
  type SessionConfig,
} from "@/types/session";
import { createSessionBarPlan } from "@/utils/music-part/sessionBarPlan";
import { getAutomaticRhythmSelection } from "@/utils/rhythm/automaticRhythm";
import {
  barMeterOptions,
  formatBarMeter,
  getBarMeterQuarterNotes,
  getBarMeterRhythm,
  normalizeBarMeter,
} from "@/utils/rhythm/barMeter";
import {
  getRhythmSelectionPattern,
  getRhythmSelectionRecipe,
  type RhythmSelection,
} from "@/utils/rhythm/rhythmConfig";
import { normalizeMusicPartConfig } from "@/utils/session/normalizeMusicPartConfig";
import { getSessionBackingBandConfig } from "@/utils/session/sessionBackingBand";

const drive: RhythmSelection = {
  recipe: {
    beats: 4,
    groove: "bluegrass",
    grouping: "auto",
    timekeeper: { feel: "straight", sound: "hat", subdivision: "2-per-beat" },
  },
  source: "recipe",
};

function createPart(settings: Partial<MusicPartConfig>, index = 0) {
  return normalizeMusicPartConfig(
    { modules: [], noteCollectionKey: "major", rootNote: "D", ...settings },
    index,
  )!;
}

function createSession(
  parts: Partial<MusicPartConfig>[],
  tempoBpm: number,
  backingBand: SessionBackingBandConfig = {
    ...getSessionBackingBandConfig(undefined),
    looper: {
      audioPresetId: "acoustic-bass",
      enabled: true,
      octaveOffset: -1,
    },
  },
): SessionConfig {
  return {
    backingBand,
    id: "session",
    lastModified: "",
    name: "Session",
    parts: parts.map(createPart),
    tempoBpm,
    workspaceViewMode: "session",
  };
}

/** What is heard, in milliseconds, so different tempos can be compared. */
function listen(session: SessionConfig) {
  const beatMs = 60_000 / (session.tempoBpm ?? 80);
  let startMs = 0;

  return createPartSequencePlaybackPlan(session).parts.map((step) => {
    const lengthMs = step.durationBeats * beatMs;
    const heard = {
      startMs,
      lengthMs,
      bass: step.exerciseRequests[0]!.events.map(({ midi, offsetBeats }) => ({
        midi,
        atMs: offsetBeats * beatMs,
      })).filter(({ atMs }) => atMs < lengthMs),
      drums: step.rhythmRequests[0]!.pattern.hits.map((hit) => ({
        ...hit,
        atTicks: (hit.atTicks / 480) * beatMs,
      })),
    };
    startMs += lengthMs;
    return heard;
  });
}

/** The workaround this replaces: doubled tempo and one drum module per chord. */
function drumModulePart(rootNote: string, beats: number) {
  return {
    band: {
      backingNotes: { mode: "session" as const },
      rhythm: { mode: "module" as const, moduleId: "drums" },
    },
    modules: [
      {
        id: "drums",
        rhythm: {
          recipe: {
            beats,
            groove: "kit" as const,
            grouping: "auto" as const,
            timekeeper: {
              feel: "straight" as const,
              sound: "hat" as const,
              subdivision: "1-per-beat" as const,
            },
          },
          source: "recipe" as const,
        },
        type: "rhythm" as const,
      },
    ],
    rootNote,
  };
}

describe("bar time signatures", () => {
  it("accepts only the offered time signatures", () => {
    expect(normalizeBarMeter({ beats: 7, beatUnit: 8 })).toEqual({
      beats: 7,
      beatUnit: 8,
    });
    expect(normalizeBarMeter({ beats: 11, beatUnit: 8 })).toBeUndefined();
    expect(normalizeBarMeter("7/8")).toBeUndefined();
  });

  it.each(barMeterOptions.map((meter) => [formatBarMeter(meter), meter]))(
    "fits drums exactly to %s",
    (_, meter: RhythmMeter) => {
      for (const drums of [
        getAutomaticRhythmSelection("standard"),
        getAutomaticRhythmSelection("swing"),
        drive,
      ]) {
        const { cycleTicks, hits } = getRhythmSelectionPattern(
          getBarMeterRhythm(meter, drums),
        );

        expect(cycleTicks / 480).toBe(getBarMeterQuarterNotes(meter));
        expect(hits.some(({ atTicks }) => atTicks === 0)).toBe(true);
        expect(
          hits.every(
            ({ atTicks }) => Number.isInteger(atTicks) && atTicks < cycleTicks,
          ),
        ).toBe(true);
      }
    },
  );

  it("feels 6/8 as two groups of three", () => {
    const { hits } = getRhythmSelectionPattern(
      getBarMeterRhythm(
        { beats: 6, beatUnit: 8 },
        getAutomaticRhythmSelection("standard"),
      ),
    );
    const eighths = (sampleId: string) =>
      hits
        .filter((hit) => hit.sampleId === sampleId)
        .map(({ atTicks }) => atTicks / 240);

    expect(eighths("kick")).toEqual([0]);
    expect(eighths("snare")).toEqual([3]);
    expect(eighths("closed-hat")).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it("matches an eighth-note riff built with drum modules at double tempo", () => {
    const riff = [
      ["G", 3],
      ["D", 3],
      ["G", 3],
      ["D", 3],
      ["A", 4],
      ["C", 2],
    ] as const;

    expect(
      listen(
        createSession(
          riff.map(([rootNote, beats]) => ({
            barMeter: { beats, beatUnit: 8 },
            rootNote,
          })),
          120,
        ),
      ),
    ).toEqual(
      listen(
        createSession(
          riff.map(([rootNote, beats]) => drumModulePart(rootNote, beats)),
          240,
        ),
      ),
    );
  });

  it("keeps the Session's groove in one short bar without a module", () => {
    const backingBand = {
      ...getSessionBackingBandConfig(undefined),
      rhythm: { mode: "custom" as const, selection: drive },
    };
    const parts = [{}, { barMeter: { beats: 2, beatUnit: 4 as const } }, {}];
    const plan = createPartSequencePlaybackPlan(
      createSession(parts, 97, backingBand),
    );

    expect(plan.parts.map(({ durationBeats }) => durationBeats)).toEqual([
      4, 2, 4,
    ]);
    expect(plan.parts[1]!.rhythmRequests[0]!.pattern).toEqual(
      getRhythmSelectionPattern({
        recipe: { ...getRhythmSelectionRecipe(drive), beats: 2 },
        source: "recipe",
      }),
    );
    expect(plan.parts.map(({ continueRhythm }) => continueRhythm)).toEqual([
      false,
      false,
      false,
    ]);
  });

  it("shares one rhythm between the chords of a 7/8 bar", () => {
    const barMeter = { beats: 7, beatUnit: 8 as const };
    const session = createSession(
      [4, 1, 1, 1].map((beats) => ({ barMeter, durationInBars: beats / 7 })),
      120,
    );
    const { parts } = createPartSequencePlaybackPlan(session);
    const barPlan = createSessionBarPlan(session.parts, session.backingBand);

    expect(barPlan.layout).toBe("authored");
    expect(barPlan.entries).toHaveLength(1);
    expect(barPlan.entries[0]!.meterLabel).toBe("7/8");
    expect(parts.map(({ durationBeats }) => durationBeats)).toEqual([
      2, 0.5, 0.5, 0.5,
    ]);
    expect(parts.map(({ continueRhythm }) => continueRhythm)).toEqual([
      true,
      true,
      true,
      true,
    ]);
    expect(
      new Set(parts.map(({ rhythmRequests }) => rhythmRequests[0])).size,
    ).toBe(1);
  });

  it("numbers bars correctly after bars split into sevenths", () => {
    const barMeter = { beats: 7, beatUnit: 8 as const };
    const parts = Array.from({ length: 16 }, () =>
      Array.from({ length: 7 }, () => ({ barMeter, durationInBars: 1 / 7 })),
    ).flat();
    const barPlan = createSessionBarPlan(createSession(parts, 120).parts);

    expect(barPlan.layout).toBe("authored");
    expect(barPlan.entries.map(({ segments }) => segments.length)).toEqual(
      Array.from({ length: 16 }, () => 7),
    );
  });
});
