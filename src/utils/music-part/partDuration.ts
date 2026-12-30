import { RHYTHM_MAX_BEATS } from "@/data/rhythmPresets";

/** Every division below goes into this evenly, so a bar's chords fill it. */
export const PART_DURATION_CHART_BAR_UNITS = 10_080;

/** Chords can start on beats, or on halves, thirds or quarters of them. */
const MAX_PLACES_PER_BEAT = 4;

/** Every number of equal places that a bar's chords can start on. */
export const barDivisions: readonly number[] = [
  ...new Set(
    Array.from({ length: RHYTHM_MAX_BEATS }, (_, beatIndex) =>
      Array.from(
        { length: MAX_PLACES_PER_BEAT },
        (_, placeIndex) => (beatIndex + 1) * (placeIndex + 1),
      ),
    ).flat(),
  ),
].toSorted((left, right) => left - right);

const DURATION_EPSILON = 0.000_001;
const DURATION_PRECISION = 1_000_000;

function roundDuration(value: number) {
  return Math.round(value * DURATION_PRECISION) / DURATION_PRECISION;
}

function isDefaultBarDuration(value: number) {
  return Math.abs(value - 1) <= DURATION_EPSILON;
}

/** A share of a bar that is not on one of its places was not authored here. */
function isBarFraction(value: number) {
  return barDivisions.some((denominator) => {
    const numerator = Math.round(value * denominator);

    return (
      numerator > 0 &&
      Math.abs(value - numerator / denominator) <= DURATION_EPSILON
    );
  });
}

export function getPartDurationChartUnits(durationInBars: number | undefined) {
  const normalizedDuration = getPartDurationInBars(durationInBars);

  return Math.max(
    1,
    Math.min(
      PART_DURATION_CHART_BAR_UNITS,
      Math.round(normalizedDuration * PART_DURATION_CHART_BAR_UNITS),
    ),
  );
}

export function isPartialPartDuration(durationInBars: number | undefined) {
  const normalizedDuration = normalizePartDurationInBars(durationInBars);

  return normalizedDuration !== undefined && normalizedDuration < 1;
}

export function normalizePartDurationInBars(value: unknown) {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return undefined;
  }

  const durationInBars = roundDuration(value);

  if (isDefaultBarDuration(durationInBars) || !isBarFraction(durationInBars)) {
    return undefined;
  }

  return durationInBars;
}

export function getPartDurationInBars(durationInBars: number | undefined) {
  return normalizePartDurationInBars(durationInBars) ?? 1;
}
