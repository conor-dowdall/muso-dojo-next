import { type RhythmMeter } from "@/data/rhythmPresets";
import { getRhythmSelectionForBeatCount } from "@/utils/music-part/partDuration";
import {
  getRhythmSelectionRecipe,
  normalizeRhythmSelection,
  type RhythmSelection,
} from "@/utils/rhythm/rhythmConfig";
import { isRecord } from "@/utils/session/normalizationPrimitives";

/** The time signatures a bar can be given, instead of following the drums. */
export const barMeterOptions = [
  { beats: 2, beatUnit: 4 },
  { beats: 3, beatUnit: 4 },
  { beats: 4, beatUnit: 4 },
  { beats: 5, beatUnit: 4 },
  { beats: 6, beatUnit: 4 },
  { beats: 7, beatUnit: 4 },
  { beats: 2, beatUnit: 8 },
  { beats: 3, beatUnit: 8 },
  { beats: 4, beatUnit: 8 },
  { beats: 5, beatUnit: 8 },
  { beats: 6, beatUnit: 8 },
  { beats: 7, beatUnit: 8 },
] as const satisfies readonly RhythmMeter[];

export function barMetersAreEqual(
  left: RhythmMeter | undefined,
  right: RhythmMeter | undefined,
) {
  return left?.beats === right?.beats && left?.beatUnit === right?.beatUnit;
}

export function normalizeBarMeter(value: unknown): RhythmMeter | undefined {
  return isRecord(value)
    ? barMeterOptions.find(
        ({ beats, beatUnit }) =>
          beats === value.beats && beatUnit === value.beatUnit,
      )
    : undefined;
}

export function formatBarMeter({ beats, beatUnit }: RhythmMeter) {
  return `${beats}/${beatUnit}`;
}

/** A bar's length in quarter notes, the beat that tempo counts. */
export function getBarMeterQuarterNotes({ beats, beatUnit }: RhythmMeter) {
  return (beats * 4) / beatUnit;
}

/**
 * Fits drums to a time signature, or to `beats` of it for a chord that fills
 * only part of the bar. Eighth-note bars count every eighth, except six of
 * them, which are felt as two groups of three.
 */
export function getBarMeterRhythm(
  meter: RhythmMeter,
  drums: RhythmSelection,
  requestedBeats = meter.beats,
): RhythmSelection {
  const beats = Number.isInteger(requestedBeats) ? requestedBeats : meter.beats;

  if (meter.beatUnit === 4) {
    return getRhythmSelectionForBeatCount(beats, drums);
  }

  const recipe = getRhythmSelectionRecipe(drums);
  const isTwoGroupsOfThree = beats === 6;
  const { recipe: fitted } = normalizeRhythmSelection({
    recipe: {
      beats: isTwoGroupsOfThree ? 2 : beats,
      // Drive plays between the beats, which is too busy between eighths.
      groove: recipe.groove === "bluegrass" ? "kit" : recipe.groove,
      grouping: recipe.grouping,
      timekeeper: {
        ...recipe.timekeeper,
        feel: recipe.timekeeper.feel === "off" ? "off" : "straight",
        subdivision: isTwoGroupsOfThree ? "3-per-beat" : "1-per-beat",
      },
    },
    source: "recipe",
  });

  return {
    recipe: { ...fitted, beatLength: isTwoGroupsOfThree ? 1.5 : 0.5 },
    source: "recipe",
  };
}
