import { describe, expect, it } from "vitest";
import { createPartSequencePlaybackPlan } from "@/audio/partSequencePlanning";
import { createRhythmPattern, type RhythmMeter } from "@/data/rhythmPresets";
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
  getBarMeterTempoBeats,
  getBarMeterCountIn,
  getBarMeterRhythm,
  normalizeBarMeter,
} from "@/utils/rhythm/barMeter";
import {
  DEFAULT_RHYTHM_RECIPE,
  type RhythmRecipe,
} from "@/utils/rhythm/rhythmConfig";
import { normalizeMusicPartConfig } from "@/utils/session/normalizeMusicPartConfig";
import { getSessionBackingBandConfig } from "@/utils/session/sessionBackingBand";

const fourFour: RhythmMeter = { beats: 4, beatUnit: 4 };
const sixEight: RhythmMeter = { beats: 6, beatUnit: 8 };
const drive: RhythmRecipe = { ...DEFAULT_RHYTHM_RECIPE, groove: "bluegrass" };

function createPart(settings: Partial<MusicPartConfig>, index = 0) {
  return normalizeMusicPartConfig(
    { modules: [], noteCollectionKey: "major", rootNote: "D", ...settings },
    index,
  )!;
}

function createSession(
  parts: Partial<MusicPartConfig>[],
  settings: Partial<SessionBackingBandConfig> = {},
  tempoBpm = 120,
): SessionConfig {
  return {
    backingBand: { ...getSessionBackingBandConfig(undefined), ...settings },
    id: "session",
    lastModified: "",
    name: "Session",
    parts: parts.map(createPart),
    tempoBpm,
    workspaceViewMode: "session",
  };
}

/** What is heard, in seconds, so different tempos can be compared. */
function listen(session: SessionConfig) {
  const beatSeconds = 60 / session.tempoBpm!;

  return createPartSequencePlaybackPlan(session).parts.map((step) => {
    const at = (beats: number) => Math.round(beats * beatSeconds * 1000) / 1000;
    const hits = step.rhythmRequests[0]?.pattern.hits ?? [];
    const getHits = (sampleId: string) =>
      hits
        .filter((hit) => hit.sampleId === sampleId)
        .map(({ atTicks }) => at(atTicks / 480));

    return {
      bass: step.exerciseRequests[0]!.events.filter(
        ({ offsetBeats }) => offsetBeats < step.durationBeats - 0.001,
      ).map(({ offsetBeats }) => at(offsetBeats)),
      hat: getHits("closed-hat"),
      kick: getHits("kick"),
      length: at(step.durationBeats),
      snare: getHits("snare"),
    };
  });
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

  it("recognizes the lengths of converted songs without offering them", () => {
    for (const beats of [1, 8]) {
      expect(normalizeBarMeter({ beats, beatUnit: 4 })).toBeDefined();
      expect(barMeterOptions.some((meter) => meter.beats === beats)).toBe(
        false,
      );
    }
  });

  it.each(barMeterOptions.map((meter) => [formatBarMeter(meter), meter]))(
    "fits drums exactly to %s",
    (_, meter: RhythmMeter) => {
      for (const sessionMeter of [fourFour, sixEight, meter]) {
        for (const drums of [
          DEFAULT_RHYTHM_RECIPE,
          getAutomaticRhythmSelection("swing").recipe,
          drive,
        ]) {
          const { cycleTicks, hits } = createRhythmPattern(
            getBarMeterRhythm(meter, sessionMeter, drums),
          );

          expect(cycleTicks / 480).toBeCloseTo(
            getBarMeterTempoBeats(meter, sessionMeter),
            5,
          );
          expect(hits.some(({ atTicks }) => atTicks === 0)).toBe(true);
          expect(
            hits.every(
              ({ atTicks }) =>
                Number.isInteger(atTicks) && atTicks < cycleTicks,
            ),
          ).toBe(true);
        }
      }
    },
  );

  it("feels a 6/8 Session in two, with the tempo on the dotted quarter", () => {
    expect(listen(createSession([{}], { meter: sixEight }))).toEqual([
      {
        bass: [0, 0.5],
        hat: [0, 0.167, 0.333, 0.5, 0.667, 0.833],
        kick: [0],
        length: 1,
        snare: [0.5],
      },
    ]);
  });

  it("keeps the speed of eighth notes in a bar that differs", () => {
    const [plain, compound] = listen(
      createSession([{}, { barMeter: sixEight }]),
    );
    expect(plain!.hat.slice(0, 3)).toEqual([0, 0.25, 0.5]);
    expect(compound).toEqual({
      bass: [0, 0.75],
      hat: [0, 0.25, 0.5, 0.75, 1, 1.25],
      kick: [0],
      length: 1.5,
      snare: [0.75],
    });

    const [waltzTime, common] = listen(
      createSession([{}, { barMeter: fourFour }], { meter: sixEight }),
    );
    expect(waltzTime!.hat.slice(0, 3)).toEqual([0, 0.167, 0.333]);
    expect(common!.hat.slice(0, 3)).toEqual([0, 0.167, 0.333]);
    expect(common!.length).toBe(1.333);
  });

  it("lets the Band play a waltz", () => {
    expect(
      listen(createSession([{}], { meter: { beats: 3, beatUnit: 4 } })),
    ).toMatchObject([
      { bass: [0, 0.5, 1], kick: [0], length: 1.5, snare: [0.5, 1] },
    ]);
  });

  it("splits a waltz bar evenly between two chords", () => {
    const session = createSession(
      [{ durationInBars: 0.5 }, { durationInBars: 0.5 }],
      { meter: { beats: 3, beatUnit: 4 } },
    );
    const { parts } = createPartSequencePlaybackPlan(session);

    expect(parts.map(({ durationBeats }) => durationBeats)).toEqual([1.5, 1.5]);
    expect(parts[1]!.rhythmRequests[0]).toBe(parts[0]!.rhythmRequests[0]);
    expect(parts[1]!.continueRhythm).toBe(true);
  });

  it("keeps the Session's groove in one short bar without a module", () => {
    const parts = [{}, { barMeter: { beats: 2, beatUnit: 4 as const } }, {}];
    const heard = listen(
      createSession(parts, {
        rhythm: {
          mode: "custom",
          selection: { recipe: drive, source: "recipe" },
        },
      }),
    );

    expect(heard.map(({ length }) => length)).toEqual([2, 1, 2]);
    expect(heard[1]).toMatchObject({ kick: [0, 0.5], snare: [0.25, 0.75] });
  });

  it("plays drums as chosen where the beat is the kind they were chosen for", () => {
    const getPattern = (recipe: RhythmRecipe, meter: RhythmMeter) =>
      getBarMeterRhythm(meter, meter, recipe).timekeeper.subdivision;
    const sixteenths = {
      ...DEFAULT_RHYTHM_RECIPE,
      beatEighths: 3 as const,
      timekeeper: {
        ...DEFAULT_RHYTHM_RECIPE.timekeeper,
        subdivision: "6-per-beat" as const,
      },
    };

    expect(getPattern(sixteenths, sixEight)).toBe("6-per-beat");
    expect(getPattern(sixteenths, fourFour)).toBe("2-per-beat");
    expect(getPattern(DEFAULT_RHYTHM_RECIPE, sixEight)).toBe("3-per-beat");
  });

  it("keeps a chosen variation for bars it suits", () => {
    const drums = { ...DEFAULT_RHYTHM_RECIPE, grouping: "3+1" as const };
    const getGrouping = (meter: RhythmMeter) =>
      getBarMeterRhythm(meter, meter, drums).grouping;

    expect(getGrouping(fourFour)).toBe("3+1");
    expect(getGrouping({ beats: 3, beatUnit: 4 })).toBe("auto");
    expect(drums.grouping).toBe("3+1");
  });

  it.each([
    [fourFour, 4, 4],
    [{ beats: 3, beatUnit: 4 }, 3, 3],
    [sixEight, 2, 2],
    [{ beats: 7, beatUnit: 8 }, 3.5, 7],
  ] as const)("counts whole bars in for %o", (meter, durationBeats, pulses) => {
    expect(getBarMeterCountIn(meter, 0)).toEqual({
      durationBeats: 0,
      pulses: 0,
    });
    expect(getBarMeterCountIn(meter, 2)).toEqual({
      durationBeats: durationBeats * 2,
      pulses: pulses * 2,
    });
  });

  it("shares one rhythm between the chords of a 7/8 bar", () => {
    const barMeter = { beats: 7, beatUnit: 8 as const };
    const session = createSession(
      [4, 1, 1, 1].map((beats) => ({ barMeter, durationInBars: beats / 7 })),
    );
    const { parts } = createPartSequencePlaybackPlan(session);
    const barPlan = createSessionBarPlan(session.parts, session.backingBand);

    expect(barPlan.layout).toBe("authored");
    expect(barPlan.entries).toHaveLength(1);
    expect(barPlan.entries[0]!.timeSignature).toBe("7/8");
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
    const barPlan = createSessionBarPlan(createSession(parts).parts);

    expect(barPlan.layout).toBe("authored");
    expect(barPlan.entries.map(({ segments }) => segments.length)).toEqual(
      Array.from({ length: 16 }, () => 7),
    );
  });
});
