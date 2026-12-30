import { PART_DURATION_CHART_BAR_UNITS } from "@/utils/music-part/partDuration";
import { describe, expect, it } from "vitest";
import { getPartLeadSheetSummary } from "@/utils/music-part/partLeadSheet";
import {
  type AuthoredChordProgressionConfig,
  type MusicPartConfig,
} from "@/types/session";
import { createDefaultSessionBackingBandConfig } from "@/utils/session/sessionBackingBand";

function createPart(patch: Partial<MusicPartConfig> = {}): MusicPartConfig {
  return {
    id: "part",
    rootNote: "C",
    noteCollectionKey: "major",
    modules: [],
    ...patch,
  };
}

describe("getPartLeadSheetSummary", () => {
  const authoredProgression = {
    kind: "chord-progression" as const,
    noteCollectionKey: "major" as const,
    progressionInstanceId: "progression-1",
    source: {
      kind: "built-in" as const,
      progressionKey: "oneFourOneFive" as const,
    },
    romanSymbol: "I" as const,
    rootNote: "C" as const,
    tonalCenter: "C" as const,
  } satisfies AuthoredChordProgressionConfig;

  it("shows authored Roman analysis while harmonic identity still matches", () => {
    const summary = getPartLeadSheetSummary(
      createPart({ authoredProgression, durationInBars: 0.5 }),
    );

    expect(summary.romanAnalysis).toBe("I");
    expect(summary.accessibleLabel).toContain("Roman numeral I");
  });

  it("hides stale Roman analysis after a harmonic edit", () => {
    const changedRoot = getPartLeadSheetSummary(
      createPart({ authoredProgression, rootNote: "D" }),
    );
    const changedCollection = getPartLeadSheetSummary(
      createPart({ authoredProgression, noteCollectionKey: "minor" }),
    );

    expect(changedRoot).not.toHaveProperty("romanAnalysis");
    expect(changedCollection).not.toHaveProperty("romanAnalysis");
  });

  it("keeps theoretical Roman analysis for its practical root spelling", () => {
    const summary = getPartLeadSheetSummary(
      createPart({
        rootNote: "G",
        noteCollectionKey: "diminished7",
        authoredProgression: {
          ...authoredProgression,
          noteCollectionKey: "diminished7",
          romanSymbol: "♯iv°7",
          rootNote: "F𝄪",
          tonalCenter: "C♯",
        },
      }),
    );

    expect(summary.identityLabel).toBe("G°7");
    expect(summary.romanAnalysis).toBe("♯iv°7");
  });

  it("gives a half-bar Part half the width, under its bar's time signature", () => {
    const summary = getPartLeadSheetSummary(
      createPart({ durationInBars: 0.5 }),
    );

    expect(summary).toMatchObject({
      chartSpanUnits: PART_DURATION_CHART_BAR_UNITS / 2,
      identityLabel: "C",
      isPartialBar: true,
      meterLabel: "4/4",
    });
    expect(summary).not.toHaveProperty("durationLabel");
  });

  it("uses a full chart span for ordinary Parts", () => {
    expect(getPartLeadSheetSummary(createPart())).toMatchObject({
      chartSpanUnits: PART_DURATION_CHART_BAR_UNITS,
      isPartialBar: false,
    });
  });

  it("keeps Chart metadata to the time signature for Session Swing", () => {
    const summary = getPartLeadSheetSummary(
      createPart({
        automaticRhythm: { style: "swing" },
        band: {
          backingNotes: { mode: "session" },
          rhythm: { mode: "session" },
        },
      }),
    );

    expect(summary.meterLabel).toBe("4/4");
    expect(summary).not.toHaveProperty("lengthLabel");
    expect(summary.meterDetail).toContain("Swing Session rhythm");
  });

  it("describes a disabled Session Rhythm as no band rhythm", () => {
    const backingBand = createDefaultSessionBackingBandConfig();
    const summary = getPartLeadSheetSummary(createPart(), {
      ...backingBand,
      rhythm: { ...backingBand.rhythm, mode: "off" },
    });

    expect(summary.meterDetail).toContain("No band rhythm");
    expect(summary.meterDetail).not.toContain("Session rhythm");
  });
});
