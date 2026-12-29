import { afterEach, describe, expect, it, vi } from "vitest";
import { PartSequenceCoordinator } from "@/audio/partSequenceCoordinator";
import { RHYTHM_PPQ, type RhythmPattern } from "@/data/rhythmPresets";
import { type BeatTransportCoordinator } from "@/audio/beatTransportCoordinator";
import { type PartSequencePlaybackPlan } from "@/audio/partSequencePlanning";

function createRhythmPattern(): RhythmPattern {
  return {
    cycleTicks: RHYTHM_PPQ * 4,
    hits: [{ atTicks: 0, sampleId: "kick" }],
    ppq: RHYTHM_PPQ,
  };
}

function createPlan(): PartSequencePlaybackPlan {
  return {
    countIn: { durationBeats: 0, pulses: 0 },
    contentSignature: "content",
    mode: "session",
    partResetSignatures: ["part-a-reset", "part-b-reset"],
    sessionId: "session",
    signature: "60:content",
    sourceSignature: "source",
    tempoBpm: 60,
    tempoSignature: "tempo-60",
    updateSignature: "60:update",
    parts: [
      {
        continueRhythm: false,
        durationBeats: 4,
        exerciseRequests: [],
        index: 0,
        partId: "part-a",
        resetSignature: "part-a-reset",
        rhythmRequests: [
          {
            id: "rhythm-a",
            pattern: createRhythmPattern(),
            tempoBpm: 60,
          },
        ],
        tempoBpm: 60,
        updateSignature: "part-a-update",
      },
      {
        continueRhythm: false,
        durationBeats: 2,
        exerciseRequests: [
          {
            countInBeats: 0,
            events: [
              {
                durationBeats: 1,
                midi: 60,
                offsetBeats: 0,
                stepIndex: 0,
              },
            ],
            id: "exercise-b",
            metronomeEnabled: false,
            presetId: "piano",
            tempoBpm: 60,
          },
        ],
        index: 1,
        partId: "part-b",
        resetSignature: "part-b-reset",
        rhythmRequests: [],
        tempoBpm: 60,
        updateSignature: "part-b-update",
      },
    ],
  };
}

function createArrangementPlan(
  completionPolicy: "loop" | "stop-at-end",
): PartSequencePlaybackPlan {
  const base = createPlan();
  const ending = {
    ...base.parts[1]!,
    durationBeats: 4,
    index: 2,
    partId: "ending",
    releaseSeconds: 1.4,
    resetSignature: "ending-reset",
    stepId: "ending",
    updateSignature: "ending-update",
  };

  return {
    ...base,
    completionPolicy,
    contentSignature: "arrangement-content",
    loopPartCount: 2,
    mode: "arrangement",
    owner: { kind: "arrangement", id: "arrangement" },
    partResetSignatures: [
      base.parts[0]!.resetSignature,
      base.parts[1]!.resetSignature,
      ending.resetSignature,
    ],
    parts: [...base.parts, ending],
    sessionId: "arrangement",
    signature: `arrangement:${completionPolicy}`,
    sourceSignature: "arrangement-source",
    updateSignature: `arrangement:${completionPolicy}:update`,
  };
}

function createSplitBarPlan(): PartSequencePlaybackPlan {
  return {
    ...createPlan(),
    contentSignature: "split-content",
    partResetSignatures: ["split-a-reset", "split-b-reset"],
    signature: "60:split-content",
    updateSignature: "60:split-update",
    parts: [
      {
        continueRhythm: true,
        durationBeats: 2,
        exerciseRequests: [
          {
            countInBeats: 0,
            events: [
              {
                durationBeats: 1,
                midi: 60,
                offsetBeats: 0,
                stepIndex: 0,
              },
            ],
            id: "exercise-a",
            metronomeEnabled: false,
            presetId: "piano",
            tempoBpm: 60,
          },
        ],
        index: 0,
        partId: "part-a",
        resetSignature: "split-a-reset",
        rhythmRequests: [
          {
            id: "rhythm-bar",
            pattern: createRhythmPattern(),
            tempoBpm: 60,
          },
        ],
        tempoBpm: 60,
        updateSignature: "split-a-update",
      },
      {
        continueRhythm: true,
        durationBeats: 2,
        exerciseRequests: [
          {
            countInBeats: 0,
            events: [
              {
                durationBeats: 1,
                midi: 67,
                offsetBeats: 0,
                stepIndex: 0,
              },
            ],
            id: "exercise-b",
            metronomeEnabled: false,
            presetId: "piano",
            tempoBpm: 60,
          },
        ],
        index: 1,
        partId: "part-b",
        resetSignature: "split-b-reset",
        rhythmRequests: [
          {
            id: "rhythm-bar",
            pattern: createRhythmPattern(),
            tempoBpm: 60,
          },
        ],
        tempoBpm: 60,
        updateSignature: "split-b-update",
      },
    ],
  };
}

function createDeferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((nextResolve) => {
    resolve = nextResolve;
  });

  return { promise, resolve };
}

function createTempoPlan(
  plan: PartSequencePlaybackPlan,
  tempoBpm: number,
): PartSequencePlaybackPlan {
  const parts = plan.parts.map((part) => ({
    ...part,
    exerciseRequests: part.exerciseRequests.map((request) => ({
      ...request,
      tempoBpm,
    })),
    rhythmRequests: part.rhythmRequests.map((request) => ({
      ...request,
      tempoBpm,
    })),
    tempoBpm,
  }));

  return {
    ...plan,
    parts,
    signature: `${tempoBpm}:${plan.contentSignature}`,
    tempoBpm,
    tempoSignature: `tempo-${tempoBpm}`,
    updateSignature: `${tempoBpm}:update`,
  };
}

/** Four chords of 0.3 s, far shorter than sound is queued ahead. */
function createShortPartPlan(): PartSequencePlaybackPlan {
  const plan = createPlan();
  const parts = ["a", "b", "c", "d"].map((name, index) => ({
    ...plan.parts[1]!,
    durationBeats: 0.3,
    index,
    partId: `part-${name}`,
    resetSignature: `part-${name}-reset`,
  }));
  return {
    ...plan,
    partResetSignatures: parts.map(({ resetSignature }) => resetSignature),
    parts,
  };
}

function createHarness({
  includeCountInInOrigin = false,
}: { includeCountInInOrigin?: boolean } = {}) {
  vi.useFakeTimers();
  vi.setSystemTime(0);
  let audioClockOffsetSeconds = 0;
  const startPart = vi.fn(
    async (request: Parameters<BeatTransportCoordinator["startPart"]>[0]) => ({
      originTime:
        request.originTime ??
        10 +
          Date.now() / 1000 +
          audioClockOffsetSeconds +
          0.08 +
          (includeCountInInOrigin
            ? (request.countIn?.durationBeats ?? 0) *
              (60 / (request.tempoBpm ?? 60))
            : 0),
      started: true,
    }),
  );
  const manualStartListeners = new Set<
    (event: { kind: "start" | "stop" }) => void
  >();
  const stopPartPlayback = vi.fn();
  const updatePartLive = vi.fn();
  const transport = {
    getCurrentTime: () => 10 + Date.now() / 1000 + audioClockOffsetSeconds,
    startPart,
    stopPartPlayback,
    subscribeToManualControl: (listener: () => void) => {
      manualStartListeners.add(listener);
      return () => manualStartListeners.delete(listener);
    },
    updatePartLive,
  } as unknown as BeatTransportCoordinator;
  const coordinator = new PartSequenceCoordinator(transport);

  return {
    advanceAudioClock: (seconds: number) => {
      audioClockOffsetSeconds += seconds;
    },
    coordinator,
    manualStart: () =>
      manualStartListeners.forEach((listener) => listener({ kind: "start" })),
    manualStop: () =>
      manualStartListeners.forEach((listener) => listener({ kind: "stop" })),
    startPart,
    stopPartPlayback,
    updatePartLive,
  };
}

describe("PartSequenceCoordinator", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("starts the first part and hands off to the next part on the boundary", async () => {
    const { coordinator, startPart } = createHarness();

    await coordinator.start(createPlan());

    expect(coordinator.getSnapshot()).toMatchObject({
      activeIndex: 0,
      activePartId: "part-a",
      originTime: 10.08,
      playing: true,
    });
    expect(startPart).toHaveBeenCalledWith(
      expect.objectContaining({
        countIn: { durationBeats: 0, pulses: 0 },
        rhythms: [expect.objectContaining({ id: "rhythm-a" })],
        source: "part-sequence",
      }),
    );

    await vi.advanceTimersByTimeAsync(4000);

    expect(coordinator.getSnapshot()).toMatchObject({
      activeIndex: 0,
      pendingIndex: 1,
      pendingPartId: "part-b",
      playing: true,
    });
    expect(startPart).toHaveBeenLastCalledWith(
      expect.objectContaining({
        countIn: undefined,
        exercises: [expect.objectContaining({ id: "exercise-b" })],
        handoff: true,
        originTime: 14.08,
        rhythms: [],
        stopMissing: true,
      }),
    );

    await vi.advanceTimersByTimeAsync(80);

    expect(coordinator.getSnapshot()).toMatchObject({
      activeIndex: 1,
      activePartId: "part-b",
      playing: true,
    });
    expect(coordinator.getSnapshot().pendingPartId).toBeUndefined();
  });

  it("wraps from the last part back to the first part", async () => {
    const { coordinator, startPart } = createHarness();

    await coordinator.start(createPlan());
    await vi.advanceTimersByTimeAsync(4080);
    await vi.advanceTimersByTimeAsync(2000);

    expect(startPart).toHaveBeenLastCalledWith(
      expect.objectContaining({
        handoff: true,
        originTime: 16.08,
        rhythms: [expect.objectContaining({ id: "rhythm-a" })],
      }),
    );
  });

  it("turns looping off live, finishes the current pass, and plays the ending", async () => {
    const { coordinator, startPart, stopPartPlayback } = createHarness();
    const loopPlan = createArrangementPlan("loop");
    const finitePlan = createArrangementPlan("stop-at-end");

    await coordinator.start(loopPlan);
    await vi.advanceTimersByTimeAsync(4_080);
    await vi.advanceTimersByTimeAsync(2_000);
    await vi.advanceTimersByTimeAsync(4_080);
    expect(coordinator.getSnapshot()).toMatchObject({
      activeIndex: 1,
      activeOccurrence: 3,
      completionPolicy: "loop",
      partCount: 2,
    });

    expect(coordinator.updatePlan(finitePlan)).toBe(true);
    expect(coordinator.getSnapshot()).toMatchObject({
      activeIndex: 1,
      activeOccurrence: 1,
      completionPolicy: "stop-at-end",
      partCount: 3,
    });

    await vi.advanceTimersByTimeAsync(2_000);
    expect(startPart).toHaveBeenLastCalledWith(
      expect.objectContaining({
        exercises: [expect.objectContaining({ id: "exercise-b" })],
        handoff: true,
        originTime: 22.08,
      }),
    );
    expect(coordinator.getSnapshot()).toMatchObject({
      activeIndex: 2,
      activePartId: "ending",
      completionPolicy: "stop-at-end",
    });
    expect(stopPartPlayback).toHaveBeenLastCalledWith("part-sequence", {
      atTime: 26.08,
      releaseSeconds: 1.4,
    });

    await vi.advanceTimersByTimeAsync(4_000);
    expect(coordinator.getSnapshot().playing).toBe(true);
    await vi.advanceTimersByTimeAsync(1_400);
    expect(coordinator.getSnapshot().playing).toBe(false);
  });

  it("turns looping on live and skips an ending that has not started", async () => {
    const { coordinator, startPart } = createHarness();
    const finitePlan = createArrangementPlan("stop-at-end");
    const loopPlan = createArrangementPlan("loop");

    await coordinator.start(finitePlan);
    await vi.advanceTimersByTimeAsync(4_080);
    expect(coordinator.getSnapshot()).toMatchObject({
      activeIndex: 1,
      completionPolicy: "stop-at-end",
    });

    expect(coordinator.updatePlan(loopPlan)).toBe(true);
    expect(coordinator.getSnapshot()).toMatchObject({
      activeIndex: 1,
      completionPolicy: "loop",
      partCount: 2,
    });

    await vi.advanceTimersByTimeAsync(2_000);
    expect(startPart).toHaveBeenLastCalledWith(
      expect.objectContaining({
        handoff: true,
        originTime: 16.08,
        rhythms: [expect.objectContaining({ id: "rhythm-a" })],
      }),
    );
    expect(coordinator.getSnapshot()).toMatchObject({
      activeIndex: 0,
      activePartId: "part-a",
      completionPolicy: "loop",
      playing: true,
    });
  });

  it("finishes an active ending before entering the newly enabled loop", async () => {
    const { coordinator, startPart } = createHarness();
    const finitePlan = createArrangementPlan("stop-at-end");
    const loopPlan = createArrangementPlan("loop");

    await coordinator.start(finitePlan);
    await vi.advanceTimersByTimeAsync(4_080);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(coordinator.getSnapshot()).toMatchObject({
      activeIndex: 2,
      activePartId: "ending",
      completionPolicy: "stop-at-end",
    });

    expect(coordinator.updatePlan(loopPlan)).toBe(true);
    expect(coordinator.getSnapshot()).toMatchObject({
      activeIndex: 2,
      activeOccurrence: undefined,
      activePartId: "ending",
      completionPolicy: "loop",
      partCount: 2,
      playing: true,
    });

    await vi.advanceTimersByTimeAsync(4_000);
    expect(coordinator.getSnapshot()).toMatchObject({
      activeIndex: 2,
      activePartId: "ending",
      playing: true,
    });
    await vi.advanceTimersByTimeAsync(1_400);
    expect(startPart).toHaveBeenLastCalledWith(
      expect.objectContaining({
        handoff: true,
        originTime: expect.closeTo(21.48, 5),
        rhythms: [expect.objectContaining({ id: "rhythm-a" })],
      }),
    );
    expect(coordinator.getSnapshot()).toMatchObject({
      activeIndex: 0,
      activeOccurrence: 0,
      activePartId: "part-a",
      completionPolicy: "loop",
      playing: true,
    });
  });

  it("starts an Arrangement from a selected index and stops at its exact end", async () => {
    const { coordinator, startPart, stopPartPlayback } = createHarness();
    const plan = {
      ...createPlan(),
      completionPolicy: "stop-at-end" as const,
      mode: "arrangement-from-entry" as const,
      owner: { kind: "arrangement" as const, id: "arrangement" },
      sessionId: "arrangement",
    };

    await coordinator.start(plan, {
      startIndex: 1,
      countIn: { durationBeats: 3, pulses: 3 },
    });

    expect(startPart).toHaveBeenLastCalledWith(
      expect.objectContaining({
        countIn: { durationBeats: 3, pulses: 3 },
        exercises: [expect.objectContaining({ id: "exercise-b" })],
      }),
    );
    expect(coordinator.getSnapshot()).toMatchObject({
      activeIndex: 1,
      activeOccurrence: 1,
      completionPolicy: "stop-at-end",
      playing: true,
    });
    expect(stopPartPlayback).toHaveBeenCalledOnce();
    expect(stopPartPlayback).toHaveBeenCalledWith("part-sequence", {
      atTime: 12.08,
    });

    await vi.advanceTimersByTimeAsync(2079);
    expect(coordinator.getSnapshot().playing).toBe(true);
    await vi.advanceTimersByTimeAsync(1);
    expect(coordinator.getSnapshot().playing).toBe(false);
    expect(stopPartPlayback).toHaveBeenCalledOnce();
    expect(startPart).toHaveBeenCalledOnce();
  });

  it("starts a Session from a selected Part and loops without repeating its count-in", async () => {
    const { coordinator, startPart, stopPartPlayback } = createHarness();
    const plan = {
      ...createPlan(),
      mode: "session-from-part" as const,
    };

    await coordinator.start(plan, {
      startIndex: 1,
      countIn: { durationBeats: 3, pulses: 3 },
    });

    expect(startPart).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        countIn: { durationBeats: 3, pulses: 3 },
        exercises: [expect.objectContaining({ id: "exercise-b" })],
        handoff: false,
      }),
    );

    await vi.advanceTimersByTimeAsync(2_000);

    expect(startPart).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        countIn: undefined,
        handoff: true,
        originTime: 12.08,
        rhythms: [expect.objectContaining({ id: "rhythm-a" })],
      }),
    );

    await vi.advanceTimersByTimeAsync(4_080);

    expect(startPart).toHaveBeenNthCalledWith(
      3,
      expect.objectContaining({
        countIn: undefined,
        exercises: [expect.objectContaining({ id: "exercise-b" })],
        handoff: true,
        originTime: 16.08,
      }),
    );
    expect(coordinator.getSnapshot()).toMatchObject({
      activeIndex: 1,
      activeOccurrence: 3,
      activePartId: "part-b",
      completionPolicy: "loop",
      mode: "session-from-part",
      playing: true,
    });
    expect(stopPartPlayback).not.toHaveBeenCalled();
  });

  it("uses step tempos exclusively for mixed-tempo boundaries and committed pending state", async () => {
    const { coordinator, startPart, stopPartPlayback } = createHarness();
    const base = createPlan();
    const plan: PartSequencePlaybackPlan = {
      ...base,
      completionPolicy: "stop-at-end",
      tempoBpm: 300,
      tempoSignature: "mixed-tempo",
      parts: [
        {
          ...base.parts[0]!,
          rhythmRequests: base.parts[0]!.rhythmRequests.map((request) => ({
            ...request,
            tempoBpm: 120,
          })),
          tempoBpm: 120,
        },
        {
          ...base.parts[1]!,
          exerciseRequests: base.parts[1]!.exerciseRequests.map((request) => ({
            ...request,
            tempoBpm: 30,
          })),
          tempoBpm: 30,
        },
      ],
    };

    await coordinator.start(plan);
    expect(startPart).toHaveBeenLastCalledWith(
      expect.objectContaining({ tempoBpm: 120 }),
    );
    expect(coordinator.getSnapshot()).toMatchObject({ tempoBpm: 120 });

    await vi.advanceTimersByTimeAsync(2_000);
    expect(startPart).toHaveBeenLastCalledWith(
      expect.objectContaining({ originTime: 12.08, tempoBpm: 30 }),
    );
    expect(coordinator.getSnapshot()).toMatchObject({
      activePartId: "part-a",
      pendingPartId: "part-b",
      pendingTempoBpm: 30,
      tempoBpm: 120,
    });

    await vi.advanceTimersByTimeAsync(80);
    expect(coordinator.getSnapshot()).toMatchObject({
      activePartId: "part-b",
      cycleEndTime: 16.08,
      tempoBpm: 30,
    });
    expect(coordinator.getSnapshot().pendingTempoBpm).toBeUndefined();
    expect(stopPartPlayback).toHaveBeenCalledWith("part-sequence", {
      atTime: 16.08,
    });
  });

  it("registers the boundary before a short finite part ends", async () => {
    const { coordinator, stopPartPlayback } = createHarness();
    const basePlan = createPlan();
    const plan = {
      ...basePlan,
      completionPolicy: "stop-at-end" as const,
      parts: [{ ...basePlan.parts[0]!, durationBeats: 0.5 }],
    };

    await coordinator.start(plan);

    expect(stopPartPlayback).toHaveBeenCalledWith("part-sequence", {
      atTime: 10.58,
    });
    await vi.advanceTimersByTimeAsync(579);
    expect(coordinator.getSnapshot().playing).toBe(true);
    await vi.advanceTimersByTimeAsync(1);
    expect(coordinator.getSnapshot().playing).toBe(false);
  });

  it("registers a queued final Part boundary before its visual handoff", async () => {
    const { coordinator, stopPartPlayback } = createHarness();
    const basePlan = createPlan();
    const plan = {
      ...basePlan,
      completionPolicy: "stop-at-end" as const,
      parts: [basePlan.parts[0]!, { ...basePlan.parts[1]!, durationBeats: 1 }],
    };

    await coordinator.start(plan);
    await vi.advanceTimersByTimeAsync(2_830);

    expect(coordinator.getSnapshot()).toMatchObject({
      activeIndex: 0,
      pendingIndex: 1,
    });
    expect(stopPartPlayback).toHaveBeenCalledWith("part-sequence", {
      atTime: 15.08,
    });
  });

  it("keeps one parent-bar Rhythm running through a fractional Part handoff", async () => {
    const { coordinator, startPart } = createHarness();

    await coordinator.start(createSplitBarPlan());

    expect(startPart).toHaveBeenLastCalledWith(
      expect.objectContaining({
        exercises: [expect.objectContaining({ id: "exercise-a" })],
        preserveRhythms: false,
        rhythms: [expect.objectContaining({ id: "rhythm-bar" })],
        stopMissing: true,
      }),
    );

    await vi.advanceTimersByTimeAsync(2000);

    expect(startPart).toHaveBeenLastCalledWith(
      expect.objectContaining({
        exercises: [expect.objectContaining({ id: "exercise-b" })],
        handoff: true,
        originTime: 12.08,
        preserveRhythms: true,
        rhythms: [expect.objectContaining({ id: "rhythm-bar" })],
        stopMissing: true,
      }),
    );
  });

  it("skips an overdue handoff without rebasing the sequence timeline", async () => {
    const { advanceAudioClock, coordinator, startPart } = createHarness();

    await coordinator.start(createPlan());
    advanceAudioClock(2);
    await vi.advanceTimersToNextTimerAsync();

    expect(startPart).toHaveBeenLastCalledWith(
      expect.objectContaining({
        handoff: true,
        originTime: 16.08,
        preserveRhythms: false,
        rhythms: [expect.objectContaining({ id: "rhythm-a" })],
      }),
    );
    expect(coordinator.getSnapshot()).toMatchObject({
      activeIndex: 0,
      pendingIndex: 0,
      pendingPartId: "part-a",
    });

    await vi.advanceTimersByTimeAsync(1250);
    expect(coordinator.getSnapshot()).toMatchObject({
      activeIndex: 0,
      activePartId: "part-a",
      originTime: 16.08,
    });

    await vi.advanceTimersToNextTimerAsync();
    expect(startPart).toHaveBeenLastCalledWith(
      expect.objectContaining({
        handoff: true,
        originTime: 20.08,
      }),
    );
  });

  it("queues short Parts well ahead, and moves the screen as each one sounds", async () => {
    const { coordinator, startPart } = createHarness();

    await coordinator.start(createShortPartPlan());
    await vi.advanceTimersByTimeAsync(10);

    // Everything beginning in the next 1.25 seconds is already in the audio.
    expect(startPart.mock.calls.map(([request]) => request.originTime)).toEqual(
      [undefined, 10.38, 10.68, 10.98].map(
        (time) => time && expect.closeTo(time),
      ),
    );
    expect(coordinator.getSnapshot()).toMatchObject({
      activePartId: "part-a",
      pendingCount: 3,
      pendingPartId: "part-b",
    });

    await vi.advanceTimersByTimeAsync(380);
    expect(coordinator.getSnapshot()).toMatchObject({
      activePartId: "part-b",
      pendingPartId: "part-c",
    });
  });

  it("plays every short Part through a busy page, then shows the one sounding", async () => {
    const { advanceAudioClock, coordinator, startPart } = createHarness();

    await coordinator.start(createShortPartPlan());
    await vi.advanceTimersByTimeAsync(10);
    advanceAudioClock(0.7);
    await vi.advanceTimersByTimeAsync(400);

    const origins = startPart.mock.calls
      .slice(1)
      .map(([request]) => request.originTime!);
    origins.forEach((origin, index) =>
      expect(origin).toBeCloseTo(10.38 + index * 0.3),
    );
    expect(coordinator.getSnapshot().activePartId).toBe("part-d");
  });

  it("forgets every queued Part when stopped", async () => {
    const { coordinator, startPart } = createHarness();

    await coordinator.start(createShortPartPlan());
    await vi.advanceTimersByTimeAsync(10);
    const callCount = startPart.mock.calls.length;
    coordinator.stop();
    await vi.advanceTimersByTimeAsync(3000);

    expect(startPart).toHaveBeenCalledTimes(callCount);
    expect(coordinator.getSnapshot().playing).toBe(false);
  });

  it("replaces what was queued when edited, and waits for nothing", async () => {
    const { coordinator, startPart } = createHarness();
    const plan = createShortPartPlan();

    await coordinator.start(plan);
    await vi.advanceTimersByTimeAsync(10);
    const longPlan = {
      ...plan,
      parts: plan.parts.map((part) => ({ ...part, durationBeats: 4 })),
      updateSignature: "60:longer",
    };
    coordinator.updatePlan(longPlan);

    expect(coordinator.getSnapshot()).toMatchObject({
      activePartId: "part-a",
      pendingCount: 0,
      pendingIndex: undefined,
      pendingPartId: undefined,
    });
    await vi.advanceTimersByTimeAsync(3000);
    expect(startPart).toHaveBeenLastCalledWith(
      expect.objectContaining({ originTime: expect.closeTo(14.08) }),
    );
  });

  it("changes tempo from the short Part sounding at the change", async () => {
    const { coordinator, startPart } = createHarness();
    const plan = createShortPartPlan();

    await coordinator.start(plan);
    await vi.advanceTimersByTimeAsync(10);
    await coordinator.retimeCurrentPart(createTempoPlan(plan, 120));

    // The next beat falls at 11.08, inside the last of the four Parts.
    expect(startPart).toHaveBeenLastCalledWith(
      expect.objectContaining({ replacementTime: expect.closeTo(11.08) }),
    );
    await vi.advanceTimersByTimeAsync(1080);
    expect(coordinator.getSnapshot()).toMatchObject({
      activePartId: "part-d",
      tempoBpm: 120,
    });
  });

  it("recovers a delayed one-Part loop on its next absolute loop boundary", async () => {
    const { advanceAudioClock, coordinator, startPart } = createHarness();
    const splitPlan = createSplitBarPlan();
    const plan: PartSequencePlaybackPlan = {
      ...splitPlan,
      mode: "part-loop",
      partResetSignatures: [splitPlan.parts[0]!.resetSignature],
      parts: [{ ...splitPlan.parts[0]!, durationBeats: 4 }],
    };

    await coordinator.start(plan);
    advanceAudioClock(2);
    await vi.advanceTimersToNextTimerAsync();

    expect(startPart).toHaveBeenLastCalledWith(
      expect.objectContaining({
        exercises: [expect.objectContaining({ id: "exercise-a" })],
        handoff: true,
        originTime: 18.08,
        preserveRhythms: true,
        rhythms: [expect.objectContaining({ id: "rhythm-bar" })],
      }),
    );
  });

  it("recovers a delayed fractional bar at a full-bar boundary", async () => {
    const { advanceAudioClock, coordinator, startPart } = createHarness();

    await coordinator.start(createSplitBarPlan());
    advanceAudioClock(1.5);
    await vi.advanceTimersToNextTimerAsync();

    expect(startPart).toHaveBeenLastCalledWith(
      expect.objectContaining({
        exercises: [expect.objectContaining({ id: "exercise-a" })],
        handoff: true,
        originTime: 14.08,
        preserveRhythms: true,
        rhythms: [expect.objectContaining({ id: "rhythm-bar" })],
      }),
    );
  });

  it("stops sequence state and band playback when manual transport starts", async () => {
    const { coordinator, manualStart, stopPartPlayback } = createHarness();

    await coordinator.start(createPlan());

    manualStart();

    expect(coordinator.getSnapshot()).toEqual({
      partCount: 0,
      playing: false,
    });
    expect(stopPartPlayback).toHaveBeenCalledOnce();
  });

  it("stops band playback when a manual module stop takes over", async () => {
    const { coordinator, manualStop, stopPartPlayback } = createHarness();

    await coordinator.start(createPlan());

    manualStop();

    expect(coordinator.getSnapshot()).toEqual({
      partCount: 0,
      playing: false,
    });
    expect(stopPartPlayback).toHaveBeenCalledOnce();
  });

  it("ignores manual module stops when the band is idle", () => {
    const { manualStop, stopPartPlayback } = createHarness();

    manualStop();

    expect(stopPartPlayback).not.toHaveBeenCalled();
  });

  it("updates a continuing plan without restarting the current part", async () => {
    const { coordinator, startPart, updatePartLive } = createHarness();
    const nextPattern = {
      ...createRhythmPattern(),
      hits: [{ atTicks: 0, sampleId: "snare" as const }],
    };
    const nextPlan: PartSequencePlaybackPlan = {
      ...createPlan(),
      updateSignature: "60:update-next",
      parts: [
        {
          ...createPlan().parts[0]!,
          rhythmRequests: [
            {
              id: "rhythm-a",
              pattern: nextPattern,
              tempoBpm: 60,
            },
          ],
          updateSignature: "part-a-update-next",
        },
        createPlan().parts[1]!,
      ],
    };

    await coordinator.start(createPlan());
    const updated = coordinator.updatePlan(nextPlan);

    expect(updated).toBe(true);
    expect(startPart).toHaveBeenCalledOnce();
    expect(updatePartLive).toHaveBeenCalledWith(
      expect.objectContaining({
        rhythms: [
          expect.objectContaining({
            id: "rhythm-a",
            pattern: nextPattern,
          }),
        ],
      }),
    );

    await vi.advanceTimersByTimeAsync(4000);

    expect(startPart).toHaveBeenLastCalledWith(
      expect.objectContaining({
        handoff: true,
        originTime: 14.08,
      }),
    );
  });

  it("updates a future Part without touching live playback", async () => {
    const { coordinator, startPart, updatePartLive } = createHarness();
    const currentPlan = createPlan();
    const futureExercise = {
      ...currentPlan.parts[1]!.exerciseRequests[0]!,
      events: [
        {
          durationBeats: 1,
          midi: 72,
          offsetBeats: 0,
          stepIndex: 0,
        },
      ],
    };
    const nextFuturePart = {
      ...currentPlan.parts[1]!,
      exerciseRequests: [futureExercise],
      resetSignature: "part-b-reset-next",
      updateSignature: "part-b-update-next",
    };
    const nextPlan: PartSequencePlaybackPlan = {
      ...currentPlan,
      contentSignature: "content-next",
      partResetSignatures: [
        currentPlan.parts[0]!.resetSignature,
        nextFuturePart.resetSignature,
      ],
      parts: [currentPlan.parts[0]!, nextFuturePart],
      signature: "60:content-next",
      updateSignature: "60:update-next",
    };

    await coordinator.start(currentPlan);

    expect(coordinator.updatePlan(nextPlan)).toBe(true);
    expect(updatePartLive).not.toHaveBeenCalled();
    expect(startPart).toHaveBeenCalledOnce();

    await vi.advanceTimersByTimeAsync(4000);

    expect(startPart).toHaveBeenLastCalledWith(
      expect.objectContaining({
        exercises: [
          expect.objectContaining({
            events: [expect.objectContaining({ midi: 72 })],
          }),
        ],
        handoff: true,
      }),
    );
  });

  it("restarts active content on the next quarter-note boundary", async () => {
    const { advanceAudioClock, coordinator, startPart } = createHarness();
    const currentPlan = createPlan();
    const nextPlan: PartSequencePlaybackPlan = {
      ...currentPlan,
      contentSignature: "content-next",
      partResetSignatures: ["part-a-reset-next", "part-b-reset"],
      parts: [
        {
          ...currentPlan.parts[0]!,
          resetSignature: "part-a-reset-next",
          updateSignature: "part-a-update-next",
        },
        currentPlan.parts[1]!,
      ],
      signature: "60:content-next",
      updateSignature: "60:update-next",
    };

    await coordinator.start(currentPlan);
    advanceAudioClock(1.2);
    await coordinator.restartCurrentPart(nextPlan);

    expect(startPart).toHaveBeenLastCalledWith(
      expect.objectContaining({
        handoff: true,
        originTime: 12.08,
        replacementTime: 12.08,
      }),
    );
    expect(coordinator.getSnapshot()).toMatchObject({
      activeIndex: 0,
      pendingIndex: 0,
      pendingKind: "restart",
    });
  });

  it("applies tempo on the next outgoing beat instead of the Part boundary", async () => {
    const { advanceAudioClock, coordinator, startPart } = createHarness();
    const currentPlan = createPlan();
    const nextPlan = createTempoPlan(currentPlan, 120);

    await coordinator.start(currentPlan);
    advanceAudioClock(1.2);
    await coordinator.retimeCurrentPart(nextPlan);

    expect(startPart).toHaveBeenLastCalledWith(
      expect.objectContaining({
        handoff: true,
        originTime: 12.08,
        replacementTime: 12.08,
        tempoBpm: 120,
      }),
    );
  });

  it("preempts a queued Part handoff when tempo changes", async () => {
    const { coordinator, startPart } = createHarness();
    const currentPlan = createPlan();

    await coordinator.start(currentPlan);
    await vi.advanceTimersByTimeAsync(2_830);
    expect(coordinator.getSnapshot()).toMatchObject({
      activeIndex: 0,
      pendingIndex: 1,
      pendingKind: "handoff",
    });

    await coordinator.retimeCurrentPart(createTempoPlan(currentPlan, 120));

    expect(startPart).toHaveBeenLastCalledWith(
      expect.objectContaining({
        handoff: true,
        originTime: 13.08,
        replacementTime: 13.08,
        tempoBpm: 120,
      }),
    );
  });

  it("keeps an active count-in when Part content changes", async () => {
    const { advanceAudioClock, coordinator, startPart } = createHarness({
      includeCountInInOrigin: true,
    });
    const currentPlan = {
      ...createPlan(),
      countIn: { durationBeats: 4, pulses: 4 },
    };
    const nextPlan: PartSequencePlaybackPlan = {
      ...currentPlan,
      partResetSignatures: ["part-a-reset-next", "part-b-reset"],
      parts: [
        {
          ...currentPlan.parts[0]!,
          resetSignature: "part-a-reset-next",
          updateSignature: "part-a-update-next",
        },
        currentPlan.parts[1]!,
      ],
      updateSignature: "60:update-next",
    };

    await coordinator.start(currentPlan);
    advanceAudioClock(1);
    await coordinator.restartCurrentPart(nextPlan);

    expect(startPart).toHaveBeenLastCalledWith(
      expect.objectContaining({
        countIn: undefined,
        handoff: true,
        originTime: 14.08,
        replacementTime: 14.08,
      }),
    );
  });

  it("restarts a complete count-in at the new tempo on its next pulse", async () => {
    const { advanceAudioClock, coordinator, startPart } = createHarness({
      includeCountInInOrigin: true,
    });
    const currentPlan = {
      ...createPlan(),
      countIn: { durationBeats: 4, pulses: 4 },
    };

    await coordinator.start(currentPlan);
    advanceAudioClock(1);
    await coordinator.retimeCurrentPart(createTempoPlan(currentPlan, 120));

    expect(startPart).toHaveBeenLastCalledWith(
      expect.objectContaining({
        countIn: { durationBeats: 4, pulses: 4 },
        handoff: false,
        originTime: 13.08,
        replacementTime: 11.08,
        tempoBpm: 120,
      }),
    );
  });

  it("ignores stale starts after the sequence is stopped", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const deferred = createDeferred<{ originTime: number; started: boolean }>();
    const transport = {
      getCurrentTime: () => 10,
      startPart: vi.fn(() => deferred.promise),
      stopPartPlayback: vi.fn(),
      subscribeToManualControl: () => () => undefined,
      updatePartLive: vi.fn(),
    } as unknown as BeatTransportCoordinator;
    const coordinator = new PartSequenceCoordinator(transport);
    const start = coordinator.start(createPlan());

    coordinator.stop({ stopPlayback: false });
    deferred.resolve({ originTime: 10.08, started: true });

    await expect(start).resolves.toBe(false);
    expect(coordinator.getSnapshot()).toEqual({
      partCount: 0,
      playing: false,
    });
  });

  it("stops partial playback when the current Part cannot start atomically", async () => {
    vi.useFakeTimers();
    const stopPartPlayback = vi.fn();
    const transport = {
      getCurrentTime: () => 10,
      startPart: vi.fn(async () => ({ originTime: 10.08, started: false })),
      stopPartPlayback,
      subscribeToManualControl: () => () => undefined,
      updatePartLive: vi.fn(),
    } as unknown as BeatTransportCoordinator;
    const coordinator = new PartSequenceCoordinator(transport);

    await expect(coordinator.start(createPlan())).resolves.toBe(false);

    expect(stopPartPlayback).toHaveBeenCalledOnce();
    expect(coordinator.getSnapshot()).toEqual({
      partCount: 0,
      playing: false,
    });
  });
});
