import {
  type ChordCollectionKey,
  type ChordRootDegree,
} from "@musodojo/music-theory-data";
import { OptionButton } from "@/components/ui/buttons/OptionButton";
import { ChoiceGrid } from "@/components/ui/choice-grid/ChoiceGrid";
import { getChordRomanSymbol } from "@/data/chordTypes";
import {
  customChordProgressionFlatDegrees,
  customChordProgressionSharpDegrees,
} from "@/utils/music-theory/customChordProgressions";
import { ChordSymbol } from "./ChordSymbol";
import styles from "./ChordDegreePicker.module.css";

const scaleSteps = [1, 2, 3, 4, 5, 6, 7] as const;

const offeredDegrees = [
  ...customChordProgressionSharpDegrees,
  ...customChordProgressionFlatDegrees,
];

/** A column for each step, as RootNoteGrid has one for each letter. */
const gridDegrees = ["♯", "", "♭"].flatMap((accidental) =>
  scaleSteps.flatMap((step) => {
    const degree = offeredDegrees.find(
      (offered) => offered === `${accidental}${step}`,
    );
    return degree ? { degree, step } : [];
  }),
);

/**
 * Every degree a chord can be built on, as its number and the chord it gives.
 * Steps a semitone apart have no sharp or flat between them, as on a piano.
 */
export function ChordDegreePicker({
  chordCollectionKey,
  value,
  onChange,
}: {
  chordCollectionKey: ChordCollectionKey;
  value?: ChordRootDegree;
  onChange: (degree: ChordRootDegree) => void;
}) {
  return (
    <ChoiceGrid ariaLabel="Chord" columns={scaleSteps.length}>
      {gridDegrees.map(({ degree, step }) => {
        const symbol = getChordRomanSymbol(degree, chordCollectionKey);

        return (
          <OptionButton
            key={degree}
            aria-label={`Use ${degree} (${symbol})`}
            className={styles.degree}
            density="compact"
            label={degree}
            labelProps={{ titleSize: "lg", titleWeight: "semibold" }}
            presentation="tile"
            selected={value === degree}
            style={{ gridColumn: step }}
            subtitle={<ChordSymbol symbol={symbol} />}
            onClick={() => onChange(degree)}
          />
        );
      })}
    </ChoiceGrid>
  );
}
