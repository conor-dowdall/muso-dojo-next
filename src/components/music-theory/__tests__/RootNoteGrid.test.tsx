// @vitest-environment jsdom

import { rootNotes } from "@musodojo/music-theory-data";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RootNoteGrid } from "../RootNoteGrid";

afterEach(cleanup);

describe("RootNoteGrid", () => {
  it("has every root note, in a column for each letter", () => {
    render(
      <RootNoteGrid ariaLabel="Root Note" value="C♭" onChange={vi.fn()} />,
    );
    const names = screen
      .getAllByRole("button")
      .map(({ textContent }) => textContent!);

    expect(names.join(" ")).toBe(
      "C♯ D♯ E♯ F♯ G♯ A♯ B♯ C D E F G A B C♭ D♭ E♭ F♭ G♭ A♭ B♭",
    );
    expect([...names].sort()).toEqual([...rootNotes].sort());
    expect(screen.getByRole("button", { pressed: true }).textContent).toBe(
      "C♭",
    );
  });
});
