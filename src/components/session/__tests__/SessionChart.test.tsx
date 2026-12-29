import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { type MusicPartConfig } from "@/types/session";
import { createDefaultSessionBackingBandConfig } from "@/utils/session/sessionBackingBand";
import { SessionChart } from "../SessionView";

function createPart(id: string, beats: number): MusicPartConfig {
  return {
    ...(beats === 4 ? {} : { barMeter: { beats, beatUnit: 4 } }),
    id,
    modules: [],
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
      [...bar.matchAll(/<span[^>]*>([\d/]+)<\/span>/g)].map(
        ([, label]) => label,
      ),
    );
}

describe("SessionChart", () => {
  it("shows a time signature only where it changes", () => {
    expect(getBarLabels([4, 4, 3, 3, 4])).toEqual([
      ["1", "4/4"],
      ["2"],
      ["3", "3/4"],
      ["4"],
      ["5", "4/4"],
    ]);
  });
});
