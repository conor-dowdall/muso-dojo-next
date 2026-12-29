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
      looper: { audioPresetId: "piano", enabled: false, octaveOffset: 2 },
      meter: { beats: 6, beatUnit: 8 },
      rhythm: { mode: "custom", selection: DEFAULT_RHYTHM_SELECTION },
    };

    expect(normalizeSessionBackingBandConfig(backingBand)).toEqual(backingBand);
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
