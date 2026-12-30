import {
  chordProgression,
  type ChordCollectionKey,
  type ChordRootDegree,
} from "@musodojo/music-theory-data";

/**
 * The chords a progression can be written with: every one of three or four
 * notes. A backing track seldom has time for more. Each row is a family.
 */
export const customProgressionChordChoices = [
  { chordCollectionKey: "major", label: "Major", name: "Major" },
  { chordCollectionKey: "major6", label: "Maj 6", name: "Major 6" },
  { chordCollectionKey: "major7", label: "Maj 7", name: "Major 7" },
  { chordCollectionKey: "majorAdd9", label: "Add 9", name: "Major Add 9" },

  { chordCollectionKey: "minor", label: "Minor", name: "Minor" },
  { chordCollectionKey: "minor6", label: "Min 6", name: "Minor 6" },
  { chordCollectionKey: "minor7", label: "Min 7", name: "Minor 7" },
  { chordCollectionKey: "minorAdd9", label: "Min Add 9", name: "Minor Add 9" },

  { chordCollectionKey: "dominant7", label: "Dom 7", name: "Dominant 7" },
  { chordCollectionKey: "diminishedTriad", label: "Dim", name: "Diminished" },
  { chordCollectionKey: "diminished7", label: "Dim 7", name: "Diminished 7" },
  {
    chordCollectionKey: "halfDiminished7",
    label: "Half-Dim 7",
    name: "Half-Diminished 7",
  },

  {
    chordCollectionKey: "minorMajor7",
    label: "Min Maj 7",
    name: "Minor Major 7",
  },
  { chordCollectionKey: "augmentedTriad", label: "Aug", name: "Augmented" },
  { chordCollectionKey: "augmented7", label: "Aug 7", name: "Augmented 7" },
  {
    chordCollectionKey: "augmentedMajor7",
    label: "Aug Maj 7",
    name: "Augmented Major 7",
  },
] as const satisfies readonly {
  chordCollectionKey: ChordCollectionKey;
  /** Short enough for four to share a row on a phone. */
  label: string;
  name: string;
}[];

const customChordProgressionChordCollectionKeySet = new Set<string>(
  customProgressionChordChoices.map(
    ({ chordCollectionKey }) => chordCollectionKey,
  ),
);

export function isCustomChordProgressionChordCollectionKey(
  value: unknown,
): value is ChordCollectionKey {
  return (
    typeof value === "string" &&
    customChordProgressionChordCollectionKeySet.has(value)
  );
}

export function getChordRomanSymbol(
  degree: ChordRootDegree,
  chordCollectionKey: ChordCollectionKey,
) {
  return (
    chordProgression.getDirectRomanSymbols({
      chords: [{ chordCollectionKey, degree, durationInBars: 1 }],
    })[0] ?? degree
  );
}
