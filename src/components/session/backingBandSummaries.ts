import { audioPresets, getDefaultAudioPresetId } from "@/audio";
import { formatExerciseOctave } from "@/components/exercise-looper/ExerciseVoiceDisclosureItems";
import {
  getRhythmRecipeSummary,
  getRhythmRecipeSummaryParts,
} from "@/components/rhythm/rhythmRecipeControls";
import {
  type AutomaticRhythmStyle,
  type BandRhythmConfig,
  type ExerciseLooperPartModuleConfig,
  type MusicPartConfig,
  type PartBandRole,
  type SessionBackingBandConfig,
} from "@/types/session";
import { DEFAULT_EXERCISE_OCTAVE_OFFSET } from "@/utils/exercise-looper/exerciseConfig";
import { getAutomaticRhythmSelection } from "@/utils/rhythm/automaticRhythm";
import {
  getRhythmGrooveOptionLabel,
  type RhythmMeter,
} from "@/data/rhythmPresets";
import { getRhythmInMeter } from "@/utils/rhythm/barMeter";
import {
  getRhythmSelectionRecipe,
  type RhythmSelection,
} from "@/utils/rhythm/rhythmConfig";
import { getPartBandSource } from "@/utils/music-part/partBand";
import { formatValueSummary } from "@/utils/valueSummary";

type BackingNotesConfig =
  | Pick<SessionBackingBandConfig["looper"], "audioPresetId" | "octaveOffset">
  | Pick<ExerciseLooperPartModuleConfig, "audioPresetId" | "octaveOffset">;

export function getBackingNotesSummary(config: BackingNotesConfig) {
  const audioPresetId =
    config.audioPresetId ?? getDefaultAudioPresetId("exercise");

  return formatValueSummary([
    audioPresets[audioPresetId].label,
    formatExerciseOctave(config.octaveOffset ?? DEFAULT_EXERCISE_OCTAVE_OFFSET),
  ]);
}

export function getBandRhythmModeLabel(mode: BandRhythmConfig["mode"]) {
  return { automatic: "Band Chooses", custom: "Custom", off: "Off" }[mode];
}

/** The rhythm in a word or two, where there is no room for its settings. */
export function getBandRhythmName({ mode, selection }: BandRhythmConfig) {
  if (mode === "off") return "No Rhythm";
  return mode === "custom"
    ? getRhythmGrooveOptionLabel(getRhythmSelectionRecipe(selection).groove)
    : getBandRhythmModeLabel(mode);
}

/** Describes drums as they play in a bar of the given time signature. */
export function getBackingRhythmSummary(
  selection: RhythmSelection,
  meter: RhythmMeter,
) {
  return getRhythmRecipeSummary(
    getRhythmInMeter(getRhythmSelectionRecipe(selection), meter),
  );
}

function formatCount(count: number, singular: string, plural: string) {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function getSessionBandCoverageSummary(
  parts: readonly MusicPartConfig[],
  role: PartBandRole,
) {
  if (parts.length === 0) {
    return "No Parts in Session";
  }

  const counts = {
    module: 0,
    off: 0,
    session: 0,
  };

  parts.forEach((part) => {
    counts[getPartBandSource(part, role).mode] += 1;
  });

  const appliesTo =
    counts.session === parts.length && parts.length > 1
      ? `Used by All Parts (${parts.length})`
      : counts.session === parts.length
        ? "Used by 1 Part"
        : `Used by ${counts.session} of ${formatCount(parts.length, "Part", "Parts")}`;
  const localModule =
    role === "backingNotes"
      ? formatCount(counts.module, "local Looper", "local Loopers")
      : formatCount(counts.module, "local Rhythm", "local Rhythms");
  const off =
    role === "backingNotes"
      ? formatCount(counts.off, "Backing Notes Off", "Backing Notes Off")
      : formatCount(counts.off, "Rhythm Off", "Rhythm Off");

  return formatValueSummary([
    appliesTo,
    counts.module > 0 ? localModule : undefined,
    counts.off > 0 ? off : undefined,
  ]);
}

function joinAlternatives(values: readonly (string | undefined)[]) {
  return Array.from(
    new Set(values.filter((value): value is string => value !== undefined)),
  ).join(" or ");
}

export function getBandChoosesRhythmSummary(
  parts: readonly MusicPartConfig[],
  meter: RhythmMeter,
) {
  const routedParts = parts.filter(
    (part) => getPartBandSource(part, "rhythm").mode === "session",
  );
  const styles: AutomaticRhythmStyle[] = routedParts.map(
    (part) => part.automaticRhythm?.style ?? "standard",
  );
  const effectiveStyles: AutomaticRhythmStyle[] =
    styles.length > 0 ? styles : ["standard", "swing"];
  const summaries = effectiveStyles.map((style) =>
    getRhythmRecipeSummaryParts(
      getRhythmInMeter(
        getRhythmSelectionRecipe(getAutomaticRhythmSelection(style)),
        meter,
      ),
    ),
  );

  return formatValueSummary([
    joinAlternatives(summaries.map((summary) => summary.groove)),
    joinAlternatives(summaries.map((summary) => summary.timekeeperSound)),
    joinAlternatives(summaries.map((summary) => summary.timekeeperRhythm)),
  ]);
}
