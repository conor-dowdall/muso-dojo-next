import { describe, expect, it } from "vitest";
import { type MusicPartConfig } from "@/types/session";
import { DEFAULT_RHYTHM_SELECTION } from "@/utils/rhythm/rhythmConfig";
import {
  getBandChoosesRhythmSummary,
  getSessionBandCoverageSummary,
} from "../backingBandSummaries";

type TestMusicPart = MusicPartConfig & {
  band: NonNullable<MusicPartConfig["band"]>;
};

function createPart(id: string, style: "standard" | "swing"): TestMusicPart {
  return {
    automaticRhythm: { style },
    band: {
      backingNotes: { mode: "session" },
      rhythm: { mode: "session" },
    },
    id,
    modules: [],
    noteCollectionKey: "major",
    rootNote: "C",
  };
}

describe("backing band summaries", () => {
  it("summarizes Band Chooses without claiming a fixed meter", () => {
    expect(
      getBandChoosesRhythmSummary([
        createPart("straight", "standard"),
        createPart("swing", "swing"),
      ]),
    ).toBe("Kit • Hi-Hat or Ride • 2 per Beat or Swing Eighths");
  });

  it("only summarizes Parts routed to the Session Band", () => {
    const localRhythmPart = createPart("local", "swing");
    localRhythmPart.modules = [
      { id: "rhythm", rhythm: DEFAULT_RHYTHM_SELECTION, type: "rhythm" },
    ];
    localRhythmPart.band = {
      backingNotes: { mode: "session" },
      rhythm: { mode: "module", moduleId: "rhythm" },
    };

    expect(
      getBandChoosesRhythmSummary([
        createPart("session", "standard"),
        localRhythmPart,
      ]),
    ).toBe("Kit • Hi-Hat • 2 per Beat");
  });

  describe("Session Band coverage", () => {
    it("summarizes mixed Rhythm sources and omits zero counts", () => {
      const sessionPart = createPart("session", "standard");
      const secondSessionPart = createPart("second-session", "standard");
      const localPart = createPart("local", "swing");
      const offPart = createPart("off", "standard");
      localPart.modules = [
        {
          id: "local-rhythm",
          rhythm: DEFAULT_RHYTHM_SELECTION,
          type: "rhythm",
        },
      ];
      localPart.band.rhythm = {
        mode: "module",
        moduleId: "local-rhythm",
      };
      offPart.band.rhythm = { mode: "off" };

      expect(
        getSessionBandCoverageSummary(
          [sessionPart, secondSessionPart, localPart, offPart],
          "rhythm",
        ),
      ).toBe("Used by 2 of 4 Parts • 1 local Rhythm • 1 Rhythm Off");
    });
  });
});
