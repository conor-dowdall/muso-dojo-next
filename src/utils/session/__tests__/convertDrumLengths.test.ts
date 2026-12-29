import { describe, expect, it } from "vitest";
import { convertDrumLengths } from "@/utils/session/convertDrumLengths";
import { normalizeSessionConfig } from "@/utils/session/normalizeSessionConfig";

const straightHat = {
  feel: "straight",
  sound: "hat",
  subdivision: "2-per-beat",
};
const tripletHat = { ...straightHat, subdivision: "3-per-beat" };

function drums(beats: number, settings: Record<string, unknown> = {}) {
  return {
    recipe: {
      beats,
      groove: "kit",
      grouping: "auto",
      timekeeper: straightHat,
      ...settings,
    },
    source: "recipe",
  };
}

function part(id: string, settings: Record<string, unknown> = {}) {
  return {
    band: { backingNotes: { mode: "session" }, rhythm: { mode: "session" } },
    id,
    modules: [],
    noteCollectionKey: "major",
    rootNote: "C",
    ...settings,
  };
}

function partWithDrums(
  id: string,
  rhythm: unknown,
  settings: Record<string, unknown> = {},
) {
  return part(id, {
    band: {
      backingNotes: { mode: "session" },
      rhythm: { mode: "module", moduleId: `${id}-drums` },
    },
    modules: [{ id: `${id}-drums`, rhythm, type: "rhythm" }],
    ...settings,
  });
}

function convert(rhythm: unknown, parts: unknown[], countInBeats = 4) {
  const session = normalizeSessionConfig({
    backingBand: { countInBeats, rhythm },
    id: "session",
    parts,
  });

  return {
    countInBars: session.backingBand!.countInBars,
    meter: session.backingBand!.meter,
    parts: session.parts,
  };
}

const fromProgression = {
  authoredProgression: {
    kind: "chord-progression",
    noteCollectionKey: "major",
    progressionInstanceId: "progression",
    rootNote: "C",
    romanSymbol: "I",
    source: { kind: "custom", name: "Song" },
    tonalCenter: "C",
  },
};
const automatic = { mode: "automatic", selection: drums(4) };
const custom = (beats: number, settings?: Record<string, unknown>) => ({
  mode: "custom",
  selection: drums(beats, settings),
});

describe("convertDrumLengths", () => {
  it.each([
    ["Band Chooses", automatic, { beats: 4, beatUnit: 4 }],
    ["Off", { mode: "off", selection: drums(3) }, { beats: 4, beatUnit: 4 }],
    ["4-beat drums", custom(4), { beats: 4, beatUnit: 4 }],
    ["3-beat drums", custom(3), { beats: 3, beatUnit: 4 }],
    ["5-beat drums", custom(5), { beats: 5, beatUnit: 4 }],
    [
      "the old 6/8 drums",
      custom(2, { timekeeper: tripletHat }),
      { beats: 6, beatUnit: 8 },
    ],
  ])("gives a Session with %s its time signature", (_, rhythm, meter) => {
    const converted = convert(rhythm, [part("a")]);

    expect(converted.meter).toEqual(meter);
    expect(converted.parts[0]).not.toHaveProperty("barMeter");
  });

  it.each([
    [0, 4, 0],
    [4, 4, 1],
    [1, 4, 1],
    [8, 4, 2],
    [6, 3, 2],
  ])("turns a count-in of %i beats in %i into %i bars", (beats, bar, bars) => {
    expect(convert(custom(bar), [part("a")], beats).countInBars).toBe(bars);
  });

  it("keeps a Part built around its own drums as it was", () => {
    const { parts } = convert(custom(4), [
      partWithDrums("a", drums(5)),
      partWithDrums("b", drums(4)),
    ]);

    expect(parts.map(({ barMeter }) => barMeter)).toEqual([
      undefined,
      undefined,
    ]);
    expect(parts.map(({ band }) => band?.rhythm.mode)).toEqual([
      "module",
      "module",
    ]);
    // With as many beats as the Session, drums follow it until changed.
    expect(parts.map(({ modules }) => modules[0])).toMatchObject([
      { beats: 5 },
      { id: "b-drums" },
    ]);
    expect(parts[1]!.modules[0]).not.toHaveProperty("beats");
  });

  it("keeps the beats of drums that are played by hand", () => {
    const { parts } = convert(automatic, [
      part("a", {
        modules: [
          { id: "three", rhythm: drums(3), type: "rhythm" },
          { id: "five", rhythm: drums(5), type: "rhythm" },
        ],
      }),
    ]);

    expect(parts[0]!.modules).toMatchObject([{ beats: 3 }, { beats: 5 }]);
  });

  it("gives a chord its own time signature where drums made it differ", () => {
    const drive = { groove: "bluegrass" };
    const { parts } = convert(custom(4, drive), [
      part("a"),
      partWithDrums("b", drums(2, drive), fromProgression),
      partWithDrums("c", drums(2, { groove: "pulse" }), fromProgression),
    ]);

    expect(parts.map(({ barMeter }) => barMeter)).toEqual([
      undefined,
      { beats: 2, beatUnit: 4 },
      { beats: 2, beatUnit: 4 },
    ]);
    // Drums that only made the bar shorter now follow the Session's.
    expect(parts.map(({ band }) => band?.rhythm.mode)).toEqual([
      "session",
      "session",
      "module",
    ]);
    expect(parts[1]!.modules).toHaveLength(1);
  });

  it("keeps the length of a silent bar", () => {
    const { parts } = convert(custom(3), [
      part("a"),
      part("b", {
        band: { backingNotes: { mode: "session" }, rhythm: { mode: "off" } },
      }),
    ]);

    expect(parts[1]!.barMeter).toEqual({ beats: 4, beatUnit: 4 });
  });

  it("keeps chords sharing a bar, with the whole bar's drums", () => {
    const half = (id: string) => ({
      ...partWithDrums(id, drums(1, { groove: "pulse" }), {
        durationInBars: 0.5,
      }),
      modules: [
        {
          authoredBarRhythm: drums(2, { timekeeper: tripletHat }),
          id: `${id}-drums`,
          rhythm: drums(1, { groove: "pulse", timekeeper: tripletHat }),
          type: "rhythm",
        },
      ],
    });
    const { parts } = convert(automatic, [half("a"), half("b")]);

    expect(parts).toMatchObject(
      Array.from({ length: 2 }, () => ({
        barMeter: { beats: 2, beatUnit: 4 },
        durationInBars: 0.5,
        modules: [{ rhythm: { recipe: { groove: "kit" } } }],
      })),
    );
  });

  it("gives chords a bar each where the drums never fitted a split bar", () => {
    const { parts } = convert(custom(3), [
      part("a", { durationInBars: 0.5 }),
      part("b", { durationInBars: 0.5 }),
    ]);

    expect(parts.map(({ durationInBars }) => durationInBars)).toEqual([
      undefined,
      undefined,
    ]);
  });

  it("changes a song only once", () => {
    const session = normalizeSessionConfig({
      backingBand: { countInBeats: 6, rhythm: custom(3) },
      id: "session",
      parts: [part("a"), partWithDrums("b", drums(2))],
    });

    expect(convertDrumLengths({ ...session })).toEqual(session);
    expect(normalizeSessionConfig(structuredClone(session))).toEqual(session);
  });
});
