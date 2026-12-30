import { type ChordCollectionKey } from "@musodojo/music-theory-data";
import { OptionButton } from "@/components/ui/buttons/OptionButton";
import { customProgressionChordChoices } from "@/data/customChordProgressionChordQualities";
import styles from "./ChordQualityPicker.module.css";

export function ChordQualityPicker({
  value,
  onChange,
}: {
  value: ChordCollectionKey;
  onChange: (value: ChordCollectionKey) => void;
}) {
  return (
    <div aria-label="Chord type" className={styles.qualities} role="group">
      {customProgressionChordChoices.map(
        ({ chordCollectionKey, label, name }) => (
          <OptionButton
            key={chordCollectionKey}
            aria-label={`Use ${name} chord`}
            className={styles.quality}
            density="compact"
            label={label}
            labelProps={{ titleSize: "sm" }}
            presentation="tile"
            selected={value === chordCollectionKey}
            onClick={() => onChange(chordCollectionKey)}
          />
        ),
      )}
    </div>
  );
}
