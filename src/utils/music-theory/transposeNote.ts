import {
  enharmonicRootNoteGroups,
  getNoteIntegerFromString,
  type NoteName,
  type RootNote,
} from "@musodojo/music-theory-data";

const LETTERS = ["C", "D", "E", "F", "G", "A", "B"] as const;
const ACCIDENTALS = ["𝄫", "♭", "", "♯", "𝄪"] as const;

function modulo(value: number, size: number) {
  return ((value % size) + size) % size;
}

function getLetterIndex(note: NoteName) {
  return LETTERS.findIndex((letter) => note.startsWith(letter));
}

/**
 * Moves a note from one key to another, keeping its place in the key: the
 * second of G is A, and the second of B is C♯ rather than D♭.
 */
export function transposeNote(
  note: NoteName,
  fromKey: RootNote,
  toKey: RootNote,
): NoteName {
  if (fromKey === toKey) return note;

  const letter =
    LETTERS[
      modulo(
        getLetterIndex(note) - getLetterIndex(fromKey) + getLetterIndex(toKey),
        LETTERS.length,
      )
    ]!;
  const pitch = modulo(
    getNoteIntegerFromString(note)! -
      getNoteIntegerFromString(fromKey)! +
      getNoteIntegerFromString(toKey)!,
    12,
  );
  const shift = modulo(pitch - getNoteIntegerFromString(letter)! + 6, 12) - 6;
  const accidental = ACCIDENTALS[shift + 2];

  // Beyond a double accidental there is no such spelling, so use a plain one.
  return accidental === undefined
    ? enharmonicRootNoteGroups[pitch]![0]!
    : (`${letter}${accidental}` as NoteName);
}
