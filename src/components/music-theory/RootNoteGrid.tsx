import {
  normalizeRootNoteString,
  noteLetters,
  type RootNote,
} from "@musodojo/music-theory-data";
import { OptionButton } from "@/components/ui/buttons/OptionButton";
import { ChoiceGrid } from "@/components/ui/choice-grid/ChoiceGrid";
import choiceGridStyles from "@/components/ui/choice-grid/ChoiceGrid.module.css";

/** A column for each letter: its sharp above it, and its flat below. */
const gridNotes = ["♯", "", "♭"].flatMap((accidental) =>
  noteLetters.flatMap(
    (letter) => normalizeRootNoteString(`${letter}${accidental}`) ?? [],
  ),
);

/** Every note a chord, a scale or a key can have, for any dialog that asks. */
export function RootNoteGrid({
  ariaLabel,
  isInherited = false,
  value,
  onChange,
}: {
  ariaLabel: string;
  /** Marked faintly while the note comes from somewhere else. */
  isInherited?: boolean;
  value: RootNote | undefined;
  onChange: (note: RootNote) => void;
}) {
  return (
    <ChoiceGrid ariaLabel={ariaLabel} columns={noteLetters.length}>
      {gridNotes.map((note) => (
        <OptionButton
          key={note}
          className={`${choiceGridStyles.tokenChoice} ${choiceGridStyles.narrowTokenChoice}`}
          data-inherited={isInherited && note === value ? true : undefined}
          density="compact"
          label={note}
          presentation="tile"
          selected={!isInherited && note === value}
          onClick={() => onChange(note)}
        />
      ))}
    </ChoiceGrid>
  );
}
