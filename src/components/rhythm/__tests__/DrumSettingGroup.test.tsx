// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { type RhythmMeter } from "@/data/rhythmPresets";
import { type BandRhythmConfig } from "@/types/session";
import { getRhythmStarterRecipe } from "../rhythmRecipeControls";
import { DrumSettingGroup } from "../DrumSettingGroup";

const FOUR_FOUR: RhythmMeter = { beats: 4, beatUnit: 4 };
const SIX_EIGHT: RhythmMeter = { beats: 6, beatUnit: 8 };
const swing: BandRhythmConfig = {
  mode: "custom",
  selection: { recipe: getRhythmStarterRecipe("swing"), source: "recipe" },
};

const getButton = (name: string) => screen.getByRole("button", { name });
const getSettings = () =>
  screen.queryByRole("region", { name: "Custom Drums settings" });
const isPressed = (name: string) => getButton(name).ariaPressed;

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

function Drums({
  initial,
  meter = FOUR_FOUR,
}: {
  initial: BandRhythmConfig;
  meter?: RhythmMeter;
}) {
  const [rhythm, setRhythm] = useState(initial);
  return (
    <DrumSettingGroup meter={meter} rhythm={rhythm} onChange={setRhythm} />
  );
}

afterEach(cleanup);

describe("DrumSettingGroup", () => {
  it("names the feel in use, whose finer settings open from Custom", async () => {
    render(<Drums initial={swing} />);
    expect(isPressed("Swing")).toBe("true");
    expect(getSettings()).toBeNull();

    await userEvent.click(getButton("Custom"));
    await waitFor(() => expect(isPressed("Custom")).toBe("true"));
    expect(isPressed("Swing")).toBe("false");
    expect(getSettings()).not.toBeNull();

    await userEvent.click(getButton("Shuffle"));
    await waitFor(() => expect(isPressed("Shuffle")).toBe("true"));
    expect(getSettings()).toBeNull();
  });

  it("stays on Custom while its settings happen to match a feel", async () => {
    render(
      <Drums
        initial={{
          mode: "custom",
          selection: {
            recipe: { ...getRhythmStarterRecipe("straight"), groove: "pulse" },
            source: "recipe",
          },
        }}
      />,
    );
    await userEvent.click(getButton("Foundation. Current: Pulse"));
    await userEvent.click(
      await screen.findByRole("button", {
        name: "Use kick and snare kit foundation",
      }),
    );
    await screen.findByRole("button", { name: "Foundation. Current: Kit" });

    expect(isPressed("Custom")).toBe("true");
    expect(getSettings()).not.toBeNull();
  });

  it("offers the feels only where the beat is a quarter note", async () => {
    render(<Drums initial={swing} meter={SIX_EIGHT} />);
    expect(isPressed("Custom")).toBe("true");
    expect(getButton("Swing").matches(":disabled")).toBe(true);
    expect(getButton("Band Chooses").matches(":disabled")).toBe(false);
    expect(getButton("Off").matches(":disabled")).toBe(false);
  });

  it("starts Custom from a Section's own Session while it follows the song", async () => {
    const onChange = vi.fn();
    render(
      <DrumSettingGroup
        customStart={swing}
        isInherited
        meter={FOUR_FOUR}
        rhythm={{ ...swing, mode: "automatic" }}
        onChange={onChange}
      />,
    );
    expect(isPressed("Band Chooses")).toBe("false");

    await userEvent.click(getButton("Custom"));
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(swing));
  });
});
