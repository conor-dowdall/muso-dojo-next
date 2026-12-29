import {
  fitRhythmToBeats,
  type FittedRhythm,
  type RhythmMeter,
  type RhythmRecipe,
} from "@/data/rhythmPresets";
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

/** The beats a bar is felt in: 6/8 has two, each lasting three eighths. */
function getFeltBeats({ beats, beatUnit }: RhythmMeter) {
  return beatUnit === 8 && beats === 6
    ? { count: 2, eighths: 3 }
    : { count: beats, eighths: 8 / beatUnit };
}

/**
 * Tempo counts dotted quarters in a 6/8 Session and quarter notes in any other.
 * Eighth notes therefore keep their speed through bars that differ.
 */
function getTempoBeatEighths(sessionMeter: RhythmMeter) {
  const { count, eighths } = getFeltBeats(sessionMeter);
  return count === 2 && eighths === 3 ? 3 : 2;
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

/** One felt beat of a bar, in beats of the tempo. */
function getFeltBeatLength(meter: RhythmMeter, sessionMeter: RhythmMeter) {
  return getFeltBeats(meter).eighths / getTempoBeatEighths(sessionMeter);
}

/**
 * How far apart automatic Backing Notes are, in beats of the tempo. They play
 * every beat the bar is felt in.
 */
export const getAutomaticNoteSpacing = getFeltBeatLength;

/**
 * Fits drums to a bar, or to a chord's share of one. This is the only place
 * drums are given a length.
 */
export function getBarMeterRhythm(
  meter: RhythmMeter,
  sessionMeter: RhythmMeter,
  drums: RhythmRecipe,
  durationInBars = 1,
): FittedRhythm {
  const { count, eighths } = getFeltBeats(meter);
  const requestedBeats = snapToWholeBeats(count * durationInBars);
  const beats = Number.isInteger(requestedBeats) ? requestedBeats : count;
  const beatLength = getFeltBeatLength(meter, sessionMeter);

  if (!meterSetsTimekeeperPattern(meter)) {
    return fitRhythmToBeats(drums, beats, beatLength);
  }

  return fitRhythmToBeats(
    {
      ...drums,
      // Drive plays between the beats, which is too busy between eighths.
      groove: drums.groove === "bluegrass" ? "kit" : drums.groove,
      timekeeper: {
        ...drums.timekeeper,
        feel: drums.timekeeper.feel === "off" ? "off" : "straight",
        subdivision: eighths === 3 ? "3-per-beat" : "1-per-beat",
      },
    },
    beats,
    beatLength,
  );
}

/** Drums as they play in a bar, for showing and choosing their settings. */
export function getRhythmInMeter(drums: RhythmRecipe, meter: RhythmMeter) {
  return getBarMeterRhythm(meter, meter, drums);
}

/** In eighth-note bars the timekeeper plays the bar's own eighth notes. */
export function meterSetsTimekeeperPattern({ beatUnit }: RhythmMeter) {
  return beatUnit === 8;
}

/** Counts whole bars in, one click for each beat they are felt in. */
export function getBarMeterCountIn(sessionMeter: RhythmMeter, bars: number) {
  return {
    durationBeats: getBarMeterTempoBeats(sessionMeter, sessionMeter) * bars,
    pulses: getFeltBeats(sessionMeter).count * bars,
  };
}
