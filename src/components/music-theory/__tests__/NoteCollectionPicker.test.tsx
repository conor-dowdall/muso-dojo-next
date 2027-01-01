// @vitest-environment jsdom

import {
  chordCollectionKeys,
  groupedNoteCollections,
  type NoteCollectionKey,
} from "@musodojo/music-theory-data";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NoteCollectionPicker } from "../NoteCollectionPicker";

afterEach(cleanup);

const user = userEvent.setup();
const press = (name: string) =>
  user.click(screen.getByRole("button", { name }));

/** Presses everything in view but the two views themselves. */
async function collectChoices(onChange: ReturnType<typeof vi.fn>) {
  onChange.mockClear();
  const choices = screen.getAllByRole("button").slice(2);
  for (const choice of choices) await user.click(choice);
  await waitFor(() => expect(onChange).toHaveBeenCalledTimes(choices.length));
  return onChange.mock.calls.map(([key]) => key as NoteCollectionKey);
}

describe("NoteCollectionPicker", () => {
  it("has every chord and scale of the package once, in two views", async () => {
    const onChange = vi.fn();
    render(<NoteCollectionPicker value="major" onChange={onChange} />);

    const chords = await collectChoices(onChange);
    await press("Scales");
    await screen.findByText("Diatonic Modes");
    const scales = await collectChoices(onChange);

    expect(chords.slice(0, 3)).toEqual(["major", "minor", "dominant7"]);
    expect([...chords].sort()).toEqual([...chordCollectionKeys].sort());
    expect([...chords, ...scales].sort()).toEqual(
      Object.values(groupedNoteCollections).flatMap(Object.keys).sort(),
    );
  });

  it("opens where the current choice is", () => {
    render(<NoteCollectionPicker value="dorian" onChange={vi.fn()} />);

    expect(
      screen.getByRole("button", { name: "Scales", pressed: true }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: /^Dorian/, pressed: true }),
    ).toBeTruthy();
  });
});
