import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ArrangementSectionTile } from "@/components/arrangement/ArrangementSectionTile";
import {
  getArrangementEndingSummary,
  getArrangementFinish,
  getSectionPass,
} from "@/components/arrangement/arrangementSectionPresentation";

function renderTile(
  overrides: Partial<Parameters<typeof ArrangementSectionTile>[0]> = {},
) {
  return renderToStaticMarkup(
    <ArrangementSectionTile
      current={false}
      entry={{ id: "entry", playCount: 2, sectionId: "section" }}
      entryIndex={1}
      playbackActive={false}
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

  it("keeps its play count while playing, and announces the pass", () => {
    const markup = renderTile({
      current: true,
      pass: { current: 1, total: 2 },
      playbackActive: true,
    });

    expect(markup).toContain(">×2<");
    expect(markup).not.toContain("1/2");
    expect(markup).toContain("play 1 of 2");
  });

  it("notes only what the Section has of its own", () => {
    expect(renderTile()).not.toContain("in C");

    const markup = renderTile({
      entry: {
        id: "entry",
        keyOverride: "A",
        meterOverride: { beats: 3, beatUnit: 4 },
        playCount: 1,
        sectionId: "section",
      },
    });
    expect(markup).toContain(">A<");
    expect(markup).toContain(">3/4<");
    expect(markup).toContain("in A, in 3/4");
  });

  it("reports selection when stopped and playback options when playing", () => {
    expect(renderTile({ selected: true })).toContain('aria-pressed="true"');

    const playing = renderTile({ playbackActive: true, selected: true });
    expect(playing).not.toContain("aria-pressed");
    expect(playing).toContain('aria-haspopup="dialog"');
    expect(playing).toContain("opens playback options");
  });
});

describe("Arrangement Section presentation", () => {
  it("counts passes only through a repeating Section", () => {
    expect(getSectionPass(1, 3)).toEqual({ current: 2, total: 3 });
    expect(getSectionPass(0, 1)).toBeUndefined();
    expect(getSectionPass(undefined, 3)).toBeUndefined();
  });

  it("describes the Ending only when the song will play it", () => {
    const ending = {
      audioPresetId: "acoustic-bass",
      octaveOffset: -1,
      rootNote: "C",
    } as const;

    const song = { entries: [], sections: [] };

    expect(getArrangementFinish({ ending, playbackMode: "once" })).toBe(
      "ending",
    );
    expect(getArrangementFinish({ ending, playbackMode: "loop" })).toBe(
      "repeat",
    );
    expect(getArrangementFinish({ playbackMode: "once" })).toBe("none");
    expect(
      getArrangementEndingSummary({
        key: "C",
        ...song,
        ending,
        playbackMode: "once",
      }),
    ).toEqual({ lengthSeconds: 5, noteLabel: "C2" });
    expect(
      getArrangementEndingSummary({
        key: "C",
        ...song,
        ending,
        playbackMode: "loop",
      }),
    ).toBeUndefined();
  });
});
