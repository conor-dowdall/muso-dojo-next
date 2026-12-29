import {
  getRhythmGroupingChoiceLabel,
  getRhythmGrooveOptionLabel,
  getRhythmTimekeeperRhythmReadoutLabel,
  type RhythmMeter,
} from "@/data/rhythmPresets";
import { getRhythmInMeter } from "@/utils/rhythm/barMeter";
import { formatValueSummary } from "@/utils/valueSummary";
import {
  DEFAULT_RHYTHM_RECIPE,
  getRhythmTimekeeperOptionLabel,
  normalizeRhythmRecipe,
  rhythmRecipesAreEqual,
  type RhythmGroove,
  type RhythmGrouping,
  type RhythmRecipe,
  type RhythmTimekeeperFeel,
  type RhythmTimekeeperSound,
  type RhythmTimekeeperSubdivision,
} from "@/utils/rhythm/rhythmConfig";
import { beatSubdivisionOptions } from "@/data/beatSubdivisions";

export const rhythmTimekeeperSoundChoices = [
  {
    label: "Turn timekeeper off",
    name: "Off",
    sound: undefined,
    text: "Off",
  },
  {
    label: "Use closed hi-hat timekeeper",
    name: "Hi-Hat",
    sound: "hat",
    text: "Hat",
  },
  {
    label: "Use ride cymbal timekeeper",
    name: "Ride",
    sound: "ride",
    text: "Ride",
  },
  {
    label: "Use shaker timekeeper",
    name: "Shaker",
    sound: "shaker",
    text: "Shk",
  },
] as const satisfies readonly {
  label: string;
  name: string;
  sound: RhythmTimekeeperSound | undefined;
  text: string;
}[];

export const rhythmGrooveChoices = [
  {
    description: "Kick on each counted beat",
    groove: "pulse",
    label: "Use a kick pulse on the counted beats",
    text: "Pulse",
  },
  {
    description: "Kick and snare groove",
    groove: "kit",
    label: "Use kick and snare kit foundation",
    text: "Kit",
  },
  {
    description: "Bluegrass-style offbeat snare",
    groove: "bluegrass",
    label: "Use bluegrass-style offbeat snare drive",
    text: "Drive",
  },
] as const satisfies readonly {
  description: string;
  groove: RhythmGroove;
  label: string;
  text: string;
}[];

export const rhythmTimekeeperStraightSubdivisionChoices =
  beatSubdivisionOptions.map((option) => ({
    label: option.controlLabel,
    text: String(option.countPerBeat),
    feel: "straight" as const,
    subdivision: option.key,
  })) satisfies readonly {
    feel: RhythmTimekeeperFeel;
    label: string;
    subdivision: RhythmTimekeeperSubdivision;
    text: string;
  }[];

export const rhythmTimekeeperFeelSubdivisionChoices = [
  {
    label: "Use swing eighths timekeeper pattern",
    text: "Sw",
    feel: "swing",
    subdivision: "2-per-beat",
  },
  {
    label: "Use shuffle eighths timekeeper pattern",
    text: "Shf",
    feel: "shuffle",
    subdivision: "2-per-beat",
  },
] as const satisfies readonly {
  feel: RhythmTimekeeperFeel;
  label: string;
  subdivision: RhythmTimekeeperSubdivision;
  text: string;
}[];

export const rhythmTimekeeperSubdivisionChoices = [
  ...rhythmTimekeeperStraightSubdivisionChoices,
  ...rhythmTimekeeperFeelSubdivisionChoices,
] as const satisfies readonly {
  feel: RhythmTimekeeperFeel;
  label: string;
  subdivision: RhythmTimekeeperSubdivision;
  text: string;
}[];

export const rhythmStarterChoices = [
  { id: "straight", label: "Straight" },
  { id: "country", label: "Offbeat Snare" },
  { id: "swing", label: "Swing" },
  { id: "shuffle", label: "Shuffle" },
  { id: "triplets", label: "Triplets" },
] as const;

export type RhythmStarterId = (typeof rhythmStarterChoices)[number]["id"];
type RhythmTimekeeperSubdivisionChoice =
  (typeof rhythmTimekeeperSubdivisionChoices)[number];

const rhythmStarterRecipes = {
  straight: DEFAULT_RHYTHM_RECIPE,
  triplets: {
    ...DEFAULT_RHYTHM_RECIPE,
    timekeeper: {
      ...DEFAULT_RHYTHM_RECIPE.timekeeper,
      feel: "straight",
      subdivision: "3-per-beat",
    },
  },
  shuffle: {
    ...DEFAULT_RHYTHM_RECIPE,
    timekeeper: {
      ...DEFAULT_RHYTHM_RECIPE.timekeeper,
      feel: "shuffle",
      sound: "hat",
      subdivision: "2-per-beat",
    },
  },
  swing: {
    ...DEFAULT_RHYTHM_RECIPE,
    timekeeper: {
      ...DEFAULT_RHYTHM_RECIPE.timekeeper,
      feel: "swing",
      sound: "ride",
      subdivision: "2-per-beat",
    },
  },
  country: {
    ...DEFAULT_RHYTHM_RECIPE,
    groove: "bluegrass",
    timekeeper: {
      ...DEFAULT_RHYTHM_RECIPE.timekeeper,
      feel: "straight",
      sound: "hat",
      subdivision: "2-per-beat",
    },
  },
} satisfies Record<RhythmStarterId, RhythmRecipe>;

export function getRhythmStarterRecipe(starterId: RhythmStarterId) {
  return normalizeRhythmRecipe(rhythmStarterRecipes[starterId]);
}

/** The preset a recipe matches, whichever way its beats are grouped. */
export function getRhythmStarterChoiceForRecipe(recipe: RhythmRecipe) {
  return rhythmStarterChoices.find(({ id }) =>
    rhythmRecipesAreEqual(getRhythmStarterRecipe(id), {
      ...recipe,
      grouping: "auto",
    }),
  );
}

export function getRhythmStarterSummary(starterId: RhythmStarterId) {
  return getRhythmRecipeSummary(getRhythmStarterRecipe(starterId));
}

export function getRecipeWithGrouping(
  recipe: RhythmRecipe,
  grouping: RhythmGrouping,
): RhythmRecipe {
  return normalizeRhythmRecipe({
    ...recipe,
    grouping,
  });
}

export function getRecipeWithGroove(
  recipe: RhythmRecipe,
  groove: RhythmGroove,
): RhythmRecipe {
  return normalizeRhythmRecipe({
    ...recipe,
    groove,
  });
}

export function getRecipeWithTimekeeper(
  recipe: RhythmRecipe,
  patch: Partial<{
    feel: RhythmTimekeeperFeel;
    sound: RhythmTimekeeperSound;
    subdivision: RhythmTimekeeperSubdivision;
  }>,
): RhythmRecipe {
  return normalizeRhythmRecipe({
    ...recipe,
    timekeeper: {
      ...recipe.timekeeper,
      ...patch,
    },
  });
}

/** Choices are available where a bar would play them as they are named. */
export function isRhythmGrooveChoiceAvailable(
  recipe: RhythmRecipe,
  meter: RhythmMeter,
  groove: RhythmGroove,
) {
  return (
    getRhythmInMeter(getRecipeWithGroove(recipe, groove), meter).groove ===
    groove
  );
}

export function isRhythmTimekeeperSubdivisionChoiceAvailable(
  recipe: RhythmRecipe,
  meter: RhythmMeter,
  { feel, subdivision }: RhythmTimekeeperSubdivisionChoice,
) {
  if (recipe.timekeeper.feel === "off") return false;

  const { timekeeper } = getRhythmInMeter(
    getRecipeWithTimekeeper(recipe, { feel, subdivision }),
    meter,
  );

  return timekeeper.feel === feel && timekeeper.subdivision === subdivision;
}

export function getRhythmGroupingControlLabel(
  beats: number,
  grouping: RhythmGrouping,
) {
  return `Group beats as ${getRhythmGroupingChoiceLabel(beats, grouping)}`;
}

export function getRhythmRecipeSummaryParts(recipe: RhythmRecipe) {
  const timekeeperOff = recipe.timekeeper.feel === "off";

  return {
    groove: getRhythmGrooveOptionLabel(recipe.groove),
    timekeeperRhythm: timekeeperOff
      ? "Off"
      : getRhythmTimekeeperRhythmReadoutLabel(recipe.timekeeper),
    timekeeperSound: timekeeperOff
      ? undefined
      : getRhythmTimekeeperOptionLabel("sound", recipe.timekeeper),
  };
}

export function getRhythmRecipeSummary(recipe: RhythmRecipe) {
  const summary = getRhythmRecipeSummaryParts(recipe);

  return formatValueSummary([
    summary.groove,
    summary.timekeeperSound,
    summary.timekeeperRhythm,
  ]);
}
