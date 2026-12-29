export function formatBeatCount(beats: number) {
  return beats.toLocaleString(undefined, { maximumFractionDigits: 3 });
}

export function formatPartLengthBeats(lengthBeats: number) {
  return `${formatBeatCount(lengthBeats)} ${lengthBeats === 1 ? "Beat" : "Beats"}`;
}
