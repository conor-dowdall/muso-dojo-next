import { RHYTHM_MAX_BEATS } from "@/data/rhythmPresets";

export const PART_DURATION_CHART_BAR_UNITS = 420;

const DURATION_EPSILON = 0.000_001;
const DURATION_PRECISION = 1_000_000;

function roundDuration(value: number) {
  return Math.round(value * DURATION_PRECISION) / DURATION_PRECISION;
}

function isDefaultBarDuration(value: number) {
  return Math.abs(value - 1) <= DURATION_EPSILON;
}

/** Bars divide into at most eight, so any other length was not authored here. */
function isSimpleBarFraction(value: number) {
  return Array.from({ length: RHYTHM_MAX_BEATS }, (_, index) => index + 1).some(
    (denominator) => {
      const numerator = Math.round(value * denominator);

      return (
        numerator > 0 &&
        Math.abs(value - numerator / denominator) <= DURATION_EPSILON
      );
    },
  );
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

  if (
    isDefaultBarDuration(durationInBars) ||
    !isSimpleBarFraction(durationInBars)
  ) {
    return undefined;
  }

  return durationInBars;
}

export function getPartDurationInBars(durationInBars: number | undefined) {
  return normalizePartDurationInBars(durationInBars) ?? 1;
}
