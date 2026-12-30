import { describe, expect, it } from "vitest";
import { type RhythmMeter } from "@/data/rhythmPresets";
import { type MusicPartConfig, type SessionConfig } from "@/types/session";
import { type BackingNotesPattern } from "@/utils/music-part/backingNotesPattern";
import { DEFAULT_RHYTHM_SELECTION } from "@/utils/rhythm/rhythmConfig";
import { createDefaultSessionBackingBandConfig } from "@/utils/session/sessionBackingBand";
import { createPartSequencePlaybackPlan } from "../partSequencePlanning";

type PartChange = Partial<MusicPartConfig>;

function createSession(
  pattern: BackingNotesPattern,
  meter: RhythmMeter,
  parts: PartChange[] = [{}],
): SessionConfig {
  const band = createDefaultSessionBackingBandConfig();
  return {
    backingBand: { ...band, looper: { ...band.looper, pattern }, meter },
    id: "session",
    lastModified: "2026-12-30T00:00:00.000Z",
    name: "Session",
    parts: parts.map((part, index) => ({
      id: `part-${index}`,
      modules: [],
      noteCollectionKey: "major",
      rootNote: "D",
      ...part,
    })),
    tempoBpm: 120,
    workspaceViewMode: "session",
  };
}

/** Each Part's notes as [start, length], in beats of the tempo. */
function getNotes(
  session: SessionConfig,
  options?: Parameters<typeof createPartSequencePlaybackPlan>[1],
) {
  return createPartSequencePlaybackPlan(session, options).parts.map((part) =>
    (part.exerciseRequests[0]?.events ?? []).map(
      ({ durationBeats, offsetBeats }) => [offsetBeats, durationBeats],
    ),
  );
}

describe("Backing Notes pattern", () => {
  it.each([
    [{ beats: 2, beatUnit: 4 }, [[0, 2]]],
    [{ beats: 3, beatUnit: 4 }, [[0, 3]]],
    [
      { beats: 4, beatUnit: 4 },
      [
        [0, 2],
        [2, 2],
      ],
    ],
    [
      { beats: 5, beatUnit: 4 },
      [
        [0, 3],
        [3, 2],
      ],
    ],
    [{ beats: 3, beatUnit: 8 }, [[0, 1.5]]],
    [
      { beats: 7, beatUnit: 8 },
      [
        [0, 2],
        [2, 1.5],
      ],
    ],
  ] as const)("plays the strong beats of %o", (meter, notes) => {
    expect(getNotes(createSession("strong-beats", meter))).toEqual([notes]);
  });

  it("follows the way the drums divide the bar", () => {
    const session = createSession("strong-beats", { beats: 7, beatUnit: 8 });
    const { recipe } = DEFAULT_RHYTHM_SELECTION;
    session.backingBand!.rhythm = {
      mode: "custom",
      selection: { recipe: { ...recipe, grouping: "3+4" }, source: "recipe" },
    };

    expect(getNotes(session)).toEqual([
      [
        [0, 1.5],
        [1.5, 2],
      ],
    ]);
  });

  it("places strong beats in the bar, not in each chord", () => {
    const session = createSession("strong-beats", { beats: 4, beatUnit: 4 }, [
      { durationInBars: 0.25 },
      { durationInBars: 0.75 },
    ]);
    const secondChord = [
      [0, 1],
      [1, 2],
    ];

    expect(getNotes(session)).toEqual([[[0, 1]], secondChord]);
    expect(getNotes(session, { mode: "part-loop", partId: "part-1" })).toEqual([
      secondChord,
    ]);
  });

  it("gives a chord that shares a 7/8 bar one note for its group", () => {
    const parts = [{ durationInBars: 4 / 7 }, { durationInBars: 3 / 7 }];
    const notes = getNotes(
      createSession("strong-beats", { beats: 7, beatUnit: 8 }, parts),
    );

    expect(notes.map((part) => part.length)).toEqual([1, 1]);
  });

  it("holds the root for the whole chord", () => {
    const session = createSession("once-per-chord", { beats: 7, beatUnit: 8 }, [
      {},
      { barMeter: { beats: 4, beatUnit: 4 } },
    ]);
    const { parts } = createPartSequencePlaybackPlan(session);

    expect(getNotes(session)).toEqual([[[0, 3.5]], [[0, 4]]]);
    parts.forEach(({ exerciseRequests }) =>
      expect(exerciseRequests[0]!.events[0]!.midi).toBe(38),
    );
  });

  it("climbs the chord, whichever beats it plays on", () => {
    const getMidi = (pattern: BackingNotesPattern) =>
      createPartSequencePlaybackPlan(
        createSession(pattern, { beats: 4, beatUnit: 4 }),
      ).parts[0]!.exerciseRequests[0]!.events.map(({ midi }) => midi);

    expect(getMidi("strong-beats")).toEqual(getMidi("every-beat").slice(0, 2));
  });

  it("lets a Part choose its own, and leaves a Looper alone", () => {
    const session = createSession("every-beat", { beats: 4, beatUnit: 4 }, [
      { backingNotesPattern: "once-per-chord" },
      {},
      {
        backingNotesPattern: "once-per-chord",
        band: {
          backingNotes: { mode: "module", moduleId: "looper" },
          rhythm: { mode: "session" },
        },
        modules: [{ id: "looper", type: "exercise-looper" }],
      },
    ]);
    const [own, following, looper] = getNotes(session);

    expect(own).toEqual([[0, 4]]);
    expect(following!.length).toBeGreaterThan(3);
    expect(looper).toEqual(following);
  });
});
