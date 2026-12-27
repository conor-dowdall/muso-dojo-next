/**
 * The one place that decides how tempo is written. Lowercase and unspaced, so
 * it stays compact and the number leads.
 */
export const TEMPO_UNIT = "bpm";

export function formatTempo(tempoBpm: number) {
  return `${tempoBpm}${TEMPO_UNIT}`;
}
