import { describe, expect, it } from "vitest";
import {
  DEFAULT_RHYTHM_RECIPE,
  DEFAULT_RHYTHM_SELECTION,
  normalizeRhythmLength,
  normalizeRhythmRecipe,
  normalizeRhythmSelection,
} from "@/utils/rhythm/rhythmConfig";
import { adaptRhythmToBeat, getBeatLength } from "@/utils/rhythm/barMeter";
import {
  createRhythmPattern,
  fitRhythmToBeats,
  getRhythmGroupingChoiceLabel,
  getRhythmGroupingOptions,
  formatRhythmTheoryTitle,
  getBuiltRhythmReadout,
  getRhythmTheoryReadout,
  RHYTHM_MAX_EIGHTH_BEATS,
  RHYTHM_PPQ,
} from "@/data/rhythmPresets";

/** Plays drums over a number of beats. */
function play({
  beats,
  ...recipe
}: { beats: number } & Record<string, unknown>) {
  return createRhythmPattern(
    fitRhythmToBeats(normalizeRhythmRecipe(recipe), beats),
  );
}

describe("rhythmConfig", () => {
  it("normalizes recipe rhythm selections without mixer data", () => {
    expect(
      normalizeRhythmSelection({
        recipe: {
          groove: "kit",
          grouping: "3+4",
          timekeeper: {
            feel: "swing",
            sound: "ride",
            subdivision: "2-per-beat",
            volume: 0.8,
          },
          volume: 0.2,
        },
        source: "recipe",
      }),
    ).toStrictEqual({
      recipe: {
        groove: "kit",
        grouping: "3+4",
        timekeeper: {
          feel: "swing",
          sound: "ride",
          subdivision: "2-per-beat",
        },
      },
      source: "recipe",
    });
  });

  it("normalizes individual recipe fields back to sensible defaults", () => {
    expect(
      normalizeRhythmRecipe({
        timekeeper: {
          feel: "crooked",
          sound: "triangle",
          subdivision: "whole",
        },
      }),
    ).toStrictEqual(DEFAULT_RHYTHM_RECIPE);
  });

  it("normalizes legacy subdivisions before applying Rhythm policy", () => {
    expect(
      normalizeRhythmRecipe({
        groove: "kit",
        grouping: "auto",
        timekeeper: {
          feel: "straight",
          sound: "hat",
          subdivision: "sixteenth",
        },
      }).timekeeper.subdivision,
    ).toBe("4-per-beat");
  });

  it("normalizes timekeeper modifiers to canonical subdivisions", () => {
    expect(
      normalizeRhythmRecipe({
        timekeeper: {
          feel: "triplet",
          sound: "hat",
          subdivision: "1-per-beat",
        },
      }),
    ).toStrictEqual({
      groove: "kit",
      grouping: "auto",
      timekeeper: {
        feel: "straight",
        sound: "hat",
        subdivision: "3-per-beat",
      },
    });
    expect(
      normalizeRhythmRecipe({
        timekeeper: {
          feel: "triplet",
          sound: "hat",
          subdivision: "4-per-beat",
        },
      }),
    ).toStrictEqual({
      groove: "kit",
      grouping: "auto",
      timekeeper: {
        feel: "straight",
        sound: "hat",
        subdivision: "6-per-beat",
      },
    });
    expect(
      normalizeRhythmRecipe({
        timekeeper: {
          feel: "shuffle",
          sound: "ride",
          subdivision: "4-per-beat",
        },
      }),
    ).toStrictEqual({
      groove: "kit",
      grouping: "auto",
      timekeeper: {
        feel: "shuffle",
        sound: "ride",
        subdivision: "2-per-beat",
      },
    });
  });

  it("normalizes moved offbeat timekeepers to straight drive timekeepers", () => {
    expect(
      normalizeRhythmRecipe({
        groove: "bluegrass",
        grouping: "auto",
        timekeeper: {
          feel: "shuffle",
          sound: "ride",
          subdivision: "2-per-beat",
        },
      }),
    ).toStrictEqual({
      groove: "bluegrass",
      grouping: "auto",
      timekeeper: {
        feel: "straight",
        sound: "ride",
        subdivision: "2-per-beat",
      },
    });
  });

  it("falls back to the default rhythm for unknown selections", () => {
    expect(
      normalizeRhythmSelection({
        source: "unknown",
      }),
    ).toStrictEqual(DEFAULT_RHYTHM_SELECTION);
    expect(normalizeRhythmSelection(undefined)).toStrictEqual(
      DEFAULT_RHYTHM_SELECTION,
    );
  });

  it("generates concrete hits from a rhythm recipe", () => {
    const pattern = play({
      beats: 4,
      groove: "kit",
      grouping: "auto",
      timekeeper: {
        feel: "swing",
        sound: "ride",
        subdivision: "2-per-beat",
      },
    });
    expect(pattern).toMatchObject({
      cycleTicks: RHYTHM_PPQ * 4,
      ppq: RHYTHM_PPQ,
    });
    expect(pattern.swing).toBeUndefined();
    expect(pattern.hits).toEqual(
      expect.arrayContaining([
        { atTicks: 0, sampleId: "kick", velocity: 0.2 },
        { atTicks: 0, sampleId: "ride", velocity: 0.234 },
        { atTicks: RHYTHM_PPQ, sampleId: "kick", velocity: 0.2 },
        {
          atTicks: RHYTHM_PPQ + Math.round((RHYTHM_PPQ * 2) / 3),
          sampleId: "ride",
          velocity: 0.108,
        },
        { atTicks: RHYTHM_PPQ, sampleId: "snare", velocity: 0.24 },
        { atTicks: RHYTHM_PPQ * 2, sampleId: "kick", velocity: 0.2 },
        { atTicks: RHYTHM_PPQ * 3, sampleId: "kick", velocity: 0.2 },
        { atTicks: RHYTHM_PPQ * 3, sampleId: "snare", velocity: 0.28 },
      ]),
    );
    expect(pattern.hits).not.toEqual(
      expect.arrayContaining([
        {
          atTicks: Math.round((RHYTHM_PPQ * 2) / 3),
          sampleId: "ride",
          velocity: 0.108,
        },
      ]),
    );
  });

  it("feathers swing kit kicks evenly while snares mark the variation", () => {
    const pattern = play({
      beats: 5,
      groove: "kit",
      grouping: "2+3",
      timekeeper: {
        feel: "swing",
        sound: "ride",
        subdivision: "2-per-beat",
      },
    });

    expect(pattern.hits).toEqual(
      expect.arrayContaining([
        { atTicks: 0, sampleId: "kick", velocity: 0.2 },
        { atTicks: RHYTHM_PPQ, sampleId: "kick", velocity: 0.2 },
        { atTicks: RHYTHM_PPQ, sampleId: "snare", velocity: 0.24 },
        { atTicks: RHYTHM_PPQ * 2, sampleId: "kick", velocity: 0.2 },
        { atTicks: RHYTHM_PPQ * 3, sampleId: "kick", velocity: 0.2 },
        { atTicks: RHYTHM_PPQ * 4, sampleId: "kick", velocity: 0.2 },
        { atTicks: RHYTHM_PPQ * 4, sampleId: "snare", velocity: 0.28 },
      ]),
    );
  });

  it("retains grouping accents in the swing Pulse foundation", () => {
    const pattern = play({
      beats: 4,
      groove: "pulse",
      grouping: "auto",
      timekeeper: {
        feel: "swing",
        sound: "ride",
        subdivision: "2-per-beat",
      },
    });

    expect(pattern.hits).toEqual(
      expect.arrayContaining([
        { atTicks: 0, sampleId: "kick", velocity: 0.26 },
        { atTicks: RHYTHM_PPQ, sampleId: "kick", velocity: 0.2 },
        { atTicks: RHYTHM_PPQ * 2, sampleId: "kick", velocity: 0.24 },
        { atTicks: RHYTHM_PPQ * 3, sampleId: "kick", velocity: 0.2 },
      ]),
    );
    expect(pattern.hits.some((hit) => hit.sampleId === "snare")).toBe(false);
  });

  it("keeps shuffle as a denser swung offbeat pattern", () => {
    const pattern = play({
      beats: 4,
      groove: "kit",
      grouping: "auto",
      timekeeper: {
        feel: "shuffle",
        sound: "ride",
        subdivision: "2-per-beat",
      },
    });
    expect(pattern.hits).toEqual(
      expect.arrayContaining([
        {
          atTicks: Math.round((RHYTHM_PPQ * 2) / 3),
          sampleId: "ride",
          velocity: 0.108,
        },
        {
          atTicks: RHYTHM_PPQ + Math.round((RHYTHM_PPQ * 2) / 3),
          sampleId: "ride",
          velocity: 0.108,
        },
      ]),
    );
  });

  it("leaves the timekeeper lane silent when it is off", () => {
    const pattern = play({
      beats: 4,
      groove: "kit",
      grouping: "auto",
      timekeeper: {
        feel: "off",
        sound: "hat",
        subdivision: "2-per-beat",
      },
    });

    expect(pattern.hits.some((hit) => hit.sampleId === "closed-hat")).toBe(
      false,
    );
    expect(pattern.hits.some((hit) => hit.sampleId === "kick")).toBe(true);
    expect(pattern.hits.some((hit) => hit.sampleId === "snare")).toBe(true);
  });

  it("can generate a bass-drum-only practice beat", () => {
    const pattern = play({
      beats: 4,
      groove: "pulse",
      grouping: "auto",
      timekeeper: {
        feel: "off",
        sound: "hat",
        subdivision: "2-per-beat",
      },
    });

    expect(pattern.hits).toEqual([
      { atTicks: 0, sampleId: "kick", velocity: 0.9 },
      { atTicks: RHYTHM_PPQ, sampleId: "kick", velocity: 0.58 },
      { atTicks: RHYTHM_PPQ * 2, sampleId: "kick", velocity: 0.68 },
      { atTicks: RHYTHM_PPQ * 3, sampleId: "kick", velocity: 0.58 },
    ]);
  });

  it("can generate a flat bass-drum pulse", () => {
    const pattern = play({
      beats: 1,
      groove: "pulse",
      grouping: "auto",
      timekeeper: {
        feel: "off",
        sound: "hat",
        subdivision: "2-per-beat",
      },
    });
    expect(pattern.hits).toEqual([
      { atTicks: 0, sampleId: "kick", velocity: 0.68 },
    ]);
  });

  it("generates a bluegrass-style offbeat snare drive", () => {
    const pattern = play({
      beats: 4,
      groove: "bluegrass",
      grouping: "auto",
      timekeeper: {
        feel: "off",
        sound: "hat",
        subdivision: "2-per-beat",
      },
    });

    expect(pattern.hits).toEqual([
      { atTicks: 0, sampleId: "kick", velocity: 0.88 },
      { atTicks: RHYTHM_PPQ / 2, sampleId: "snare", velocity: 0.52 },
      { atTicks: RHYTHM_PPQ, sampleId: "kick", velocity: 0.58 },
      {
        atTicks: RHYTHM_PPQ + RHYTHM_PPQ / 2,
        sampleId: "snare",
        velocity: 0.52,
      },
      { atTicks: RHYTHM_PPQ * 2, sampleId: "kick", velocity: 0.66 },
      {
        atTicks: RHYTHM_PPQ * 2 + RHYTHM_PPQ / 2,
        sampleId: "snare",
        velocity: 0.52,
      },
      { atTicks: RHYTHM_PPQ * 3, sampleId: "kick", velocity: 0.58 },
      {
        atTicks: RHYTHM_PPQ * 3 + RHYTHM_PPQ / 2,
        sampleId: "snare",
        velocity: 0.52,
      },
    ]);
  });

  it("generates three-per-beat timekeeper hits without moving the groove lane", () => {
    const pattern = play({
      beats: 4,
      groove: "kit",
      grouping: "auto",
      timekeeper: {
        feel: "straight",
        sound: "hat",
        subdivision: "3-per-beat",
      },
    });

    expect(pattern.hits).toEqual(
      expect.arrayContaining([
        { atTicks: 0, sampleId: "kick", velocity: 0.9 },
        { atTicks: RHYTHM_PPQ, sampleId: "snare", velocity: 0.58 },
        { atTicks: RHYTHM_PPQ / 3, sampleId: "closed-hat", velocity: 0.175 },
      ]),
    );
  });

  it("generates higher tuplet timekeeper densities inside each beat", () => {
    const createHatTicks = (subdivision: "5-per-beat" | "7-per-beat") => {
      const pattern = play({
        beats: 1,
        groove: "pulse",
        grouping: "auto",
        timekeeper: {
          feel: "straight",
          sound: "hat",
          subdivision,
        },
      });

      return pattern.hits
        .filter((hit) => hit.sampleId === "closed-hat")
        .map((hit) => hit.atTicks);
    };

    expect(createHatTicks("5-per-beat")).toEqual([
      0,
      RHYTHM_PPQ / 5,
      (RHYTHM_PPQ * 2) / 5,
      (RHYTHM_PPQ * 3) / 5,
      (RHYTHM_PPQ * 4) / 5,
    ]);
    expect(createHatTicks("7-per-beat")).toEqual(
      Array.from({ length: 7 }, (_, index) => (RHYTHM_PPQ * index) / 7),
    );
  });

  it("groups odd beat counts into musical kick and snare anchors", () => {
    const pattern = play({
      beats: 7,
      groove: "kit",
      grouping: "auto",
      timekeeper: {
        feel: "off",
        sound: "hat",
        subdivision: "2-per-beat",
      },
    });

    expect(pattern).toMatchObject({
      cycleTicks: RHYTHM_PPQ * 7,
    });
    expect(pattern.hits).toEqual(
      expect.arrayContaining([
        { atTicks: 0, sampleId: "kick", velocity: 0.9 },
        { atTicks: RHYTHM_PPQ * 3, sampleId: "snare", velocity: 0.58 },
        { atTicks: RHYTHM_PPQ * 4, sampleId: "kick", velocity: 0.62 },
        { atTicks: RHYTHM_PPQ * 6, sampleId: "snare", velocity: 0.72 },
      ]),
    );
  });

  it("can reverse odd beat grouping", () => {
    const pattern = play({
      beats: 5,
      groove: "kit",
      grouping: "2+3",
      timekeeper: {
        feel: "off",
        sound: "hat",
        subdivision: "2-per-beat",
      },
    });
    expect(pattern.hits).toEqual([
      { atTicks: 0, sampleId: "kick", velocity: 0.9 },
      { atTicks: RHYTHM_PPQ, sampleId: "snare", velocity: 0.58 },
      { atTicks: RHYTHM_PPQ * 2, sampleId: "kick", velocity: 0.62 },
      { atTicks: RHYTHM_PPQ * 4, sampleId: "snare", velocity: 0.72 },
    ]);
  });

  it("keeps four-beat kit variations musically distinct", () => {
    const halfTime = play({
      beats: 4,
      groove: "kit",
      grouping: "4",
      timekeeper: {
        feel: "off",
        sound: "hat",
        subdivision: "2-per-beat",
      },
    });
    const push = play({
      beats: 4,
      groove: "kit",
      grouping: "3+1",
      timekeeper: {
        feel: "off",
        sound: "hat",
        subdivision: "2-per-beat",
      },
    });

    expect(halfTime.hits).toEqual([
      { atTicks: 0, sampleId: "kick", velocity: 0.9 },
      { atTicks: RHYTHM_PPQ * 2, sampleId: "snare", velocity: 0.72 },
    ]);
    expect(push.hits).toEqual([
      { atTicks: 0, sampleId: "kick", velocity: 0.9 },
      { atTicks: RHYTHM_PPQ * 2, sampleId: "snare", velocity: 0.72 },
      { atTicks: RHYTHM_PPQ * 3, sampleId: "kick", velocity: 0.62 },
    ]);
  });

  it("keeps distinct grouping choices available for every beat count", () => {
    expect(
      [1, 2, 3, 4, 5, 6, 7, 8].map((beats) => [
        beats,
        getRhythmGroupingOptions(beats),
      ]),
    ).toStrictEqual([
      [1, ["auto"]],
      [2, ["auto"]],
      [3, ["auto", "2+1", "1+2"]],
      [4, ["auto", "4", "3+1"]],
      [5, ["auto", "2+3", "2+2+1"]],
      [6, ["auto", "4+2", "2+4"]],
      [7, ["auto", "3+4", "2+2+3"]],
      [8, ["auto", "3+3+2", "3+2+3"]],
    ]);
    expect(getRhythmGroupingChoiceLabel(1, "auto")).toBe("1");
    expect(getRhythmGroupingChoiceLabel(2, "auto")).toBe("2");
    expect(getRhythmGroupingChoiceLabel(5, "auto")).toBe("3+2");
    expect(getRhythmGroupingChoiceLabel(6, "auto")).toBe("3+3");
    expect(getRhythmGroupingChoiceLabel(6, "4+2")).toBe("4+2");
    expect(getRhythmGroupingChoiceLabel(6, "2+4")).toBe("2+4");
    expect(getRhythmGroupingChoiceLabel(8, "auto")).toBe("4+4");
    expect(getRhythmGroupingChoiceLabel(8, "3+3+2")).toBe("3+3+2");
    expect(getRhythmGroupingChoiceLabel(8, "3+2+3")).toBe("3+2+3");
  });

  it("plays the default six-beat rhythm as two complete bars of three", () => {
    const pattern = play({
      beats: 6,
      groove: "kit",
      grouping: "auto",
      timekeeper: {
        feel: "off",
        sound: "hat",
        subdivision: "2-per-beat",
      },
    });
    expect(pattern).toMatchObject({
      cycleTicks: RHYTHM_PPQ * 6,
    });
    expect(pattern.hits).toStrictEqual([
      { atTicks: 0, sampleId: "kick", velocity: 0.9 },
      { atTicks: RHYTHM_PPQ, sampleId: "snare", velocity: 0.58 },
      { atTicks: RHYTHM_PPQ * 2, sampleId: "snare", velocity: 0.72 },
      { atTicks: RHYTHM_PPQ * 3, sampleId: "kick", velocity: 0.9 },
      { atTicks: RHYTHM_PPQ * 4, sampleId: "snare", velocity: 0.58 },
      { atTicks: RHYTHM_PPQ * 5, sampleId: "snare", velocity: 0.72 },
    ]);
  });

  it("plays the default eight-beat rhythm as two complete bars of four", () => {
    const pattern = play({
      beats: 8,
      groove: "kit",
      grouping: "auto",
      timekeeper: {
        feel: "off",
        sound: "hat",
        subdivision: "2-per-beat",
      },
    });
    expect(pattern).toMatchObject({
      cycleTicks: RHYTHM_PPQ * 8,
    });
    expect(pattern.hits).toStrictEqual([
      { atTicks: 0, sampleId: "kick", velocity: 0.9 },
      { atTicks: RHYTHM_PPQ, sampleId: "snare", velocity: 0.58 },
      { atTicks: RHYTHM_PPQ * 2, sampleId: "kick", velocity: 0.62 },
      { atTicks: RHYTHM_PPQ * 3, sampleId: "snare", velocity: 0.72 },
      { atTicks: RHYTHM_PPQ * 4, sampleId: "kick", velocity: 0.9 },
      { atTicks: RHYTHM_PPQ * 5, sampleId: "snare", velocity: 0.58 },
      { atTicks: RHYTHM_PPQ * 6, sampleId: "kick", velocity: 0.62 },
      { atTicks: RHYTHM_PPQ * 7, sampleId: "snare", velocity: 0.72 },
    ]);
  });

  it("fits drums to beats without losing what suits other bars", () => {
    const recipe = normalizeRhythmRecipe({
      groove: "kit",
      grouping: "2+3",
      timekeeper: { feel: "swing", sound: "ride", subdivision: "2-per-beat" },
    });

    expect(recipe.grouping).toBe("2+3");
    expect(fitRhythmToBeats(recipe, 5)).toMatchObject({
      beats: 5,
      grouping: "2+3",
    });
    expect(fitRhythmToBeats(recipe, 4)).toMatchObject({
      groove: "kit",
      grouping: "auto",
      timekeeper: { feel: "swing" },
    });
    expect(fitRhythmToBeats(recipe, 1)).toMatchObject({
      groove: "pulse",
      grouping: "auto",
      timekeeper: { feel: "straight", sound: "ride" },
    });
  });

  it("offers groups that add up to every number of beats", () => {
    for (let beats = 1; beats <= RHYTHM_MAX_EIGHTH_BEATS; beats += 1) {
      const labels = getRhythmGroupingOptions(beats).map((grouping) =>
        getRhythmGroupingChoiceLabel(beats, grouping),
      );

      expect(new Set(labels).size).toBe(labels.length);
      expect(labels.length).toBeLessThanOrEqual(3);
      for (const label of labels) {
        const groups = label.split("+").map(Number);
        expect(groups.reduce((total, group) => total + group)).toBe(beats);
      }
    }
  });

  it("reads a drum module's own beats, up to 12 eighths", () => {
    expect(normalizeRhythmLength({ beats: 8 })).toEqual({ beats: 8 });
    expect(normalizeRhythmLength({ beats: 9 })).toBeUndefined();
    expect(normalizeRhythmLength({ beatEighths: 1, beats: 12 })).toEqual({
      beatEighths: 1,
      beats: 12,
    });
    expect(normalizeRhythmLength({ beatEighths: 1, beats: 13 })).toBe(
      undefined,
    );
    expect(normalizeRhythmLength({ beatEighths: 1 })).toBeUndefined();
  });

  it.each([
    [2, 4],
    [3, 2],
    [3, 3],
    [3, 4],
  ] as const)(
    "sounds the same when beats of %i eighths split",
    (felt, count) => {
      const eighths = felt * count;

      for (const groove of ["pulse", "kit"] as const) {
        const drums = { ...DEFAULT_RHYTHM_RECIPE, groove };
        const [whole, split] = ([felt, 1] as const).map((beat) =>
          createRhythmPattern(
            fitRhythmToBeats(
              adaptRhythmToBeat(drums, beat),
              eighths / beat,
              getBeatLength(beat, { beats: 4, beatUnit: 4 }),
            ),
          ),
        );
        expect(split).toEqual(whole);
      }
    },
  );

  it.each([
    [2, 4, {}, "Simple Duple • Straight Eighths"],
    [3, 4, {}, "Simple Triple • Straight Eighths"],
    [4, 4, {}, "Simple Quadruple • Straight Eighths"],
    [4, 4, { grouping: "3+1" }, "Simple Quadruple • Straight Eighths"],
    [5, 4, {}, "Additive • Straight Eighths"],
    [6, 4, {}, "Compound Duple • 2 Groups of 3 Quarter Notes"],
    [6, 4, { grouping: "4+2" }, "Additive • Straight Eighths"],
    [6, 8, {}, "Compound Duple • 2 Groups of 3 Eighths"],
    [6, 8, { grouping: "4+2" }, "Compound Duple • 2 Groups of 3 Eighths"],
  ] as const)(
    "reads %i/%i as music theory",
    (beats, beatUnit, settings, detail) => {
      expect(
        getRhythmTheoryReadout(
          { beats, beatUnit },
          { ...DEFAULT_RHYTHM_RECIPE, ...settings },
        ),
      ).toStrictEqual({ detail, title: `${beats}/${beatUnit}` });
    },
  );

  it.each([
    [5, {}, "5/4", "Additive • Straight Eighths"],
    [2, { triplets: true }, "6/8", "Compound Duple • 2 Groups of 3 Eighths"],
    [3, { triplets: true }, "9/8", "Compound Triple • 3 Groups of 3 Eighths"],
    [
      4,
      { triplets: true },
      "12/8",
      "Compound Quadruple • 4 Groups of 3 Eighths",
    ],
    [8, {}, "4/4 × 2", "Simple Quadruple • Straight Eighths"],
    [5, { beatEighths: 1 }, "5/8", "Additive"],
    [6, { beatEighths: 1 }, "6/8", "Compound Duple • 2 Groups of 3 Eighths"],
    [6, { beatEighths: 1, grouping: "4+2" }, "6/8", "Additive"],
    [8, { beatEighths: 1 }, "8/8", "Simple"],
    [9, { beatEighths: 1, grouping: "2+2+2+3" }, "9/8", "Additive"],
    [
      12,
      { beatEighths: 1 },
      "12/8",
      "Compound Quadruple • 4 Groups of 3 Eighths",
    ],
    [3, { beatEighths: 3 }, "9/8", "Compound Triple • 3 Groups of 3 Eighths"],
  ] as const)(
    "names %i built beats with %o as %s",
    (beats, settings, title, detail) => {
      const { timekeeper } = DEFAULT_RHYTHM_RECIPE;
      const rhythm = fitRhythmToBeats(
        {
          ...DEFAULT_RHYTHM_RECIPE,
          ...("beatEighths" in settings ? settings : {}),
          timekeeper: {
            ...timekeeper,
            subdivision: "triplets" in settings ? "3-per-beat" : "2-per-beat",
          },
        },
        beats,
      );

      const readout = getBuiltRhythmReadout(rhythm);
      expect(readout.detail).toBe(detail);
      expect(formatRhythmTheoryTitle(readout)).toBe(title);
    },
  );
});
