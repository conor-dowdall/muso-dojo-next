/**
 * Time-signature theory. Nothing here knows about drums, Loopers or this app,
 * so all of it could belong to music-theory-data.
 */
export interface RhythmMeter {
  beatUnit: 4 | 8;
  beats: number;
}

/** The length of one felt beat: an eighth, a quarter or a dotted quarter. */
export type BeatEighths = 1 | 2 | 3;

/**
 * The beats a bar is felt in. Compound time signatures group their eighths in
 * threes, so 6/8 has two beats and 12/8 has four.
 */
export function getMeterBeats({ beats, beatUnit }: RhythmMeter): {
  count: number;
  eighths: BeatEighths;
} {
  if (beatUnit === 4) return { count: beats, eighths: 2 };

  return beats > 3 && beats % 3 === 0
    ? { count: beats / 3, eighths: 3 }
    : { count: beats, eighths: 1 };
}

/**
 * The beat that grouped eighths are felt in. Even threes make dotted quarters
 * and even fours make quarters, while uneven groups are counted in eighths.
 */
export function getGroupedBeatEighths(groups: readonly number[]): BeatEighths {
  if (groups.length < 2) return 1;
  if (groups.every((group) => group === 3)) return 3;
  return groups.every((group) => group === 4) ? 2 : 1;
}

const noteValueNames: Partial<Record<number, string>> = {
  4: "Quarter",
  8: "Eighth",
  16: "Sixteenth",
  32: "Thirty-Second",
  64: "Sixty-Fourth",
};

/** Names the notes that divide one beat equally, as they would be written. */
export function getNoteValueLabel(
  notesPerBeat: number,
  beatEighths: BeatEighths = 2,
) {
  /** How many of these notes last as long as a whole note. */
  const perWholeNote = (notesPerBeat * 8) / beatEighths;
  const plain = noteValueNames[perWholeNote];
  if (plain) return `${plain} Notes`;

  const dotted = noteValueNames[(perWholeNote * 3) / 2];
  if (dotted) return `Dotted ${dotted} Notes`;

  const triplet = noteValueNames[(perWholeNote * 2) / 3];
  if (triplet) return `${triplet}-Note Triplets`;

  return notesPerBeat % 7 === 0 ? "Septuplets" : "Quintuplets";
}
