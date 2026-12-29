import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ExercisePlaybackCoordinator,
  isExercisePlaybackActive,
  type ExercisePlaybackAudioEngine,
  type ExercisePlaybackEvent,
  type ExercisePlaybackRequest,
} from "@/audio/exercisePlaybackCoordinator";
import {
  type LookaheadScheduler,
  type LookaheadSchedulerOptions,
} from "@/audio/lookaheadScheduler";
import { type PlaybackGroupHandle } from "@/audio/types";

function createRequest(
  id: string,
  settings: Partial<ExercisePlaybackRequest> = {},
): ExercisePlaybackRequest {
  return {
    countInBeats: 0,
    events: [
      {
        durationBeats: 1,
        midi: 60,
        offsetBeats: 0,
        stepIndex: 0,
      },
    ],
    id,
    metronomeEnabled: false,
    presetId: "piano",
    tempoBpm: 60,
    ...settings,
  };
}

function createScheduler() {
  return {
    isRunning: vi.fn(() => true),
    start: vi.fn(),
    stop: vi.fn(),
  } satisfies LookaheadScheduler;
}

function createDeferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((nextResolve) => {
    resolve = nextResolve;
  });
  return { promise, resolve };
}

function createHarness(prime: () => Promise<boolean> = async () => true) {
  let currentTime = 10;
  let groupIndex = 0;
  let stopAllListener: () => void = () => undefined;
  const cancelPlaybackGroup = vi.fn();
  const scheduleNote = vi.fn();
  const noteSchedulers: LookaheadScheduler[] = [];
  const noteSchedulerOptions: LookaheadSchedulerOptions<ExercisePlaybackEvent>[] =
    [];
  const metronomeSchedulers: LookaheadScheduler[] = [];
  const metronomeSchedulerOptions: LookaheadSchedulerOptions<true>[] = [];
  const audioEngine: ExercisePlaybackAudioEngine = {
    cancelPlaybackGroup,
    createPlaybackGroup: () => `group-${groupIndex++}` as PlaybackGroupHandle,
    getCurrentTime: () => currentTime,
    prime,
    scheduleMetronomeClick: vi.fn(() => true),
    scheduleNote,
    subscribeToStopAll: (listener) => {
      stopAllListener = listener;
      return () => undefined;
    },
  };
  const coordinator = new ExercisePlaybackCoordinator(
    audioEngine,
    (options) => {
      noteSchedulerOptions.push(options);
      const scheduler = createScheduler();
      noteSchedulers.push(scheduler);
      return scheduler;
    },
    (options) => {
      metronomeSchedulerOptions.push(options);
      const scheduler = createScheduler();
      metronomeSchedulers.push(scheduler);
      return scheduler;
    },
  );

  return {
    cancelPlaybackGroup,
    coordinator,
    metronomeSchedulerOptions,
    metronomeSchedulers,
    noteSchedulerOptions,
    noteSchedulers,
    scheduleNote,
    setCurrentTime: (value: number) => {
      currentTime = value;
    },
    stopAll: () => stopAllListener(),
  };
}

describe("ExercisePlaybackCoordinator", () => {
  afterEach(() => vi.useRealTimers());

  it("treats pending playback as active only for the matching Looper", () => {
    const snapshot = {
      events: [],
      pendingId: "pending",
      pendingIds: ["pending"],
      playbacks: {},
      playing: false,
    };

    expect(isExercisePlaybackActive(snapshot, "pending")).toBe(true);
    expect(isExercisePlaybackActive(snapshot, "other")).toBe(false);
  });

  it("honors event-specific note sustain and velocity", async () => {
    const { coordinator, noteSchedulerOptions, scheduleNote } = createHarness();
    await coordinator.start(
      createRequest("ending", {
        events: [
          {
            durationBeats: 2,
            gateRatio: 1,
            midi: 48,
            offsetBeats: 0,
            stepIndex: 0,
            sustainTailSeconds: 1.4,
            velocity: 0.72,
          },
        ],
      }),
    );

    const options = noteSchedulerOptions[0]!;
    options.onSchedule(options.events[0]!, 10.08, 0, 0);

    expect(scheduleNote).toHaveBeenCalledWith(
      expect.objectContaining({
        durationSeconds: 3.4,
        midiNote: 48,
        velocity: 0.72,
      }),
    );
  });

  it("retires the previous Looper when another starts", async () => {
    vi.useFakeTimers();
    const { cancelPlaybackGroup, coordinator, noteSchedulers } =
      createHarness();

    await coordinator.start(createRequest("a"));
    await coordinator.start(createRequest("b"));

    expect(cancelPlaybackGroup).toHaveBeenCalledWith("group-0", {
      atTime: 10.08,
      releaseSeconds: 0.08,
    });
    expect(noteSchedulers[0]?.stop).not.toHaveBeenCalled();
    expect(noteSchedulers[1]?.start).toHaveBeenCalledWith(10.08);

    await vi.advanceTimersByTimeAsync(100);
    expect(Object.keys(coordinator.getSnapshot().playbacks)).toEqual(["b"]);
    expect(noteSchedulers[0]?.stop).toHaveBeenCalledOnce();
  });

  it("does not let a stale stop affect the current Looper", async () => {
    vi.useFakeTimers();
    const { coordinator } = createHarness();
    await coordinator.start(createRequest("a"));
    await coordinator.start(createRequest("b"));
    await vi.advanceTimersByTimeAsync(100);

    coordinator.stop("a");

    expect(coordinator.getSnapshot().playbacks.a).toBeUndefined();
    expect(coordinator.getSnapshot().playbacks.b).toBeDefined();
  });

  it("replaces the current request when the same Looper restarts", async () => {
    vi.useFakeTimers();
    const { cancelPlaybackGroup, coordinator } = createHarness();
    await coordinator.start(createRequest("a"));
    await coordinator.start(createRequest("a", { presetId: "bowed-strings" }));

    expect(cancelPlaybackGroup).toHaveBeenCalledWith("group-0", {
      atTime: 10.08,
      releaseSeconds: 0.08,
    });
    expect(coordinator.getActiveRequest("a")?.presetId).toBe("bowed-strings");
  });

  it("can retire queued playback before a later replacement origin", async () => {
    const { cancelPlaybackGroup, coordinator, setCurrentTime } =
      createHarness();
    await coordinator.start(createRequest("a"));
    setCurrentTime(10.2);

    await coordinator.start(createRequest("a", { tempoBpm: 120 }), {
      handoff: true,
      originTime: 12,
      replacementTime: 11,
    });

    expect(cancelPlaybackGroup).toHaveBeenCalledWith("group-0", {
      atTime: 11,
      releaseSeconds: 0.08,
    });
    expect(coordinator.getSnapshot().playbacks.a?.originTime).toBe(12);
  });

  it("keeps the outgoing visual step active until a same-Looper handoff", async () => {
    vi.useFakeTimers();
    const { coordinator, setCurrentTime } = createHarness();
    const request = createRequest("a", {
      events: [
        {
          durationBeats: 0.5,
          midi: 60,
          offsetBeats: 0,
          stepIndex: 0,
        },
        {
          durationBeats: 0.5,
          midi: 62,
          offsetBeats: 0.5,
          stepIndex: 1,
        },
      ],
    });

    await coordinator.start(request);
    setCurrentTime(10.7);
    await coordinator.start(request, {
      handoff: true,
      originTime: 11.08,
      owner: "part-sequence",
    });

    expect(coordinator.getActiveStepIndex(10.9, "a")).toBe(1);
    expect(coordinator.getActiveStepIndex(11.08, "a")).toBe(0);
  });

  it("stops the previous Looper when a replacement count-in begins", async () => {
    const { cancelPlaybackGroup, coordinator } = createHarness();
    await coordinator.start(createRequest("a"));
    await coordinator.start(createRequest("b", { countInBeats: 4 }));

    expect(cancelPlaybackGroup).toHaveBeenCalledWith("group-0", {
      atTime: 10.08,
      releaseSeconds: 0.08,
    });
    expect(coordinator.getSnapshot().playbacks.b?.originTime).toBe(14.08);
  });

  it("cancels a pending Looper when a newer Looper starts", async () => {
    const ready = createDeferred<boolean>();
    const { coordinator } = createHarness(() => ready.promise);
    const first = coordinator.start(createRequest("first"));
    const second = coordinator.start(createRequest("second"));

    ready.resolve(true);

    await expect(first).resolves.toBe(false);
    await expect(second).resolves.toBe(true);
    expect(coordinator.getSnapshot().pendingIds).toEqual([]);
    expect(coordinator.getSnapshot().playbacks.second).toBeDefined();
  });

  it("cancels a pending Looper when it is stopped before preparation", async () => {
    const ready = createDeferred<boolean>();
    const { coordinator } = createHarness(() => ready.promise);
    const start = coordinator.start(createRequest("a"));

    coordinator.stop("a");
    ready.resolve(true);

    await expect(start).resolves.toBe(false);
    expect(coordinator.getSnapshot()).toMatchObject({
      pendingIds: [],
      playbacks: {},
      playing: false,
    });
  });

  it("clears pending state when audio preparation is unavailable", async () => {
    const { coordinator } = createHarness(async () => false);

    await expect(coordinator.start(createRequest("a"))).resolves.toBe(false);
    expect(coordinator.getSnapshot()).toMatchObject({
      pendingIds: [],
      playbacks: {},
      playing: false,
    });
  });

  it("recovers pending state when audio preparation rejects", async () => {
    const { coordinator } = createHarness(async () => {
      throw new Error("preparation failed");
    });

    await expect(coordinator.start(createRequest("a"))).resolves.toBe(false);
    expect(coordinator.getSnapshot()).toMatchObject({
      pendingIds: [],
      playbacks: {},
      playing: false,
    });
  });

  it("schedules a precise future stop on the audio clock", async () => {
    vi.useFakeTimers();
    const { cancelPlaybackGroup, coordinator, noteSchedulers } =
      createHarness();
    await coordinator.start(createRequest("a"));

    coordinator.stop("a", { atTime: 12 });
    expect(cancelPlaybackGroup).toHaveBeenCalledWith("group-0", { atTime: 12 });
    expect(noteSchedulers[0]?.stop).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(2_000);
    expect(noteSchedulers[0]?.stop).toHaveBeenCalledOnce();
    expect(coordinator.getSnapshot().playbacks.a).toBeUndefined();
  });

  it("keeps a scheduled Looper active through an explicit release", async () => {
    vi.useFakeTimers();
    const { cancelPlaybackGroup, coordinator } = createHarness();
    await coordinator.start(createRequest("ending"));

    coordinator.stop("ending", {
      atTime: 12,
      releaseSeconds: 1.4,
      retainActiveThroughRelease: true,
    });
    expect(cancelPlaybackGroup).toHaveBeenCalledWith("group-0", {
      atTime: 12,
      releaseSeconds: 1.4,
    });

    await vi.advanceTimersByTimeAsync(2_000);
    expect(coordinator.getSnapshot().playbacks.ending).toBeDefined();
    await vi.advanceTimersByTimeAsync(1_400);
    expect(coordinator.getSnapshot().playbacks.ending).toBeUndefined();
  });

  it("does not let a scheduled retirement finish a replacement with the same id", async () => {
    vi.useFakeTimers();
    const { coordinator, noteSchedulers } = createHarness();
    await coordinator.start(createRequest("a"));
    await coordinator.start(createRequest("a", { tempoBpm: 120 }));

    await vi.advanceTimersByTimeAsync(100);

    expect(coordinator.getSnapshot().playbacks.a).toBeDefined();
    expect(noteSchedulers[0]?.stop).toHaveBeenCalledOnce();
    expect(noteSchedulers[1]?.stop).not.toHaveBeenCalled();
  });

  it("counts in and clicks the beat its bar is felt in", async () => {
    const { coordinator, metronomeSchedulerOptions } = createHarness();
    await coordinator.start(
      createRequest("seven-eight", {
        beatLength: 0.5,
        countInBeats: 4,
        metronomeEnabled: true,
      }),
    );

    expect(metronomeSchedulerOptions[0]?.events[0]?.duration).toBe(0.5);
    const { countInStartTime, originTime } =
      coordinator.getSnapshot().playbacks["seven-eight"]!;
    expect(originTime - countInStartTime).toBeCloseTo(2);
  });

  it("hands the metronome lane to the replacement Looper", async () => {
    vi.useFakeTimers();
    const { coordinator, metronomeSchedulers } = createHarness();
    await coordinator.start(createRequest("a", { metronomeEnabled: true }));
    await coordinator.start(createRequest("b", { metronomeEnabled: true }));

    expect(metronomeSchedulers).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(100);
    expect(metronomeSchedulers).toHaveLength(2);
    expect(metronomeSchedulers[1]?.start).toHaveBeenCalledWith(10.08);
  });

  it("silences what is still sounding when stopped before its replacement begins", async () => {
    vi.useFakeTimers();
    const { cancelPlaybackGroup, coordinator } = createHarness();
    await coordinator.start(createRequest("a"));
    await coordinator.start(createRequest("a"), {
      handoff: true,
      originTime: 11,
    });
    cancelPlaybackGroup.mockClear();

    coordinator.stop("a");

    expect(cancelPlaybackGroup.mock.calls.map(([group]) => group)).toEqual([
      "group-0",
      "group-1",
    ]);
  });

  it("never lets a later stop postpone an earlier one", async () => {
    vi.useFakeTimers();
    const { cancelPlaybackGroup, coordinator } = createHarness();
    await coordinator.start(createRequest("a"));
    coordinator.stop("a", { atTime: 11 });
    coordinator.stop("a", { atTime: 12 });

    expect(cancelPlaybackGroup).toHaveBeenCalledOnce();
    expect(cancelPlaybackGroup).toHaveBeenCalledWith("group-0", {
      atTime: 11,
    });
  });

  it("resets every active Looper when the engine stops all audio", async () => {
    const { coordinator, stopAll } = createHarness();
    await coordinator.start(createRequest("a"));
    await coordinator.start(createRequest("b"));

    stopAll();

    expect(coordinator.getSnapshot()).toMatchObject({
      pendingIds: [],
      playbacks: {},
      playing: false,
    });
  });
});
