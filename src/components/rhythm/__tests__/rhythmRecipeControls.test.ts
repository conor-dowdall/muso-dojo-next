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
import { adaptRhythmToBeat } from "@/utils/rhythm/barMeter";

const straight = getRhythmStarterRecipe("straight");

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

  it("offers only what that many beats can play", () => {
    const getGrooves = (beats: number) =>
      rhythmGrooveChoices
        .filter(({ groove }) =>
          isRhythmGrooveChoiceAvailable(straight, beats, groove),
        )
        .map(({ text }) => text);
    const getPatterns = (beats: number, recipe = straight) =>
      rhythmTimekeeperSubdivisionChoices
        .filter((choice) =>
          isRhythmTimekeeperSubdivisionChoiceAvailable(recipe, beats, choice),
        )
        .map(({ text }) => text);

    expect(getGrooves(4)).toEqual(["Pulse", "Kit", "Drive"]);
    expect(getGrooves(1)).toEqual(["Pulse", "Drive"]);
    // A 6/8 bar offers every pattern too, once its drums suit its beat.
    [straight, adaptRhythmToBeat(straight, { beats: 6, beatUnit: 8 })].forEach(
      (recipe) =>
        expect(getPatterns(2, recipe)).toHaveLength(
          rhythmTimekeeperSubdivisionChoices.length,
        ),
    );
    expect(getPatterns(4, getRhythmStarterRecipe("country"))).toEqual(
      expect.not.arrayContaining(["Sw", "Shf"]),
    );
    expect(
      getPatterns(4, getRecipeWithTimekeeper(straight, { feel: "off" })),
    ).toEqual([]);
  });
});
