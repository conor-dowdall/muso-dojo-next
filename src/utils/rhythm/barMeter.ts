import {
  fitRhythmToBeats,
  getRhythmMaxBeats,
  type FittedRhythm,
  type RhythmMeter,
  type RhythmRecipe,
} from "@/data/rhythmPresets";
import { getMeterBeats, type BeatEighths } from "@/utils/rhythm/meterTheory";
import { type RhythmLength } from "@/utils/rhythm/rhythmConfig";
import { isRecord } from "@/utils/session/normalizationPrimitives";

export const DEFAULT_BAR_METER = {
  beats: 4,
  beatUnit: 4,
} as const satisfies RhythmMeter;

/** Shown for a bar without a time signature of its own. */
export const SAME_BAR_METER_LABEL = "Same as Session";

/** The time signatures offered for a Session, or for a bar that differs. */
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

/** Not offered, but songs made with 1-beat and 8-beat drums still use them. */
const convertedBarMeters = [
  { beats: 1, beatUnit: 4 },
  { beats: 8, beatUnit: 4 },
] as const satisfies readonly RhythmMeter[];

export function barMetersAreEqual(
  left: RhythmMeter | undefined,
  right: RhythmMeter | undefined,
) {
  return left?.beats === right?.beats && left?.beatUnit === right?.beatUnit;
}

export function normalizeBarMeter(value: unknown): RhythmMeter | undefined {
  return isRecord(value)
    ? [...barMeterOptions, ...convertedBarMeters].find(
        ({ beats, beatUnit }) =>
          beats === value.beats && beatUnit === value.beatUnit,
      )
    : undefined;
}

export function formatBarMeter({ beats, beatUnit }: RhythmMeter) {
  return `${beats}/${beatUnit}`;
}

/**
 * Tempo counts dotted quarters in a 6/8 Session and quarter notes in any other.
 * Eighth notes therefore keep their speed through bars that differ.
 */
function getTempoBeatEighths(sessionMeter: RhythmMeter) {
  return getMeterBeats(sessionMeter).eighths === 3 ? 3 : 2;
}

/** How many of a bar's own beats a chord lasts, ignoring stored rounding. */
function snapToWholeBeats(beats: number) {
  const wholeBeats = Math.round(beats);
  return Math.abs(beats - wholeBeats) < 0.0001 ? wholeBeats : beats;
}

/** How long a bar, or a chord's share of it, lasts in beats of the tempo. */
export function getBarMeterTempoBeats(
  meter: RhythmMeter,
  sessionMeter: RhythmMeter,
  durationInBars = 1,
) {
  const eighths =
    (snapToWholeBeats(meter.beats * durationInBars) * 8) / meter.beatUnit;

  return (
    Math.round((eighths / getTempoBeatEighths(sessionMeter)) * 1_000_000) /
    1_000_000
  );
}

/** A beat of so many eighths, in beats of the tempo. */
export function getBeatLength(eighths: BeatEighths, sessionMeter: RhythmMeter) {
  return eighths / getTempoBeatEighths(sessionMeter);
}

const PATTERN_FOR_BEAT = {
  1: "1-per-beat",
  2: "2-per-beat",
  3: "3-per-beat",
} as const;

/**
 * Drums play as they were chosen wherever the beat is the kind they were chosen
 * for. Bars with another kind of beat get eighth notes, which suit any of them.
 */
export function adaptRhythmToBeat(
  drums: RhythmRecipe,
  eighths: BeatEighths,
): RhythmRecipe {
  if ((drums.beatEighths ?? 2) === eighths) return drums;

  return {
    ...(eighths === 2 ? {} : { beatEighths: eighths }),
    // Drive plays between the beats, which is too busy between eighths.
    groove:
      drums.groove === "bluegrass" && eighths !== 2 ? "kit" : drums.groove,
    grouping: drums.grouping,
    timekeeper: {
      ...drums.timekeeper,
      feel: drums.timekeeper.feel === "off" ? "off" : "straight",
      subdivision: PATTERN_FOR_BEAT[eighths],
    },
  };
}

/**
 * Fits drums to a bar, or to a chord's share of one. Apart from a drum module
 * with beats of its own, this is the only place drums are given a length.
 */
export function getBarMeterRhythm(
  meter: RhythmMeter,
  sessionMeter: RhythmMeter,
  drums: RhythmRecipe,
  durationInBars = 1,
): FittedRhythm {
  const { count, eighths } = getMeterBeats(meter);
  const requestedBeats = snapToWholeBeats(count * durationInBars);
  const beats = Number.isInteger(requestedBeats) ? requestedBeats : count;

  return fitRhythmToBeats(
    adaptRhythmToBeat(drums, eighths),
    beats,
    getBeatLength(eighths, sessionMeter),
  );
}

/** The beat a drum module counts: its own, or its bar's. */
export function getModuleBeatEighths(
  meter: RhythmMeter,
  { beatEighths }: Partial<RhythmLength>,
): BeatEighths {
  return beatEighths ?? getMeterBeats(meter).eighths;
}

/** The other beat a drum module can count, instead of eighths. */
export function getLongBeatEighths(meter: RhythmMeter) {
  return getMeterBeats(meter).eighths === 3 ? 3 : 2;
}

/** A length to save. A beat that is simply the bar's own is left out. */
export function createRhythmLength(
  beats: number,
  eighths: BeatEighths,
  meter: RhythmMeter,
): RhythmLength {
  const followsBar = eighths !== 1 && eighths === getMeterBeats(meter).eighths;

  return {
    ...(followsBar || eighths === 3 ? {} : { beatEighths: eighths }),
    beats,
  };
}

/** Counts the same length in another beat, as closely as whole beats allow. */
export function convertRhythmBeats(
  beats: number,
  from: BeatEighths,
  to: BeatEighths,
) {
  return Math.min(
    getRhythmMaxBeats(to),
    Math.max(1, Math.round((beats * from) / to)),
  );
}

/** What a drum module plays: beats of its own, or its bar's. */
export function getRhythmModuleRhythm(
  meter: RhythmMeter,
  sessionMeter: RhythmMeter,
  drums: RhythmRecipe,
  length: Partial<RhythmLength>,
): FittedRhythm {
  if (length.beats === undefined) {
    return getBarMeterRhythm(meter, sessionMeter, drums);
  }

  const eighths = getModuleBeatEighths(meter, length);
  return fitRhythmToBeats(
    adaptRhythmToBeat(drums, eighths),
    length.beats,
    getBeatLength(eighths, sessionMeter),
  );
}

/** Drums as they play in a bar, for showing and choosing their settings. */
export function getRhythmInMeter(drums: RhythmRecipe, meter: RhythmMeter) {
  return getBarMeterRhythm(meter, meter, drums);
}

/** Counts whole bars in, one click for each beat they are felt in. */
export function getBarMeterCountIn(sessionMeter: RhythmMeter, bars: number) {
  return {
    durationBeats: getBarMeterTempoBeats(sessionMeter, sessionMeter) * bars,
    pulses: getMeterBeats(sessionMeter).count * bars,
  };
}
