import { describe, expect, it } from "vitest";
import { type RhythmGroove } from "@/data/rhythmPresets";
import { type MusicPartConfig } from "@/types/session";
import { createDefaultSessionBackingBandConfig } from "@/utils/session/sessionBackingBand";
import { DEFAULT_RHYTHM_SELECTION } from "@/utils/rhythm/rhythmConfig";
import { createSessionBarPlan } from "../sessionBarPlan";

function createPart(
  id: string,
  patch: Partial<Omit<MusicPartConfig, "id">> = {},
): MusicPartConfig {
  return {
    id,
    modules: [],
    noteCollectionKey: "major",
    rootNote: "C",
    ...patch,
  };
}

function createLocalRhythmPart(
  id: string,
  groove: RhythmGroove,
  patch: Partial<Omit<MusicPartConfig, "id">> = {},
) {
  const moduleId = `rhythm-${id}`;

  return createPart(id, {
    band: {
      backingNotes: { mode: "session" },
      rhythm: { mode: "module", moduleId },
    },
    durationInBars: 0.5,
    modules: [
      {
        id: moduleId,
        rhythm: {
          recipe: { ...DEFAULT_RHYTHM_SELECTION.recipe, groove },
          source: "recipe",
        },
        type: "rhythm",
      },
    ],
    ...patch,
  });
}

describe("createSessionBarPlan", () => {
  it("exposes a continuous automatic rhythm for an ordinary authored bar", () => {
    const plan = createSessionBarPlan([
      createPart("bar", { automaticRhythm: { style: "swing" } }),
    ]);

    expect(plan.entries[0]?.barRhythm).toMatchObject({
      beats: 4,
      timekeeper: { feel: "swing" },
    });
  });

  it("groups fractional Parts under one authored meter", () => {
    const plan = createSessionBarPlan([
      createPart("a", {
        automaticRhythm: { style: "swing" },
        durationInBars: 0.5,
      }),
      createPart("b", {
        automaticRhythm: { style: "swing" },
        durationInBars: 0.5,
      }),
    ]);

    expect(plan).toMatchObject({
      layout: "authored",
      totalAccessibleLabel: "1",
    });
    expect(plan.entries).toHaveLength(1);
    expect(plan.entries[0]).toMatchObject({
      accessibleLabel: "1",
      label: "01",
      timeSignature: "4/4",
      segments: [
        { part: { id: "a" }, segmentLabel: "a" },
        { part: { id: "b" }, segmentLabel: "b" },
      ],
    });
    expect(plan.entries[0]?.barRhythm).toMatchObject({ beats: 4 });
  });

  it("falls back to linear Parts when a fractional Part crosses a bar boundary", () => {
    const plan = createSessionBarPlan([
      createPart("a", { durationInBars: 0.75 }),
      createPart("b", { durationInBars: 0.75 }),
    ]);

    expect(plan.layout).toBe("linear");
    expect(plan.entries.map((entry) => entry.label)).toEqual(["01", "02"]);
  });

  it("plays matching drum modules as one bar", () => {
    const plan = createSessionBarPlan([
      createLocalRhythmPart("a", "pulse"),
      createLocalRhythmPart("b", "pulse"),
    ]);

    expect(plan.layout).toBe("authored");
    expect(plan.entries[0]?.barRhythm).toMatchObject({
      beats: 4,
      groove: "pulse",
    });
  });

  it("keeps a bar together when its chords play different drums", () => {
    const plan = createSessionBarPlan([
      createLocalRhythmPart("a", "pulse"),
      createLocalRhythmPart("b", "kit"),
    ]);

    expect(plan.layout).toBe("authored");
    expect(plan.entries).toHaveLength(1);
    expect(plan.entries[0]).not.toHaveProperty("barRhythm");
    expect(
      plan.entries[0]?.segments.map(
        ({ resolvedBand }) => resolvedBand.rhythm.fitted.beats,
      ),
    ).toEqual([2, 2]);
  });

  it("does not play a whole bar's drums over an incomplete bar", () => {
    const plan = createSessionBarPlan(
      ["a", "b", "c"].map((id) => createPart(id, { durationInBars: 0.25 })),
    );

    expect(plan.layout).toBe("authored");
    expect(plan.totalAccessibleLabel).toBe("3/4");
    expect(plan.entries[0]).not.toHaveProperty("barRhythm");
  });

  it("shows chords separately when they disagree on their time signature", () => {
    const plan = createSessionBarPlan([
      createPart("a", {
        barMeter: { beats: 3, beatUnit: 4 },
        durationInBars: 0.5,
      }),
      createPart("b", { durationInBars: 0.5 }),
    ]);

    expect(plan.layout).toBe("linear");
    expect(plan.entries.map(({ timeSignature }) => timeSignature)).toEqual([
      "3/4",
      "4/4",
    ]);
  });

  it("labels bars with the Session's time signature, whatever the drums", () => {
    const plan = createSessionBarPlan(
      [
        createPart("a"),
        createLocalRhythmPart("b", "pulse", { durationInBars: 1 }),
      ],
      {
        ...createDefaultSessionBackingBandConfig(),
        meter: { beats: 6, beatUnit: 8 },
      },
    );

    expect(plan.entries.map(({ timeSignature }) => timeSignature)).toEqual([
      "6/8",
      "6/8",
    ]);
  });
});
