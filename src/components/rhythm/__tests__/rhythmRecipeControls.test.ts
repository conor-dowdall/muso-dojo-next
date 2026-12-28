import { describe, expect, it } from "vitest";
import { getRhythmTheoryReadout } from "@/data/rhythmPresets";
import { normalizeRhythmRecipe } from "@/utils/rhythm/rhythmConfig";
import {
  getRecipeWithBeatCount,
  getRecipeWithBeatCountConstraint,
  getRecipeWithGroove,
  getRecipeWithTimekeeper,
  getAdjacentCompatibleRhythmBeatCount,
  getCompatibleRhythmBeatCounts,
  getRhythmStarterChoiceForRecipe,
  getRhythmStarterRecipe,
  isRhythmBeatCountCompatible,
  isRhythmGrooveChoiceAvailable,
  isRhythmStarterChoiceAvailable,
  isRhythmTimekeeperSubdivisionChoiceAvailable,
  rhythmStarterChoices,
  rhythmTimekeeperSubdivisionChoices,
} from "@/components/rhythm/rhythmRecipeControls";

describe("rhythmRecipeControls", () => {
  it("keeps every common rhythm starter normalized and compatible", () => {
    rhythmStarterChoices.forEach((choice) => {
      const recipe = getRhythmStarterRecipe(choice.id);

      expect(normalizeRhythmRecipe(recipe)).toStrictEqual(recipe);
    });
  });

  it("maps compound meter starters to counted beats with three-part subdivision", () => {
    const sixEight = getRhythmStarterRecipe("6-8");
    const twelveEight = getRhythmStarterRecipe("12-8");

    expect(sixEight).toMatchObject({
      beats: 2,
      timekeeper: {
        feel: "straight",
        subdivision: "3-per-beat",
      },
    });
    expect(twelveEight).toMatchObject({
      beats: 4,
      timekeeper: {
        feel: "straight",
        subdivision: "3-per-beat",
      },
    });
    expect(getRhythmTheoryReadout(sixEight).title).toBe("6/8");
    expect(getRhythmTheoryReadout(twelveEight).title).toBe("12/8");
  });

  it("resolves recipes back to their musical starter preset", () => {
    const fourFour = getRhythmStarterRecipe("4-4");
    const swing = getRhythmStarterRecipe("swing");
    const shuffle = getRhythmStarterRecipe("shuffle");
    const offbeatSnare = getRhythmStarterRecipe("country");

    expect(getRhythmStarterChoiceForRecipe(fourFour)?.label).toBe("4/4");
    expect(
      getRhythmStarterChoiceForRecipe(
        getRecipeWithTimekeeper(fourFour, { sound: "ride" }),
      )?.label,
    ).toBe("4/4");
    expect(
      getRhythmStarterChoiceForRecipe(
        getRecipeWithTimekeeper(fourFour, { subdivision: "5-per-beat" }),
      )?.label,
    ).toBe("4/4");
    expect(
      getRhythmStarterChoiceForRecipe(getRecipeWithGroove(fourFour, "pulse"))
        ?.label,
    ).toBe("4/4");
    expect(getRhythmStarterChoiceForRecipe(swing)?.label).toBe("Swing");
    expect(
      getRhythmStarterChoiceForRecipe(
        getRecipeWithTimekeeper(swing, { sound: "hat" }),
      )?.label,
    ).toBe("Swing");
    expect(getRhythmStarterChoiceForRecipe(shuffle)?.label).toBe("Shuffle");
    expect(getRhythmStarterChoiceForRecipe(offbeatSnare)?.label).toBe(
      "Offbeat Snare",
    );
  });

  it("uses the theory meter for compound starter recognition", () => {
    const sixEight = getRhythmStarterRecipe("6-8");
    const twelveEight = getRhythmStarterRecipe("12-8");

    expect(
      getRhythmStarterChoiceForRecipe(
        getRecipeWithTimekeeper(sixEight, { sound: "ride" }),
      )?.label,
    ).toBe("6/8");
    expect(
      getRhythmStarterChoiceForRecipe(getRecipeWithGroove(twelveEight, "pulse"))
        ?.label,
    ).toBe("12/8");
  });

  it("normalizes incompatible groove and feel combinations through shared mutators", () => {
    const swing = getRhythmStarterRecipe("swing");
    const drive = getRecipeWithGroove(swing, "bluegrass");

    expect(drive).toMatchObject({
      groove: "bluegrass",
      timekeeper: {
        feel: "straight",
        subdivision: "2-per-beat",
      },
    });
    expect(
      getRecipeWithTimekeeper(drive, {
        feel: "swing",
        subdivision: "2-per-beat",
      }),
    ).toMatchObject({
      groove: "bluegrass",
      timekeeper: {
        feel: "straight",
        subdivision: "2-per-beat",
      },
    });
  });

  it("uses the same availability rules as the recipe mutators", () => {
    const oneBeat = getRecipeWithBeatCount(getRhythmStarterRecipe("swing"), 1);
    const swingChoice = rhythmTimekeeperSubdivisionChoices.find(
      (choice) => choice.feel === "swing",
    );

    if (!swingChoice) {
      throw new Error("Expected a swing timekeeper choice");
    }

    expect(isRhythmGrooveChoiceAvailable(oneBeat, "kit")).toBe(false);
    expect(
      isRhythmTimekeeperSubdivisionChoiceAvailable(oneBeat, swingChoice),
    ).toBe(false);
    expect(oneBeat).toMatchObject({
      beats: 1,
      groove: "pulse",
      timekeeper: {
        feel: "straight",
        subdivision: "2-per-beat",
      },
    });
  });

  it("constrains beat counts for split-bar progression compatibility", () => {
    const halfBarConstraint = { requiredBarDivision: 2 };
    const fifthBarConstraint = { requiredBarDivision: 5 };
    const threeFour = getRhythmStarterRecipe("3-4");

    expect(getCompatibleRhythmBeatCounts(halfBarConstraint)).toEqual([
      2, 4, 6, 8,
    ]);
    expect(getCompatibleRhythmBeatCounts(fifthBarConstraint)).toEqual([5]);
    expect(isRhythmBeatCountCompatible(4, halfBarConstraint)).toBe(true);
    expect(isRhythmBeatCountCompatible(3, halfBarConstraint)).toBe(false);
    expect(isRhythmStarterChoiceAvailable("3-4", halfBarConstraint)).toBe(
      false,
    );
    expect(isRhythmStarterChoiceAvailable("6-8", halfBarConstraint)).toBe(true);
    expect(
      getRecipeWithBeatCountConstraint(threeFour, halfBarConstraint),
    ).toMatchObject({
      beats: 4,
    });
    expect(
      getAdjacentCompatibleRhythmBeatCount(4, halfBarConstraint, "previous"),
    ).toBe(2);
    expect(
      getAdjacentCompatibleRhythmBeatCount(4, halfBarConstraint, "next"),
    ).toBe(6);
  });
});
