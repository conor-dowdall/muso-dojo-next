import { describe, expect, it } from "vitest";
import {
  createArrangementEndingPlaybackRequest,
  createArrangementEntryLoopPlaybackRequest,
  createArrangementPlaybackRequest,
  createArrangementPlaybackRequestFromEntry,
  getPartSequencePlaybackPartCount,
} from "@/audio";
import { type ArrangementConfig } from "@/types/arrangement";
import { createDefaultSessionBackingBandConfig } from "@/utils/session/sessionBackingBand";
import { DEFAULT_SONG_PLAYBACK } from "@/utils/arrangement/arrangementPlayback";

function createArrangement(): ArrangementConfig {
  const backingBand = createDefaultSessionBackingBandConfig();
  backingBand.countInBars = 2;
  return {
    id: "arrangement",
    name: "Song",
    lastModified: "2026-07-23T00:00:00.000Z",
    tempoBpm: 120,
    ...DEFAULT_SONG_PLAYBACK,
    playbackMode: "once",
    sections: [
      {
        id: "a",
        backingBand,
        key: "C",
        parts: [
          {
            id: "a-part",
            modules: [],
            noteCollectionKey: "major",
            rootNote: "C",
          },
        ],
        source: {
          capturedAt: "2026-07-23T00:00:00.000Z",
          sessionId: "session-a",
          sessionLastModified: "2026-07-23T00:00:00.000Z",
          sessionName: "A",
          sessionTempoBpm: 80,
        },
      },
      {
        id: "b",
        backingBand: createDefaultSessionBackingBandConfig(),
        key: "C",
        parts: [
          {
            id: "b-part",
            modules: [],
            noteCollectionKey: "major",
            rootNote: "G",
          },
        ],
        source: {
          capturedAt: "2026-07-23T00:00:00.000Z",
          sessionId: "session-b",
          sessionLastModified: "2026-07-23T00:00:00.000Z",
          sessionName: "B",
          sessionTempoBpm: 90,
        },
      },
    ],
    entries: [
      { id: "entry-a", sectionId: "a", playCount: 2 },
      { id: "entry-b", sectionId: "b", playCount: 1 },
    ],
  };
}

describe("createArrangementPlaybackRequest", () => {
  it("expands Entry plays, namespaces steps, and always starts at the first Entry", () => {
    const request = createArrangementPlaybackRequest(createArrangement())!;
    expect(request.start).toEqual({
      startIndex: 0,
      countIn: { durationBeats: 8, pulses: 8 },
    });
    expect(request.plan).toMatchObject({
      completionPolicy: "stop-at-end",
      mode: "arrangement",
      owner: { kind: "arrangement", id: "arrangement" },
      tempoBpm: 120,
    });
    expect(request.plan.parts.map((step) => step.arrangement)).toMatchObject([
      { entryId: "entry-a", playIndex: 0, sectionId: "a" },
      { entryId: "entry-a", playIndex: 1, sectionId: "a" },
      { entryId: "entry-b", playIndex: 0, sectionId: "b" },
    ]);
    expect(new Set(request.plan.parts.map(({ stepId }) => stepId)).size).toBe(
      3,
    );
  });

  it("maps Loop mode and blocks referenced empty Sections", () => {
    const arrangement = createArrangement();
    arrangement.playbackMode = "loop";
    expect(
      createArrangementPlaybackRequest(arrangement)?.plan.completionPolicy,
    ).toBe("loop");
    arrangement.sections[1]!.parts = [];
    expect(createArrangementPlaybackRequest(arrangement)).toBeUndefined();
  });

  it("applies each Entry effective tempo to every expanded step and request", () => {
    const arrangement = createArrangement();
    arrangement.entries[0]!.tempoOverrideBpm = 90;
    const plan = createArrangementPlaybackRequest(arrangement)!.plan;

    expect(plan.tempoBpm).toBe(120);
    expect(plan.parts.map(({ tempoBpm }) => tempoBpm)).toEqual([90, 90, 120]);
    expect(
      plan.parts.flatMap(({ exerciseRequests }) =>
        exerciseRequests.map(({ tempoBpm }) => tempoBpm),
      ),
    ).toEqual([90, 90, 120]);
    expect(
      plan.parts.flatMap(({ rhythmRequests }) =>
        rhythmRequests.map(({ tempoBpm }) => tempoBpm),
      ),
    ).toEqual([90, 90, 120]);
    expect(plan.signature).toContain(plan.tempoSignature);
    expect(plan.sourceSignature).not.toContain("90");
  });

  it("appends a one-shot ending that lasts the same time at any tempo", () => {
    const arrangement = createArrangement();
    arrangement.ending = {
      audioPresetId: "bowed-strings",
      lengthSeconds: 6,
      octaveOffset: -1,
      rootNote: "D",
    };
    arrangement.sections[1]!.parts[0]!.durationInBars = 2;
    arrangement.entries[1]!.tempoOverrideBpm = 96;
    const request = createArrangementPlaybackRequest(arrangement)!;
    const ending = request.plan.parts.at(-1)!;

    expect(request.plan.parts).toHaveLength(4);
    expect(request.plan.parts.at(-2)?.durationBeats).toBe(8);
    expect(ending).toMatchObject({
      arrangement: {
        entryId: "entry-b",
        entryIndex: 1,
        playCount: 1,
        playIndex: 0,
        sectionId: "b",
        sourcePartId: "b-part",
      },
      continueRhythm: false,
      // Five seconds held at 96bpm, then a one-second fade.
      durationBeats: 8,
      endingRequest: {
        crashVelocity: 0.56,
        durationBeats: 8,
        fadeSeconds: 1,
        kickVelocity: 0.8,
        midi: 38,
        noteVelocity: 0.72,
        presetId: "bowed-strings",
        tempoBpm: 96,
      },
      sourcePartId: "b-part",
      tempoBpm: 96,
    });
    expect(ending.exerciseRequests).toEqual([]);
    expect(ending.rhythmRequests).toEqual([]);
    expect(ending.releaseSeconds).toBe(1);

    const contentSignature = request.plan.contentSignature;
    arrangement.entries[1]!.tempoOverrideBpm = 192;
    const retimedPlan = createArrangementPlaybackRequest(arrangement)!.plan;
    expect(retimedPlan.parts.at(-1)?.durationBeats).toBe(16);
    expect(retimedPlan.contentSignature).not.toBe(contentSignature);
    expect(retimedPlan.tempoSignature).not.toBe(request.plan.tempoSignature);
  });

  it("keeps the ending out of repeated Arrangement and Section playback", () => {
    const arrangement = createArrangement();
    arrangement.ending = {
      audioPresetId: "acoustic-bass",
      octaveOffset: -1,
      rootNote: "C",
    };
    arrangement.playbackMode = "loop";
    const arrangementPlan = createArrangementPlaybackRequest(arrangement)!.plan;

    expect(arrangementPlan.parts).toHaveLength(4);
    expect(arrangementPlan.loopPartCount).toBe(3);
    expect(getPartSequencePlaybackPartCount(arrangementPlan)).toBe(3);
    expect(arrangementPlan.parts.at(-1)?.stepId).toBe("arrangement:ending");
    expect(
      createArrangementEntryLoopPlaybackRequest(arrangement, "entry-b")?.plan
        .parts,
    ).toHaveLength(1);
  });

  it("keeps one plan identity when live playback changes its completion mode", () => {
    const arrangement = createArrangement();
    arrangement.ending = {
      audioPresetId: "acoustic-bass",
      octaveOffset: -1,
      rootNote: "C",
    };
    const finitePlan = createArrangementPlaybackRequest(arrangement)!.plan;
    arrangement.playbackMode = "loop";
    const loopPlan = createArrangementPlaybackRequest(arrangement)!.plan;

    expect(loopPlan.sourceSignature).toBe(finitePlan.sourceSignature);
    expect(loopPlan.contentSignature).toBe(finitePlan.contentSignature);
    expect(loopPlan.updateSignature).not.toBe(finitePlan.updateSignature);
    expect(getPartSequencePlaybackPartCount(finitePlan)).toBe(4);
    expect(getPartSequencePlaybackPartCount(loopPlan)).toBe(3);
  });

  it("includes the ending when finite playback starts from a later Entry", () => {
    const arrangement = createArrangement();
    arrangement.ending = {
      audioPresetId: "acoustic-bass",
      octaveOffset: -1,
      rootNote: "C",
    };
    const request = createArrangementPlaybackRequestFromEntry(
      arrangement,
      "entry-b",
    )!;

    expect(request.start.startIndex).toBe(2);
    expect(request.plan.parts).toHaveLength(4);
    expect(request.plan.parts.at(-1)?.stepId).toBe("arrangement:ending");
  });

  it("creates an Arrangement-owned loop for one visible Entry only once", () => {
    const arrangement = createArrangement();
    arrangement.entries[0]!.tempoOverrideBpm = 95;
    const request = createArrangementEntryLoopPlaybackRequest(
      arrangement,
      "entry-a",
    )!;

    expect(request.plan).toMatchObject({
      completionPolicy: "loop",
      mode: "arrangement-entry-loop",
      owner: { kind: "arrangement", id: "arrangement" },
    });
    expect(request.plan.parts).toHaveLength(1);
    expect(request.plan.parts[0]).toMatchObject({
      arrangement: {
        entryId: "entry-a",
        playCount: 1,
        playIndex: 0,
      },
      tempoBpm: 95,
    });
    expect(request.start.countIn).toEqual({ durationBeats: 8, pulses: 8 });
  });

  it("starts from a visible Entry and retains the Arrangement completion setting", () => {
    const arrangement = createArrangement();
    arrangement.playbackMode = "loop";
    arrangement.sections[1]!.backingBand.countInBars = 3;
    const request = createArrangementPlaybackRequestFromEntry(
      arrangement,
      "entry-b",
    )!;

    expect(request.start).toEqual({
      countIn: { durationBeats: 12, pulses: 12 },
      startIndex: 2,
    });
    expect(request.plan).toMatchObject({
      completionPolicy: "loop",
      mode: "arrangement-from-entry",
      owner: { kind: "arrangement", id: "arrangement" },
    });
    expect(
      request.plan.parts[request.start.startIndex]?.arrangement,
    ).toMatchObject({ entryId: "entry-b", playIndex: 0 });
    expect(
      createArrangementPlaybackRequestFromEntry(arrangement, "missing"),
    ).toBeUndefined();
  });

  it("plays the Ending alone, and only when the song would reach it", () => {
    const arrangement: ArrangementConfig = {
      ...createArrangement(),
      ending: {
        audioPresetId: "acoustic-bass",
        octaveOffset: -1,
        rootNote: "C",
      },
    };
    const request = createArrangementEndingPlaybackRequest(arrangement);

    expect(request?.start.countIn.durationBeats).toBe(0);
    expect(request?.start.startIndex).toBe(request!.plan.parts.length - 1);
    expect(request?.plan.parts.at(-1)?.endingRequest).toBeDefined();
    expect(
      createArrangementEndingPlaybackRequest({
        ...arrangement,
        playbackMode: "loop",
      }),
    ).toBeUndefined();
    expect(
      createArrangementEndingPlaybackRequest(createArrangement()),
    ).toBeUndefined();
  });
});
