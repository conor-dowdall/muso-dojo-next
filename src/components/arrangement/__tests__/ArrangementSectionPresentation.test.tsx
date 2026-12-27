import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ArrangementSectionTile } from "@/components/arrangement/ArrangementSectionTile";
import {
  formatSectionPlayProgress,
  formatSourceNotice,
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
  it("shows the Session title without a section mark or play count", () => {
    const markup = renderTile();

    expect(markup).toContain(">Chorus<");
    expect(markup).not.toContain("§");
    expect(markup).not.toContain("×2");
    expect(markup).toContain('aria-label="Section 2, Chorus, plays 2 times"');
  });

  it("marks only the sounding Section as current", () => {
    const current = renderTile({ current: true, playbackActive: true });
    const upcoming = renderTile({ playbackActive: true, upcoming: true });

    expect(current).toContain('aria-current="step"');
    expect(current).toContain('data-active="true"');
    expect(upcoming).toContain('data-upcoming="true"');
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

describe("Arrangement Section presentation", () => {
  it("shows play progress only while a Section repeats", () => {
    const progress = { isEnding: false, playCount: 3, playIndex: 1 };

    expect(formatSectionPlayProgress(progress)).toBe("Play 2 of 3");
    expect(
      formatSectionPlayProgress({ ...progress, isEnding: true }),
    ).toBeUndefined();
    expect(
      formatSectionPlayProgress({ ...progress, playCount: 1, playIndex: 0 }),
    ).toBeUndefined();
    expect(
      formatSectionPlayProgress({ ...progress, playIndex: 3 }),
    ).toBeUndefined();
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
  });
});
