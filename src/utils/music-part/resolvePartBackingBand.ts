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
  getRhythmSelectionRecipe,
  type RhythmSelection,
} from "@/utils/rhythm/rhythmConfig";
import {
  getBarMeterQuarterNotes,
  getBarMeterRhythm,
} from "@/utils/rhythm/barMeter";
import { getSessionBackingBandConfig } from "@/utils/session/sessionBackingBand";
import { getPartBandConfig, getPartBandModules } from "./partBand";

export const DEFAULT_PART_LENGTH_BEATS = 4;
export const MIN_PART_LENGTH_BEATS = 0.125;
export const MAX_PART_LENGTH_BEATS = 128;
const PART_LENGTH_PRECISION = 1_000_000;

export interface PartBackingBandInput {
  automaticRhythm?: AutomaticRhythmConfig;
  band?: PartBandConfig;
  barMeter?: MusicPartConfig["barMeter"];
  durationInBars?: number;
  modules?: readonly PartModuleConfig[];
}

interface ResolvedBackingBandLane<
  TModule extends ExerciseLooperPartModuleConfig | RhythmPartModuleConfig,
> {
  enabled: boolean;
  module?: TModule;
  source: PartBandSourceConfig;
}

export interface ResolvedPartBackingBand {
  backingNotes: ResolvedBackingBandLane<ExerciseLooperPartModuleConfig>;
  band: PartBandConfig;
  /** Drums for the whole bar, when it has its own time signature. */
  barRhythm?: RhythmSelection;
  durationBeats: number;
  perPartDurationBeats: number;
  rhythm: ResolvedBackingBandLane<RhythmPartModuleConfig> & {
    selection: RhythmSelection;
  };
  session: SessionBackingBandConfig;
}

function roundPartLength(value: number) {
  return Math.round(value * PART_LENGTH_PRECISION) / PART_LENGTH_PRECISION;
}

export function normalizePartLengthBeats(value: unknown) {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < MIN_PART_LENGTH_BEATS ||
    value > MAX_PART_LENGTH_BEATS
  ) {
    return undefined;
  }

  return roundPartLength(value);
}

/** How many of its bar's own beats a Part lasts, ignoring stored rounding. */
function getBarMeterBeatCount(
  { beats }: NonNullable<PartBackingBandInput["barMeter"]>,
  durationInBars = 1,
) {
  const beatCount = beats * durationInBars;
  const wholeBeats = Math.round(beatCount);

  return Math.abs(beatCount - wholeBeats) < 0.0001 ? wholeBeats : beatCount;
}

export function getPerPartRhythmBeats(part: PartBackingBandInput) {
  if (part.barMeter) {
    return roundPartLength(
      getBarMeterQuarterNotes({
        ...part.barMeter,
        beats: getBarMeterBeatCount(part.barMeter, part.durationInBars),
      }),
    );
  }

  return (
    normalizePartLengthBeats(
      part.durationInBars === undefined
        ? undefined
        : part.durationInBars * DEFAULT_PART_LENGTH_BEATS,
    ) ?? DEFAULT_PART_LENGTH_BEATS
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
  const perPartDurationBeats = getPerPartRhythmBeats(input);
  const chosenDrums =
    selectedRhythmModule?.rhythm ??
    (band.rhythm.mode === "session" && session.rhythm.mode === "custom"
      ? session.rhythm.selection
      : undefined);
  const durationBeats = input.barMeter
    ? perPartDurationBeats
    : chosenDrums
      ? getRhythmSelectionRecipe(chosenDrums).beats
      : perPartDurationBeats;
  const drums =
    chosenDrums ??
    getAutomaticRhythmSelection(
      input.automaticRhythm?.style,
      input.barMeter ? undefined : durationBeats,
    );
  const barRhythm = input.barMeter
    ? getBarMeterRhythm(input.barMeter, drums)
    : undefined;
  const rhythmSelection = input.barMeter
    ? getBarMeterRhythm(
        input.barMeter,
        drums,
        getBarMeterBeatCount(input.barMeter, input.durationInBars),
      )
    : drums;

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
    ...(barRhythm ? { barRhythm } : {}),
    durationBeats,
    perPartDurationBeats,
    rhythm: {
      enabled:
        band.rhythm.mode === "module" ||
        (band.rhythm.mode === "session" && session.rhythm.mode !== "off"),
      ...(selectedRhythmModule ? { module: selectedRhythmModule } : {}),
      selection: rhythmSelection,
      source: band.rhythm,
    },
    session,
  };
}
