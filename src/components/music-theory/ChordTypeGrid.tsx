import {
  noteCollection,
  type ChordCollectionKey,
} from "@musodojo/music-theory-data";
import { OptionButton } from "@/components/ui/buttons/OptionButton";
import { ChoiceGrid } from "@/components/ui/choice-grid/ChoiceGrid";
import { SettingGroup } from "@/components/ui/setting-group/SettingGroup";
import {
  getChordTypeNames,
  mainChordTypes,
  moreChordTypes,
} from "@/data/chordTypes";
import styles from "./ChordTypeGrid.module.css";

interface ChordTypeGridProps {
  /** For study, where what a chord is made of matters. */
  showIntervals?: boolean;
  value: string | undefined;
  onChange: (chordType: ChordCollectionKey) => void;
}

function ChordTypeTiles({
  ariaLabel,
  chordTypes,
  isMain = false,
  showIntervals = false,
  value,
  onChange,
}: ChordTypeGridProps & {
  ariaLabel: string;
  chordTypes: readonly ChordCollectionKey[];
  isMain?: boolean;
}) {
  return (
    <ChoiceGrid ariaLabel={ariaLabel} columns={mainChordTypes.length}>
      {chordTypes.map((chordType) => {
        const { label, name } = getChordTypeNames(chordType);
        const intervals = noteCollection.getIntervals(chordType).join(" ");

        return (
          <OptionButton
            key={chordType}
            aria-label={`Use ${name} chord`}
            className={styles.chordType}
            density={isMain ? "comfortable" : "compact"}
            label={label}
            labelProps={{ titleSize: isMain ? "base" : "sm" }}
            presentation="tile"
            selected={value === chordType}
            subtitle={showIntervals ? intervals : undefined}
            onClick={() => onChange(chordType)}
          />
        );
      })}
    </ChoiceGrid>
  );
}

/** Major, Minor and Dom 7, which make up most songs. */
export function MainChordTypes(props: ChordTypeGridProps) {
  return (
    <ChordTypeTiles
      {...props}
      ariaLabel="Chord type"
      chordTypes={mainChordTypes}
      isMain
    />
  );
}

/** The other chords, each family under its own name. */
export function MoreChordTypes({
  headingLevel,
  ...props
}: ChordTypeGridProps & { headingLevel: "h3" | "h4" }) {
  return (
    <div className={styles.families}>
      {moreChordTypes.map(({ chordTypes, family, title }) => (
        <SettingGroup key={family} headingLevel={headingLevel} label={title}>
          <ChordTypeTiles
            {...props}
            ariaLabel={`More ${family} chords`}
            chordTypes={chordTypes}
          />
        </SettingGroup>
      ))}
    </div>
  );
}
