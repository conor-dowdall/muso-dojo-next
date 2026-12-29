import {
  DEFAULT_RHYTHM_RECIPE,
  getRhythmCanonicalTimekeeper,
  getRhythmTimekeeperOptionLabel,
  rhythmRecipesAreEqual,
  getRhythmCompatibleTimekeeper,
  RHYTHM_MAX_BEATS,
  RHYTHM_MIN_BEATS,
  rhythmGroupingOptions,
  rhythmGrooveOptions,
  rhythmTimekeeperFeelOptions,
  rhythmTimekeeperSoundOptions,
  type RhythmGroove,
  type RhythmGrouping,
  type RhythmRecipe,
  type RhythmTimekeeperFeel,
  type RhythmTimekeeperRecipe,
  type RhythmTimekeeperSound,
  type RhythmTimekeeperSubdivision,
} from "@/data/rhythmPresets";
import { isRecord } from "@/utils/session/normalizationPrimitives";
import { normalizeBeatSubdivisionKey } from "@/utils/rhythm/beatSubdivision";

export const DEFAULT_RHYTHM_RECIPE_SELECTION = {
  recipe: DEFAULT_RHYTHM_RECIPE,
  source: "recipe",
} as const satisfies RecipeRhythmSelection;

export interface RecipeRhythmSelection {
  recipe: RhythmRecipe;
  source: "recipe";
}

export type RhythmSelection = RecipeRhythmSelection;

export const DEFAULT_RHYTHM_SELECTION = DEFAULT_RHYTHM_RECIPE_SELECTION;

function createOptionIdRecord<T extends string>(options: readonly { id: T }[]) {
  return Object.fromEntries(
    options.map((option) => [option.id, true]),
  ) as Record<T, true>;
}

const rhythmTimekeeperSoundIds = createOptionIdRecord<RhythmTimekeeperSound>(
  rhythmTimekeeperSoundOptions,
);

const rhythmTimekeeperFeelIds = createOptionIdRecord<RhythmTimekeeperFeel>(
  rhythmTimekeeperFeelOptions,
);

const rhythmGrooveIds = createOptionIdRecord<RhythmGroove>(rhythmGrooveOptions);

const rhythmGroupingIds = createOptionIdRecord<RhythmGrouping>(
  rhythmGroupingOptions,
);

function hasOwnKey(record: object, value: string) {
  return Object.prototype.hasOwnProperty.call(record, value);
}

function normalizeRecipeField<T extends string>(
  record: Record<T, true>,
  value: unknown,
  fallback: T,
): T {
  return typeof value === "string" && hasOwnKey(record, value)
    ? (value as T)
    : fallback;
}

export function normalizeRhythmRecipe(value: unknown): RhythmRecipe {
  if (!isRecord(value)) {
    return DEFAULT_RHYTHM_RECIPE;
  }

  const grouping = normalizeRecipeField<RhythmGrouping>(
    rhythmGroupingIds,
    value.grouping,
    DEFAULT_RHYTHM_RECIPE.grouping,
  );
  const groove = normalizeRecipeField(
    rhythmGrooveIds,
    value.groove,
    DEFAULT_RHYTHM_RECIPE.groove,
  );
  const timekeeper = getRhythmCompatibleTimekeeper(
    groove,
    normalizeRhythmTimekeeperRecipe(value.timekeeper),
  );

  return {
    ...(value.beatEighths === 1 || value.beatEighths === 3
      ? { beatEighths: value.beatEighths }
      : {}),
    groove,
    grouping,
    timekeeper,
  };
}

function normalizeRhythmTimekeeperRecipe(
  value: unknown,
): RhythmTimekeeperRecipe {
  if (!isRecord(value)) {
    return DEFAULT_RHYTHM_RECIPE.timekeeper;
  }

  const rawSubdivision =
    normalizeBeatSubdivisionKey(value.subdivision) ??
    DEFAULT_RHYTHM_RECIPE.timekeeper.subdivision;
  const rawFeel = normalizeRecipeField<RhythmTimekeeperFeel>(
    rhythmTimekeeperFeelIds,
    value.feel,
    DEFAULT_RHYTHM_RECIPE.timekeeper.feel,
  );

  return getRhythmCanonicalTimekeeper({
    feel: rawFeel,
    sound: normalizeRecipeField(
      rhythmTimekeeperSoundIds,
      value.sound,
      DEFAULT_RHYTHM_RECIPE.timekeeper.sound,
    ),
    subdivision: rawSubdivision,
  });
}

/** A drum module's own number of beats. Without one, it follows its bar. */
export function normalizeRhythmBeats(value: unknown): number | undefined {
  return typeof value === "number" &&
    Number.isInteger(value) &&
    value >= RHYTHM_MIN_BEATS &&
    value <= RHYTHM_MAX_BEATS
    ? value
    : undefined;
}

export function normalizeRhythmSelection(value: unknown): RhythmSelection {
  if (!isRecord(value)) {
    return DEFAULT_RHYTHM_SELECTION;
  }

  if (value.source === "recipe") {
    return {
      recipe: normalizeRhythmRecipe(value.recipe),
      source: "recipe",
    };
  }

  return DEFAULT_RHYTHM_SELECTION;
}

export function getRhythmSelectionRecipe(selection: RhythmSelection) {
  return selection.recipe;
}

export function rhythmSelectionsAreEqual(
  left: RhythmSelection,
  right: RhythmSelection,
) {
  return rhythmRecipesAreEqual(left.recipe, right.recipe);
}

export {
  rhythmRecipesAreEqual,
  DEFAULT_RHYTHM_RECIPE,
  getRhythmTimekeeperOptionLabel,
};
export type {
  RhythmRecipe,
  RhythmGroove,
  RhythmGrouping,
  RhythmTimekeeperFeel,
  RhythmTimekeeperRecipe,
  RhythmTimekeeperSound,
  RhythmTimekeeperSubdivision,
};
