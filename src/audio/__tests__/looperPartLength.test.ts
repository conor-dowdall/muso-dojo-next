import { describe, expect, it } from "vitest";
import { createPartSequencePlaybackPlan } from "@/audio/partSequencePlanning";
import {
  type ExerciseLooperPartModuleConfig,
  type PartModuleConfig,
  type SessionConfig,
} from "@/types/session";
import { createSessionBarPlan } from "@/utils/music-part/sessionBarPlan";
import { normalizeSessionConfig } from "@/utils/session/normalizeSessionConfig";

function createSession({
  barMeter,
  looper,
  meter = { beats: 4, beatUnit: 4 },
  modules = [],
}: {
  barMeter?: { beats: number; beatUnit: number };
  looper?: Partial<ExerciseLooperPartModuleConfig>;
  meter?: { beats: number; beatUnit: number };
  modules?: unknown[];
}): SessionConfig {
  const part = {
    noteCollectionKey: "ionian",
    rootNote: "C",
  };

  return normalizeSessionConfig({
    backingBand: { meter, rhythm: { mode: "automatic" } },
    id: "session",
    name: "Scales",
    parts: [
      {
        ...part,
        ...(barMeter ? { barMeter } : {}),
        id: "scale",
        modules: [
          {
            id: "looper",
            setsPartLength: true,
            type: "exercise-looper",
            ...looper,
          },
          ...modules,
        ] as PartModuleConfig[],
      },
      { ...part, id: "chord", modules: [] },
    ],
    tempoBpm: 80,
  }) as SessionConfig;
}

function getScale(session: SessionConfig) {
  const plan = createPartSequencePlaybackPlan(session);
  const [scale, chord] = plan.parts;
  const events = scale!.exerciseRequests[0]!.events;

  return { chord: chord!, events, last: events.at(-1)!, scale: scale! };
}

describe("a Looper that sets its Part's length", () => {
  it("plays the whole exercise over drums that keep their own bar", () => {
    const session = createSession({});
    const { chord, events, scale } = getScale(session);

    expect(scale.durationBeats).toBe(14);
    expect(events).toHaveLength(14);
    // Drums play 4/4 bars. The last is cut short and the next Part starts anew.
    expect(scale.rhythmRequests[0]!.pattern.cycleTicks).toBe(4 * 480);
    expect(scale.continueRhythm).toBe(false);
    expect(chord.continueRhythm).toBe(false);
    expect(
      createSessionBarPlan(session.parts, session.backingBand).entries[0],
    ).toMatchObject({ lengthLabel: "14 Beats", timeSignature: "4/4" });
  });

  it("holds the last note to the end of its beat", () => {
    const { events, last, scale } = getScale(
      createSession({ looper: { subdivision: "3-per-beat" } }),
    );

    expect(events).toHaveLength(14);
    expect(scale.durationBeats).toBe(5);
    expect(last.offsetBeats).toBeCloseTo(13 / 3);
    expect(last.offsetBeats + last.durationBeats).toBeCloseTo(5);
  });

  it("divides and clicks the beat its bar is felt in", () => {
    const sevenEight = getScale(
      createSession({ barMeter: { beats: 7, beatUnit: 8 } }),
    );
    expect(sevenEight.events[1]!.offsetBeats).toBe(0.5);
    expect(sevenEight.scale.durationBeats).toBe(7);
    expect(sevenEight.scale.exerciseRequests[0]!.beatLength).toBe(0.5);

    const sixEight = getScale(
      createSession({ barMeter: { beats: 6, beatUnit: 8 } }),
    );
    expect(sixEight.events[1]!.offsetBeats).toBe(1.5);

    const sixEightSession = getScale(
      createSession({ meter: { beats: 6, beatUnit: 8 } }),
    );
    expect(sixEightSession.events[1]!.offsetBeats).toBe(1);
  });

  it("lets a Rhythm Module choose the bar beneath the exercise", () => {
    const { scale } = getScale(
      createSession({ modules: [{ beats: 3, id: "drums", type: "rhythm" }] }),
    );

    expect(scale.durationBeats).toBe(14);
    expect(scale.rhythmRequests[0]!.pattern.cycleTicks).toBe(3 * 480);
  });

  it("follows the eighths a Rhythm Module counts", () => {
    const getSecondNote = (beats: number) =>
      getScale(
        createSession({
          modules: [{ beatEighths: 1, beats, id: "drums", type: "rhythm" }],
        }),
      ).events[1]!.offsetBeats;

    expect(getSecondNote(7)).toBe(0.5);
    // Even groups are felt in bigger beats, as 4/4 and 6/8 are.
    expect(getSecondNote(8)).toBe(1);
    expect(getSecondNote(6)).toBe(1.5);
  });

  it("is cut to fit until it is asked to lead", () => {
    const { events, scale } = getScale(
      createSession({ looper: { setsPartLength: undefined } }),
    );

    expect(events).toHaveLength(14);
    expect(scale.durationBeats).toBe(4);
  });
});
