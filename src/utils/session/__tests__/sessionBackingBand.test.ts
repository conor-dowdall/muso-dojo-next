import { describe, expect, it } from "vitest";
import { DEFAULT_RHYTHM_SELECTION } from "@/utils/rhythm/rhythmConfig";
import {
  createDefaultSessionBackingBandConfig,
  normalizeSessionBackingBandConfig,
} from "@/utils/session/sessionBackingBand";

describe("Session Backing Band", () => {
  it("keeps valid settings", () => {
    const backingBand = {
      countInBars: 3,
      looper: {
        audioPresetId: "piano",
        enabled: false,
        octaveOffset: 2,
        pattern: "strong-beats",
      },
      meter: { beats: 6, beatUnit: 8 },
      rhythm: { mode: "custom", selection: DEFAULT_RHYTHM_SELECTION },
    };

    expect(normalizeSessionBackingBandConfig(backingBand)).toEqual(backingBand);
  });

  it("plays every beat in Sessions saved before patterns, or with a bad one", () => {
    const looper = { audioPresetId: "piano", enabled: true, octaveOffset: 0 };

    [looper, { ...looper, pattern: "walking" }].forEach((saved) =>
      expect(
        normalizeSessionBackingBandConfig({ looper: saved }).looper,
      ).toEqual({ ...looper, pattern: "every-beat" }),
    );
  });

  it("starts in 4/4 with one bar of count-in", () => {
    const defaults = createDefaultSessionBackingBandConfig();

    expect(defaults).toMatchObject({
      countInBars: 1,
      meter: { beats: 4, beatUnit: 4 },
    });
    expect(
      normalizeSessionBackingBandConfig({
        countInBars: 9,
        meter: { beats: 11, beatUnit: 8 },
      }),
    ).toEqual(defaults);
  });
});
