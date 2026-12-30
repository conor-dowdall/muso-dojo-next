import {
  type ChordCollectionKey,
  type ChordRootDegree,
} from "@musodojo/music-theory-data";
import { OptionButton } from "@/components/ui/buttons/OptionButton";
import { getChordRomanSymbol } from "@/data/customChordProgressionChordQualities";
import {
  customChordProgressionFlatDegrees,
  customChordProgressionSharpDegrees,
} from "@/utils/music-theory/customChordProgressions";
import { type Accidental } from "./AccidentalToggle";
import styles from "./ChordDegreePicker.module.css";

export function getChordDegrees(accidental: Accidental) {
  return accidental === "flat"
    ? customChordProgressionFlatDegrees
    : customChordProgressionSharpDegrees;
}

/**
 * All twelve degrees in order, none more at home in the key than another. Each
 * shows the chord it gives in the chosen type.
 */
export function ChordDegreePicker({
  accidental,
  chordCollectionKey,
  value,
  onChange,
}: {
  accidental: Accidental;
  chordCollectionKey: ChordCollectionKey;
  value?: ChordRootDegree;
  onChange: (degree: ChordRootDegree) => void;
}) {
  return (
    <div aria-label="Chord" className={styles.degrees} role="group">
      {getChordDegrees(accidental).map((degree, index) => {
        const symbol = getChordRomanSymbol(degree, chordCollectionKey);

        return (
          <OptionButton
            key={index}
            aria-label={`Use ${degree} (${symbol})`}
            className={styles.degree}
            density="compact"
            label={degree}
            labelProps={{ titleSize: "lg", titleWeight: "semibold" }}
            presentation="tile"
            selected={value === degree}
            subtitle={symbol}
            onClick={() => onChange(degree)}
          />
        );
      })}
    </div>
  );
}
