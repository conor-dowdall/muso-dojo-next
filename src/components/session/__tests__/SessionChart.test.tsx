import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { type MusicPartConfig } from "@/types/session";
import { DEFAULT_RHYTHM_SELECTION } from "@/utils/rhythm/rhythmConfig";
import { createDefaultSessionBackingBandConfig } from "@/utils/session/sessionBackingBand";
import { SessionChart } from "../SessionView";

function createPart(id: string, beats: number): MusicPartConfig {
  return {
    band: {
      backingNotes: { mode: "session" },
      rhythm: { mode: "module", moduleId: `${id}-rhythm` },
    },
    durationInBars: 1,
    id,
    modules: [
      {
        id: `${id}-rhythm`,
        rhythm: {
          recipe: { ...DEFAULT_RHYTHM_SELECTION.recipe, beats },
          source: "recipe",
        },
        type: "rhythm",
      },
    ],
    noteCollectionKey: "major",
    rootNote: "C",
  };
}

/** Each bar's visible labels, in reading order, without its chords. */
function getBarLabels(beats: readonly number[]) {
  const markup = renderToStaticMarkup(
    <SessionChart
      ariaLabel="Chart"
      backingBand={createDefaultSessionBackingBandConfig()}
      parts={beats.map((count, index) => createPart(`part-${index}`, count))}
      playbackActive={false}
    />,
  );

  return markup
    .split("<li")
    .slice(1)
    .map((bar) =>
      [...bar.matchAll(/<span[^>]*>([\d×]+)<\/span>/g)].map(
        ([, label]) => label,
      ),
    );
}

describe("SessionChart", () => {
  it("stacks a time signature only where it changes", () => {
    expect(getBarLabels([4, 4, 3, 3, 4])).toEqual([
      ["01", "4", "4"],
      ["02"],
      ["03", "3", "4"],
      ["04"],
      ["05", "4", "4"],
    ]);
  });

  it("marks a box that stands for several bars apart from its time signature", () => {
    expect(getBarLabels([3, 6])).toEqual([
      ["01", "3", "4"],
      ["02", "×2"],
    ]);
  });
});
