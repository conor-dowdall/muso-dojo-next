import { afterEach, describe, expect, it, vi } from "vitest";
import {
  RhythmPlaybackCoordinator,
  type RhythmPlaybackAudioEngine,
  type RhythmPlaybackRequest,
} from "@/audio/rhythmPlaybackCoordinator";
import { RHYTHM_PPQ, type RhythmPattern } from "@/data/rhythmPresets";
import { type LookaheadScheduler } from "@/audio/lookaheadScheduler";
import { type PlaybackGroupHandle } from "@/audio/types";

function createPattern(sampleId: "kick" | "snare" = "kick"): RhythmPattern {
  return {
    cycleTicks: RHYTHM_PPQ * 4,
    hits: [{ atTicks: 0, sampleId }],
    ppq: RHYTHM_PPQ,
  };
}

function createRequest(
  id: string,
  settings: Partial<RhythmPlaybackRequest> = {},
): RhythmPlaybackRequest {
  return { id, pattern: createPattern(), tempoBpm: 60, ...settings };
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
  const schedulers: LookaheadScheduler[] = [];
  const audioEngine: RhythmPlaybackAudioEngine = {
    cancelPlaybackGroup,
    createPlaybackGroup: () => `group-${groupIndex++}` as PlaybackGroupHandle,
    getCurrentTime: () => currentTime,
    prime,
    schedulePercussionHit: vi.fn(() => true),
    subscribeToStopAll: (listener) => {
      stopAllListener = listener;
      return () => undefined;
    },
  };
  const coordinator = new RhythmPlaybackCoordinator(audioEngine, () => {
    const scheduler = createScheduler();
    schedulers.push(scheduler);
    return scheduler;
  });

  return {
    cancelPlaybackGroup,
    coordinator,
    schedulers,
    setCurrentTime: (value: number) => {
      currentTime = value;
    },
    stopAll: () => stopAllListener(),
  };
}

describe("RhythmPlaybackCoordinator", () => {
  afterEach(() => vi.useRealTimers());

  it("retires the previous Rhythm when another starts", async () => {
    vi.useFakeTimers();
    const { cancelPlaybackGroup, coordinator, schedulers } = createHarness();
    await coordinator.start(createRequest("a"));
    await coordinator.start(createRequest("b"));

    expect(cancelPlaybackGroup).toHaveBeenCalledWith("group-0", {
      atTime: 10.08,
    });
    expect(schedulers[0]?.stop).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(100);
    expect(Object.keys(coordinator.getSnapshot().playbacks)).toEqual(["b"]);
    expect(schedulers[0]?.stop).toHaveBeenCalledOnce();
  });

  it("does not let a stale stop affect the current Rhythm", async () => {
    vi.useFakeTimers();
    const { coordinator } = createHarness();
    await coordinator.start(createRequest("a"));
    await coordinator.start(createRequest("b"));
    await vi.advanceTimersByTimeAsync(100);

    coordinator.stop("a");

    expect(coordinator.getSnapshot().playbacks.a).toBeUndefined();
    expect(coordinator.getSnapshot().playbacks.b).toBeDefined();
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
    });
    expect(coordinator.getSnapshot().playbacks.a?.originTime).toBe(12);
  });

  it("restarts the current Rhythm when its pattern changes", async () => {
    const { cancelPlaybackGroup, coordinator } = createHarness();
    await coordinator.start(createRequest("a"));

    expect(coordinator.setPattern("a", createPattern("snare"))).toBe(true);
    await Promise.resolve();

    expect(cancelPlaybackGroup).toHaveBeenCalledWith("group-0", {
      atTime: 10.08,
    });
  });

  it("keeps the current Rhythm when a fresh pattern object is equivalent", async () => {
    const { cancelPlaybackGroup, coordinator, schedulers } = createHarness();
    await coordinator.start(createRequest("a"));

    expect(coordinator.setPattern("a", createPattern())).toBe(false);
    await Promise.resolve();

    expect(cancelPlaybackGroup).not.toHaveBeenCalled();
    expect(schedulers).toHaveLength(1);
  });

  it("cancels a pending Rhythm when it is stopped before preparation", async () => {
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

  it("schedules a future stop on the audio clock", async () => {
    vi.useFakeTimers();
    const { cancelPlaybackGroup, coordinator, schedulers } = createHarness();
    await coordinator.start(createRequest("a"));

    coordinator.stop("a", { atTime: 12 });
    expect(cancelPlaybackGroup).toHaveBeenCalledWith("group-0", { atTime: 12 });
    expect(schedulers[0]?.stop).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(2_000);
    expect(schedulers[0]?.stop).toHaveBeenCalledOnce();
    expect(coordinator.getSnapshot().playbacks.a).toBeUndefined();
  });

  it("applies an explicit release to a scheduled Rhythm boundary", async () => {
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
    const { coordinator, schedulers } = createHarness();
    await coordinator.start(createRequest("a"));
    await coordinator.start(createRequest("a", { tempoBpm: 120 }));

    await vi.advanceTimersByTimeAsync(100);

    expect(coordinator.getSnapshot().playbacks.a).toBeDefined();
    expect(schedulers[0]?.stop).toHaveBeenCalledOnce();
    expect(schedulers[1]?.stop).not.toHaveBeenCalled();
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

  it("resets all Rhythms when the engine stops all audio", async () => {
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
