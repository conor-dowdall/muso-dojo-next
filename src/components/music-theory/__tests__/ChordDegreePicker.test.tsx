// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  customChordProgressionFlatDegrees,
  customChordProgressionSharpDegrees,
} from "@/utils/music-theory/customChordProgressions";
import { ChordDegreePicker } from "../ChordDegreePicker";

afterEach(cleanup);

describe("ChordDegreePicker", () => {
  it("has every flat and sharp degree once, each in its step's column", () => {
    render(
      <ChordDegreePicker
        chordCollectionKey="minor7"
        value="♭7"
        onChange={vi.fn()}
      />,
    );
    const tiles = screen.getAllByRole("button").map((button) => ({
      column: button.style.gridColumn,
      name: button.getAttribute("aria-label")!,
    }));
    const degrees = tiles.map(({ name }) => name.split(" ")[1]!);

    expect(degrees.join(" ")).toBe(
      "♯1 ♯2 ♯4 ♯5 ♯6 1 2 3 4 5 6 7 ♭2 ♭3 ♭5 ♭6 ♭7",
    );
    expect(new Set(degrees)).toEqual(
      new Set([
        ...customChordProgressionFlatDegrees,
        ...customChordProgressionSharpDegrees,
      ]),
    );
    expect(
      tiles.every(({ column, name }) => name.includes(`${column} (`)),
    ).toBe(true);

    // It reads the same as the chord in its bar.
    const chosen = screen.getByRole("button", { pressed: true });
    expect(chosen.textContent).toBe("♭7♭viim7");
    expect(chosen.getAttribute("aria-label")).toBe("Use ♭7 (♭viim7)");
  });
});
