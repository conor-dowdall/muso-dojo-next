export function formatPartLengthBeats(lengthBeats: number) {
  const label = lengthBeats.toLocaleString(undefined, {
    maximumFractionDigits: 3,
  });

  return `${label} ${lengthBeats === 1 ? "Beat" : "Beats"}`;
}
