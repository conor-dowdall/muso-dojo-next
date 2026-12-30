// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CustomChordProgressionEditor } from "@/components/music-theory/CustomChordProgressionEditor";
import {
  type SavedChordProgression,
  type SavedChordProgressionInput,
} from "@/types/custom-chord-progression";

const fourFour = { beats: 4, beatUnit: 4 } as const;
const threeFour = { beats: 3, beatUnit: 4 } as const;
const saved: SavedChordProgression = {
  barMeters: [fourFour, fourFour],
  barPlacements: ["beat", "beat"],
  id: "saved",
  name: "Bridge",
  progression: {
    chords: [
      { chordCollectionKey: "major", degree: "1", durationInBars: 1 },
      { chordCollectionKey: "major", degree: "5", durationInBars: 1 },
    ],
  },
};

beforeEach(() => {
  // jsdom has neither of these.
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
  Element.prototype.scrollIntoView = vi.fn();
  Object.defineProperty(window, "scheduler", {
    configurable: true,
    value: { yield: () => Promise.resolve() },
  });
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(window, "scheduler");
});

function openEditor(progression?: SavedChordProgression) {
  const onClose = vi.fn();
  const onSave = vi.fn<(input: SavedChordProgressionInput) => void>();
  render(
    <CustomChordProgressionEditor
      initialName={progression?.name ?? "My Progression"}
      initialProgression={progression}
      isNameAvailable={(name) => name !== "Taken"}
      isOpen
      onClose={onClose}
      onSave={onSave}
    />,
  );
  const user = userEvent.setup();
  return {
    choose: async (name: string | RegExp) =>
      user.click(await screen.findByRole("button", { name })),
    onClose,
    onSave,
    user,
  };
}

const getSaveButton = () =>
  screen.getByRole<HTMLButtonElement>("button", { name: "Save progression" });

describe("CustomChordProgressionEditor", () => {
  it("shows every chord in the chosen type, then adds the one picked", async () => {
    const { choose, onSave } = openEditor();
    const getChords = () =>
      [...screen.getByRole("group", { name: "Chord" }).children].map((button) =>
        button.getAttribute("aria-label"),
      );

    await choose("Use Minor chord");
    await choose("Use 6 (vi)");
    await choose("Add a chord on beat 3 of bar 1");
    // A type alone adds nothing yet.
    await choose("Use Dominant 7 chord");
    await screen.findByRole("button", { name: "Use 5 (V7)" });
    expect(getChords()).toHaveLength(12);
    expect(getChords().every((name) => name?.endsWith("7)"))).toBe(true);
    screen.getByRole("button", { name: "Add a chord on beat 3 of bar 1" });
    await choose("Use ♭7 (♭VII7)");
    await screen.findByRole("button", {
      name: "Edit ♭VII7 on beat 3 of bar 1",
    });
    await choose("Use Major 6 chord");
    await screen.findByRole("button", {
      name: "Edit ♭VII6 on beat 3 of bar 1",
    });
    await choose("Save progression");

    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith({
        barMeters: [fourFour],
        barPlacements: ["beat"],
        name: "My Progression",
        progression: {
          chords: [
            { chordCollectionKey: "minor", degree: "6", durationInBars: 0.5 },
            { chordCollectionKey: "major6", degree: "♭7", durationInBars: 0.5 },
          ],
        },
      }),
    );
  });

  it("gives a removed chord's beats back to the one before it", async () => {
    const { choose } = openEditor();

    await choose("Add a chord on beat 2 of bar 1");
    await choose("Use 4 (IV)");
    await choose("Remove Chord");
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Remove Chord" })).toBeNull(),
    );
    screen.getByRole("button", { name: "Add a chord on beat 2 of bar 1" });
  });

  it("respells an altered chord without changing its type", async () => {
    const { choose } = openEditor();

    await choose("Use ♭7 (♭VII)");
    await choose("Use sharps");
    await screen.findByRole("button", { name: "Edit ♯VI on beat 1 of bar 1" });
  });

  it("carries a time signature on to new bars, or to all of them", async () => {
    const { choose, onSave } = openEditor(saved);

    await choose("Time signature for bar 2. Current: 4/4");
    await choose("3/4");
    await choose("Add Bar");
    await screen.findByRole("button", {
      name: "Time signature for bar 3. Current: 3/4",
    });
    await choose("Time signature for bar 3. Current: 3/4");
    await choose("Use for All Bars");
    await screen.findByRole("button", {
      name: "Time signature for bar 1. Current: 3/4",
    });
    await choose("Save progression");

    await waitFor(() =>
      expect(onSave.mock.lastCall?.[0].barMeters).toEqual([
        threeFour,
        threeFour,
        threeFour,
      ]),
    );
  });

  it("offers longer and shorter places, and marks the beats", async () => {
    const { choose, onSave } = openEditor(saved);
    const getPlaces = () =>
      [...screen.getByRole("group", { name: "Chords in bar 1" }).children].map(
        (place) => place.textContent,
      );
    const expectPlaces = (places: string) =>
      waitFor(() => expect(getPlaces().join(" ")).toBe(places));

    await expectPlaces("1I / / /");
    await choose("Time signature for bar 1. Current: 4/4");
    await choose("½ Beats");
    await expectPlaces("1I · / · / · / ·");
    await choose("⅓ Beats");
    await expectPlaces("1I · · / · · / · · / · ·");
    await choose("¼ Beats");
    await expectPlaces("1I · · · / · · · / · · · / · · ·");
    // Eighth notes are felt in groups, and never divided.
    await choose("7/8");
    await expectPlaces("1I · · · / · ·");
    expect(
      screen.getByRole<HTMLButtonElement>("button", { name: "½ Beats" })
        .disabled,
    ).toBe(true);
    await choose("Bars");
    await expectPlaces("1I");
    await choose("Use for All Bars");
    await choose("Save progression");

    await waitFor(() =>
      expect(onSave.mock.lastCall?.[0].barPlacements).toEqual(["bar", "bar"]),
    );
  });

  it("saves only a real change, under a name that is free", async () => {
    const { onSave, user } = openEditor(saved);
    const nameField = screen.getByLabelText("Progression Name");

    expect(getSaveButton().disabled).toBe(true);
    await user.clear(nameField);
    await user.type(nameField, "Taken{Enter}");
    screen.getByText("That name is already in use.");
    await user.click(getSaveButton());
    await waitFor(() => expect(document.activeElement).toBe(nameField));
    expect(onSave).not.toHaveBeenCalled();

    await user.clear(nameField);
    await user.type(nameField, "Chorus");
    await user.click(getSaveButton());
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith({
        barMeters: saved.barMeters,
        barPlacements: saved.barPlacements,
        name: "Chorus",
        progression: saved.progression,
      }),
    );
  });

  it("asks before closing on unsaved changes", async () => {
    const { choose, onClose } = openEditor(saved);

    await choose("Remove bar 2");
    await choose("Close dialog");
    expect(onClose).not.toHaveBeenCalled();
    await choose("Keep Editing");
    await choose("Close dialog");
    await choose("Close dialog");
    expect(onClose).not.toHaveBeenCalled();
    await choose("Close dialog");
    await choose("Discard changes");
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  });

  it("closes at once when nothing has changed", async () => {
    const { choose, onClose } = openEditor(saved);

    await choose("Close dialog");
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  });
});
