import { type AutomaticRhythmStyle } from "@/types/session";
import {
  DEFAULT_RHYTHM_RECIPE,
  type RhythmSelection,
} from "@/utils/rhythm/rhythmConfig";

const automaticRhythmSelections = {
  standard: { recipe: DEFAULT_RHYTHM_RECIPE, source: "recipe" },
  swing: {
    recipe: {
      ...DEFAULT_RHYTHM_RECIPE,
      timekeeper: {
        ...DEFAULT_RHYTHM_RECIPE.timekeeper,
        feel: "swing",
        sound: "ride",
        subdivision: "2-per-beat",
      },
    },
    source: "recipe",
  },
} as const satisfies Record<AutomaticRhythmStyle, RhythmSelection>;

export function getAutomaticRhythmSelection(
  style: AutomaticRhythmStyle | undefined,
): RhythmSelection {
  return automaticRhythmSelections[style ?? "standard"];
}
