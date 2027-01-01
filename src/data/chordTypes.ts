import {
  chordCollectionFamilies,
  chordProgression,
  getChordCollectionKeysByClassification,
  isChordCollectionKey,
  noteCollection,
  type ChordCollectionKey,
  type ChordRootDegree,
  type NoteCollectionKey,
} from "@musodojo/music-theory-data";

/** The chords most songs are made of, which come before all the others. */
export const mainChordTypes = [
  "major",
  "minor",
  "dominant7",
] as const satisfies readonly ChordCollectionKey[];

/** Short enough for three to share a row on a phone, and in full. */
const chordTypeNames = {
  major: { label: "Major", name: "Major" },
  major6: { label: "Maj 6", name: "Major 6" },
  major7: { label: "Maj 7", name: "Major 7" },
  major9: { label: "Maj 9", name: "Major 9" },
  majorAdd9: { label: "Add 9", name: "Major Add 9" },
  major6Add9: { label: "Maj 6/9", name: "Major 6/9" },
  minor: { label: "Minor", name: "Minor" },
  minor6: { label: "Min 6", name: "Minor 6" },
  minor7: { label: "Min 7", name: "Minor 7" },
  minorMajor7: { label: "Min Maj 7", name: "Minor Major 7" },
  minor9: { label: "Min 9", name: "Minor 9" },
  minorAdd9: { label: "Min Add 9", name: "Minor Add 9" },
  minor6Add9: { label: "Min 6/9", name: "Minor 6/9" },
  dominant7: { label: "Dom 7", name: "Dominant 7" },
  dominant9: { label: "Dom 9", name: "Dominant 9" },
  dominant11: { label: "Dom 11", name: "Dominant 11" },
  dominant13: { label: "Dom 13", name: "Dominant 13" },
  diminishedTriad: { label: "Dim", name: "Diminished" },
  diminished7: { label: "Dim 7", name: "Diminished 7" },
  halfDiminished7: { label: "Half-Dim 7", name: "Half-Diminished 7" },
  augmentedTriad: { label: "Aug", name: "Augmented" },
  augmented7: { label: "Aug 7", name: "Augmented 7" },
  augmentedMajor7: { label: "Aug Maj 7", name: "Augmented Major 7" },
} as const satisfies Record<
  ChordCollectionKey,
  { label: string; name: string }
>;

export function getChordTypeNames(chordCollectionKey: ChordCollectionKey) {
  return chordTypeNames[chordCollectionKey];
}

export function isMainChordType(chordCollectionKey: ChordCollectionKey) {
  return mainChordTypes.some((key) => key === chordCollectionKey);
}

const chordFamilyTitles = {
  major: "Major",
  minor: "Minor",
  dominant: "Dominant",
  diminished: "Diminished",
  augmented: "Augmented",
} as const satisfies Record<(typeof chordCollectionFamilies)[number], string>;

/** Every other chord, each family together. */
export const moreChordTypes = chordCollectionFamilies.map((family) => ({
  chordTypes: getChordCollectionKeysByClassification({ family }).filter(
    (key) => !isMainChordType(key),
  ),
  family,
  title: chordFamilyTitles[family],
}));

/**
 * What a Part's chord or scale is called where its kind isn't plain to see,
 * since a chord and a scale can both be major or minor.
 */
export function getNoteCollectionTitle(key: NoteCollectionKey) {
  if (isChordCollectionKey(key)) {
    return key === "major" || key === "minor"
      ? `${chordTypeNames[key].label} Chord`
      : chordTypeNames[key].label;
  }
  const name = noteCollection.getDisplayName(key);
  return key === "ionian" || key === "aeolian" ? `${name} Scale` : name;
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
