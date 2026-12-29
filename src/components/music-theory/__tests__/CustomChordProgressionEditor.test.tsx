// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CustomChordProgressionEditor } from "@/components/music-theory/CustomChordProgressionEditor";

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(window, "scheduler");
});

const progression = {
  chords: [
    {
      chordCollectionKey: "major",
      degree: "1",
      durationInBars: 1,
    },
  ],
} as const;

describe("CustomChordProgressionEditor", () => {
  it("saves a change of chord places even when no chord uses them", async () => {
    const onSave = vi.fn(() => true);
    const user = userEvent.setup();
    Object.defineProperty(window, "scheduler", {
      configurable: true,
      value: { yield: () => Promise.resolve() },
    });
    render(
      <CustomChordProgressionEditor
        initialEditingGridPositionCount={6}
        initialName="My Changes"
        initialProgression={progression}
        onSave={onSave}
      />,
    );

    const saveButton = screen.getByRole("button", {
      name: "Save progression",
    });
    expect(saveButton.hasAttribute("disabled")).toBe(true);

    await user.click(
      screen.getByRole("button", {
        name: "Chord Places per Bar. Current: 6",
      }),
    );
    await user.click(
      await screen.findByRole("button", {
        name: "Use 7 chord places per bar",
      }),
    );

    await waitFor(() =>
      expect(saveButton.hasAttribute("disabled")).toBe(false),
    );
    await user.click(saveButton);

    expect(onSave).toHaveBeenCalledWith(
      "My Changes",
      progression,
      7,
      undefined,
    );
  });

  it("gives a bar its own time signature with a position for every beat", async () => {
    const onSave = vi.fn(() => true);
    const user = userEvent.setup();
    render(
      <CustomChordProgressionEditor
        initialName="Bridge"
        initialProgression={progression}
        onSave={onSave}
      />,
    );

    expect(
      screen.queryByRole("button", { name: /^Time signature for bar 1/ }),
    ).toBeNull();
    await user.click(
      screen.getByRole("button", {
        name: "Time Signature. Current: Same Throughout",
      }),
    );
    await user.click(
      await screen.findByRole("button", { name: /^Changes Between Bars/ }),
    );
    await user.click(
      await screen.findByRole("button", {
        name: "Time signature for bar 1. Current: Same as Session",
      }),
    );
    await user.click(await screen.findByRole("button", { name: "7/8" }));

    await waitFor(() =>
      expect(
        screen.getByRole("group", { name: "Chords in bar 1" }).children,
      ).toHaveLength(7),
    );

    await user.click(screen.getByRole("button", { name: "Duplicate bar 1" }));
    await screen.findByRole("region", { name: "Bar 2" });
    await user.click(screen.getAllByRole("button", { name: "Add Bar" })[0]!);
    await screen.findByRole("region", { name: "Bar 3" });
    await user.click(screen.getByRole("button", { name: "Save progression" }));

    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith("Bridge", expect.anything(), 4, [
        { beats: 7, beatUnit: 8 },
        { beats: 7, beatUnit: 8 },
        null,
      ]),
    );
  });

  it("clears time signatures when they are the same throughout", async () => {
    const onSave = vi.fn(() => true);
    const user = userEvent.setup();
    render(
      <CustomChordProgressionEditor
        initialBarMeters={[{ beats: 7, beatUnit: 8 }]}
        initialName="Bridge"
        initialProgression={progression}
        onSave={onSave}
      />,
    );

    await user.click(
      screen.getByRole("button", {
        name: "Time Signature. Current: Changes Between Bars",
      }),
    );
    await user.click(
      await screen.findByRole("button", { name: /^Same Throughout/ }),
    );
    await waitFor(() =>
      expect(
        screen.getByRole("group", { name: "Chords in bar 1" }).children,
      ).toHaveLength(4),
    );
    await user.click(screen.getByRole("button", { name: "Save progression" }));

    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith("Bridge", progression, 4, undefined),
    );
  });
});
