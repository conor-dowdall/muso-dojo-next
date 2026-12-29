import { describe, expect, it } from "vitest";
import { normalizeRhythmRecipe } from "@/utils/rhythm/rhythmConfig";
import {
  getRecipeWithGroove,
  getRecipeWithGrouping,
  getRecipeWithTimekeeper,
  getRhythmStarterChoiceForRecipe,
  getRhythmStarterRecipe,
  isRhythmGrooveChoiceAvailable,
  isRhythmTimekeeperSubdivisionChoiceAvailable,
  rhythmGrooveChoices,
  rhythmStarterChoices,
  rhythmTimekeeperSubdivisionChoices,
} from "@/components/rhythm/rhythmRecipeControls";
import { type RhythmMeter } from "@/data/rhythmPresets";

const straight = getRhythmStarterRecipe("straight");
const fourFour = { beats: 4, beatUnit: 4 } as const;

describe("rhythmRecipeControls", () => {
  it("names presets for their feel and recognizes each one again", () => {
    expect(rhythmStarterChoices.map(({ label }) => label)).toEqual([
      "Straight",
      "Offbeat Snare",
      "Swing",
      "Shuffle",
      "Triplets",
    ]);
    rhythmStarterChoices.forEach((choice) => {
      const recipe = getRhythmStarterRecipe(choice.id);

      expect(normalizeRhythmRecipe(recipe)).toStrictEqual(recipe);
      expect(getRhythmStarterChoiceForRecipe(recipe)).toBe(choice);
      expect(
        getRhythmStarterChoiceForRecipe(getRecipeWithGrouping(recipe, "2+1")),
      ).toBe(choice);
    });
    expect(
      getRhythmStarterChoiceForRecipe(getRecipeWithGroove(straight, "pulse")),
    ).toBeUndefined();
  });

  it("normalizes incompatible groove and feel combinations through shared mutators", () => {
    const swing = getRhythmStarterRecipe("swing");
    const drive = getRecipeWithGroove(swing, "bluegrass");

    for (const recipe of [
      drive,
      getRecipeWithTimekeeper(drive, {
        feel: "swing",
        subdivision: "2-per-beat",
      }),
    ]) {
      expect(recipe).toMatchObject({
        groove: "bluegrass",
        timekeeper: { feel: "straight", subdivision: "2-per-beat" },
      });
    }
  });

  it("offers only what a bar can play", () => {
    const getGrooves = (meter: RhythmMeter) =>
      rhythmGrooveChoices
        .filter(({ groove }) =>
          isRhythmGrooveChoiceAvailable(straight, meter, groove),
        )
        .map(({ text }) => text);
    const getPatterns = (meter: RhythmMeter, recipe = straight) =>
      rhythmTimekeeperSubdivisionChoices
        .filter((choice) =>
          isRhythmTimekeeperSubdivisionChoiceAvailable(recipe, meter, choice),
        )
        .map(({ text }) => text);

    expect(getGrooves(fourFour)).toEqual(["Pulse", "Kit", "Drive"]);
    expect(getGrooves({ beats: 6, beatUnit: 8 })).toEqual(["Pulse", "Kit"]);
    expect(getPatterns(fourFour)).toHaveLength(
      rhythmTimekeeperSubdivisionChoices.length,
    );
    expect(getPatterns(fourFour, getRhythmStarterRecipe("country"))).toEqual(
      expect.not.arrayContaining(["Sw", "Shf"]),
    );
    expect(getPatterns({ beats: 6, beatUnit: 8 })).toEqual(["3"]);
    expect(
      getPatterns(fourFour, getRecipeWithTimekeeper(straight, { feel: "off" })),
    ).toEqual([]);
  });
});
