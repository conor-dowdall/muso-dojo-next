import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ArrangementPlayAlong } from "@/components/arrangement/ArrangementPlayAlong";
import { ArrangementSectionTile } from "@/components/arrangement/ArrangementSectionTile";
import {
  formatSourceNotice,
  getArrangementEndingNoteLabel,
  getArrangementFinish,
  getSectionPass,
  getSectionSourceStatusLabel,
} from "@/components/arrangement/arrangementSectionPresentation";

function renderTile(
  overrides: Partial<Parameters<typeof ArrangementSectionTile>[0]> = {},
) {
  return renderToStaticMarkup(
    <ArrangementSectionTile
      current={false}
      entryIndex={1}
      playbackActive={false}
      playCount={2}
      selected={false}
      title="Chorus"
      upcoming={false}
      onOpenPlayback={() => undefined}
      onSelect={() => undefined}
      {...overrides}
    />,
  );
}

describe("Arrangement Section tile", () => {
  it("shows the Session title, and a count only when it repeats", () => {
    const markup = renderTile();

    expect(markup).toContain(">Chorus<");
    expect(markup).not.toContain("§");
    expect(markup).toContain(">×2<");
    expect(renderTile({ playCount: 1 })).not.toContain("×1");
    expect(markup).toContain('aria-label="Section 2, Chorus, plays 2 times"');
  });

  it("marks only the sounding Section as current", () => {
    const current = renderTile({ current: true, playbackActive: true });
    const upcoming = renderTile({ playbackActive: true, upcoming: true });

    expect(current).toContain('aria-current="step"');
    expect(current).toContain('data-active="true"');
    expect(current).toContain("currently playing");
    expect(current).not.toContain("data-upcoming");
    expect(upcoming).toContain('data-upcoming="true"');
    expect(upcoming).toContain("up next chart displayed");
    expect(upcoming).not.toContain("aria-current");
    expect(upcoming).not.toContain("data-active");
  });

  it("reports selection when stopped and playback options when playing", () => {
    expect(renderTile({ selected: true })).toContain('aria-pressed="true"');

    const playing = renderTile({ playbackActive: true, selected: true });
    expect(playing).not.toContain("aria-pressed");
    expect(playing).toContain('aria-haspopup="dialog"');
    expect(playing).toContain("opens playback options");
  });

  it("shows when the source Session has moved on", () => {
    expect(renderTile({ statusLabel: "Changed" })).toContain(">Changed<");
  });
});

describe("Arrangement play along", () => {
  const renderPlayAlong = (pass?: { current: number; total: number }) =>
    renderToStaticMarkup(
      <ArrangementPlayAlong
        isLooping={false}
        isUpcoming={false}
        pass={pass}
        showStop={false}
        title="Chorus"
        onStop={() => undefined}
      />,
    );

  it("announces the pass only through a repeating Section", () => {
    expect(renderPlayAlong({ current: 2, total: 3 })).toContain(
      'aria-label="Chorus. Play 2 of 3"',
    );
    expect(renderPlayAlong()).toContain('aria-label="Chorus"');
  });
});

describe("Arrangement Section presentation", () => {
  it("counts passes only through a repeating Section", () => {
    expect(getSectionPass(1, 3)).toEqual({ current: 2, total: 3 });
    expect(getSectionPass(0, 1)).toBeUndefined();
    expect(getSectionPass(undefined, 3)).toBeUndefined();
  });

  it("maps source states to the labels shown on tiles", () => {
    expect(getSectionSourceStatusLabel("current")).toBeUndefined();
    expect(getSectionSourceStatusLabel("changed")).toBe("Changed");
    expect(getSectionSourceStatusLabel("empty")).toBe("Changed");
    expect(getSectionSourceStatusLabel("unavailable")).toBe("Unavailable");
  });

  it("summarizes source changes and stays empty when there are none", () => {
    expect(formatSourceNotice({ unavailableCount: 0, updateCount: 0 })).toBe(
      "",
    );
    expect(formatSourceNotice({ unavailableCount: 1, updateCount: 2 })).toBe(
      "2 Section updates available • 1 Section cannot currently be updated",
    );
    expect(formatSourceNotice({ unavailableCount: 0, updateCount: 2 })).toBe(
      "2 Section updates available",
    );
    expect(formatSourceNotice({ unavailableCount: 1, updateCount: 0 })).toBe(
      "1 Section cannot currently be updated",
    );
  });

  it("names the final note only when the song will play it", () => {
    const ending = {
      audioPresetId: "acoustic-bass",
      octaveOffset: -1,
      rootNote: "C",
    } as const;

    expect(getArrangementFinish({ ending, playbackMode: "once" })).toBe(
      "ending",
    );
    expect(getArrangementFinish({ ending, playbackMode: "loop" })).toBe(
      "repeat",
    );
    expect(getArrangementFinish({ playbackMode: "once" })).toBe("none");
    expect(
      getArrangementEndingNoteLabel({ ending, playbackMode: "once" }),
    ).toMatch(/^C\d$/);
    expect(
      getArrangementEndingNoteLabel({ ending, playbackMode: "loop" }),
    ).toBeUndefined();
  });
});
