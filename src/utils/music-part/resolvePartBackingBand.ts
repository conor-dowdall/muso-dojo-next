import {
  type AutomaticRhythmConfig,
  type ExerciseLooperPartModuleConfig,
  type MusicPartConfig,
  type PartBandConfig,
  type PartBandSourceConfig,
  type PartModuleConfig,
  type RhythmPartModuleConfig,
  type SessionBackingBandConfig,
} from "@/types/session";
import { getAutomaticRhythmSelection } from "@/utils/rhythm/automaticRhythm";
import {
  getBuiltRhythmReadout,
  getFeltBeatEighths,
  getRhythmTheoryReadout,
  type FittedRhythm,
  type RhythmMeter,
  type RhythmTheoryReadout,
} from "@/data/rhythmPresets";
import { getRhythmSelectionRecipe } from "@/utils/rhythm/rhythmConfig";
import {
  getBarMeterRhythm,
  getBarMeterTempoBeats,
  getBeatLength,
  getRhythmModuleRhythm,
} from "@/utils/rhythm/barMeter";
import { type BeatEighths, getMeterBeats } from "@/utils/rhythm/meterTheory";
import { getSessionBackingBandConfig } from "@/utils/session/sessionBackingBand";
import { DEFAULT_EXERCISE_SUBDIVISION } from "@/utils/exercise-looper/exerciseConfig";
import { getExerciseBeats } from "@/utils/exercise-looper/exerciseLength";
import { createPlayableExercise } from "@/utils/exercise-looper/exerciseSequence";
import { getPartBandConfig, getPartBandModules } from "./partBand";
import { normalizePartDurationInBars } from "./partDuration";
import { formatPartLengthBeats } from "./partLength";

export interface PartBackingBandInput {
  automaticRhythm?: AutomaticRhythmConfig;
  band?: PartBandConfig;
  barMeter?: MusicPartConfig["barMeter"];
  durationInBars?: number;
  modules?: readonly PartModuleConfig[];
  /** The Part's scale or chord, which decides how long an exercise is. */
  noteCollectionKey?: MusicPartConfig["noteCollectionKey"];
  rootNote?: MusicPartConfig["rootNote"];
}

interface ResolvedBackingBandLane<
  TModule extends ExerciseLooperPartModuleConfig | RhythmPartModuleConfig,
> {
  enabled: boolean;
  module?: TModule;
  source: PartBandSourceConfig;
}

/** Whatever sets how long a Part lasts. Everything else in it follows. */
export type PartLengthLeader = "session" | "part" | "rhythm" | "looper";

export interface ResolvedPartBackingBand {
  backingNotes: ResolvedBackingBandLane<ExerciseLooperPartModuleConfig>;
  band: PartBandConfig;
  /** The time signature of the bar this Part is in. */
  barMeter: RhythmMeter;
  /** The Part's drums across its whole bar. */
  barRhythm: FittedRhythm;
  /** The beat the bar is felt in, in eighths and in beats of the tempo. */
  beatEighths: BeatEighths;
  beatLength: number;
  durationBeats: number;
  /** Chords sharing a bar follow it, so none of them can set its length. */
  fillsBar: boolean;
  /** Says how long the Part is, where its time signature does not. */
  lengthLabel?: string;
  lengthLeader: PartLengthLeader;
  /** Names the Part's time signature, whether it was chosen or built. */
  meterReadout: RhythmTheoryReadout;
  rhythm: ResolvedBackingBandLane<RhythmPartModuleConfig> & {
    /** The Part's drums across its own share of the bar. */
    fitted: FittedRhythm;
  };
  session: SessionBackingBandConfig;
}

/** The whole exercise, in beats, when a Looper has been asked to play it. */
function getLeadingExerciseBeats(
  module: ExerciseLooperPartModuleConfig | undefined,
  { noteCollectionKey, rootNote }: PartBackingBandInput,
) {
  if (!module?.setsPartLength || !noteCollectionKey || !rootNote) {
    return undefined;
  }

  const { sequence } = createPlayableExercise({
    end: module.end,
    noteCollectionKey,
    octaveOffset: module.octaveOffset,
    pattern: module.pattern,
    rootNote,
    start: module.start,
  });

  return (
    getExerciseBeats(
      sequence.steps,
      module.subdivision ?? DEFAULT_EXERCISE_SUBDIVISION,
    ) || undefined
  );
}

function findSelectedModule<TModule extends PartModuleConfig>(
  modules: readonly TModule[],
  source: PartBandSourceConfig,
) {
  return source.mode === "module"
    ? modules.find((module) => module.id === source.moduleId)
    : undefined;
}

export function resolvePartBackingBand(
  input: PartBackingBandInput,
  sessionBackingBand?: SessionBackingBandConfig,
): ResolvedPartBackingBand {
  const modules = input.modules ?? [];
  const part = { band: input.band, modules: [...modules] } satisfies Pick<
    MusicPartConfig,
    "band" | "modules"
  >;
  const band = getPartBandConfig(part);
  const session = getSessionBackingBandConfig(sessionBackingBand);
  const backingNotesModule = findSelectedModule(
    getPartBandModules(modules, "backingNotes"),
    band.backingNotes,
  );
  const rhythmModule = findSelectedModule(
    getPartBandModules(modules, "rhythm"),
    band.rhythm,
  );
  const selectedBackingNotesModule =
    backingNotesModule?.type === "exercise-looper"
      ? backingNotesModule
      : undefined;
  const selectedRhythmModule =
    rhythmModule?.type === "rhythm" ? rhythmModule : undefined;
  const drums = getRhythmSelectionRecipe(
    selectedRhythmModule?.rhythm ??
      (session.rhythm.mode === "custom"
        ? session.rhythm.selection
        : getAutomaticRhythmSelection(input.automaticRhythm?.style)),
  );
  const barMeter = input.barMeter ?? session.meter;
  const fillsBar =
    normalizePartDurationInBars(input.durationInBars) === undefined;
  const builtRhythm =
    fillsBar && selectedRhythmModule?.beats !== undefined
      ? getRhythmModuleRhythm(
          barMeter,
          session.meter,
          drums,
          selectedRhythmModule,
        )
      : undefined;
  const barRhythm =
    builtRhythm ?? getBarMeterRhythm(barMeter, session.meter, drums);
  const beatEighths = builtRhythm
    ? getFeltBeatEighths(builtRhythm)
    : getMeterBeats(barMeter).eighths;
  const beatLength = getBeatLength(beatEighths, session.meter);
  const exerciseBeats = fillsBar
    ? getLeadingExerciseBeats(selectedBackingNotesModule, input)
    : undefined;
  const meterReadout = builtRhythm
    ? getBuiltRhythmReadout(builtRhythm)
    : getRhythmTheoryReadout(barMeter, barRhythm);
  const lengthLabel = exerciseBeats
    ? formatPartLengthBeats(exerciseBeats)
    : meterReadout.repeats
      ? `×${meterReadout.repeats}`
      : undefined;

  return {
    backingNotes: {
      enabled:
        band.backingNotes.mode === "module" ||
        (band.backingNotes.mode === "session" && session.looper.enabled),
      ...(selectedBackingNotesModule
        ? { module: selectedBackingNotesModule }
        : {}),
      source: band.backingNotes,
    },
    band,
    barMeter,
    barRhythm,
    beatEighths,
    beatLength,
    durationBeats: exerciseBeats
      ? exerciseBeats * beatLength
      : builtRhythm
        ? builtRhythm.beats * builtRhythm.beatLength
        : getBarMeterTempoBeats(barMeter, session.meter, input.durationInBars),
    fillsBar,
    ...(lengthLabel ? { lengthLabel } : {}),
    lengthLeader: exerciseBeats
      ? "looper"
      : builtRhythm
        ? "rhythm"
        : input.barMeter
          ? "part"
          : "session",
    meterReadout,
    rhythm: {
      enabled:
        band.rhythm.mode === "module" ||
        (band.rhythm.mode === "session" && session.rhythm.mode !== "off"),
      fitted:
        builtRhythm ??
        getBarMeterRhythm(barMeter, session.meter, drums, input.durationInBars),
      ...(selectedRhythmModule ? { module: selectedRhythmModule } : {}),
      source: band.rhythm,
    },
    session,
  };
}
