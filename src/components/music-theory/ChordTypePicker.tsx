import { useId } from "react";
import { type ChordCollectionKey } from "@musodojo/music-theory-data";
import { OptionButton } from "@/components/ui/buttons/OptionButton";
import { getChordTypeNames, isMainChordType } from "@/data/chordTypes";
import { MainChordTypes, MoreChordTypes } from "./ChordTypeGrid";

/** The main chords, and every other one a press away. */
export function ChordTypePicker({
  isShowingMore,
  value,
  onChange,
  onShowMoreChange,
}: {
  isShowingMore: boolean;
  value: ChordCollectionKey;
  onChange: (value: ChordCollectionKey) => void;
  onShowMoreChange: (isShowingMore: boolean) => void;
}) {
  const moreId = useId();
  // While the others are out of view, the row stands in for the one in use.
  const hiddenChoice =
    !isShowingMore && !isMainChordType(value)
      ? getChordTypeNames(value)
      : undefined;

  return (
    <>
      <MainChordTypes value={value} onChange={onChange} />
      <OptionButton
        aria-controls={isShowingMore ? moreId : undefined}
        aria-expanded={isShowingMore}
        aria-label={
          hiddenChoice
            ? `More Chords, ${hiddenChoice.name} selected`
            : "More Chords"
        }
        density="compact"
        disclosureState={isShowingMore ? "open" : "closed"}
        label="More Chords"
        labelProps={{ titleSize: "sm" }}
        presentation="list"
        preview={hiddenChoice?.label}
        selected={hiddenChoice !== undefined}
        selectionSemantics="visual"
        onClick={() => onShowMoreChange(!isShowingMore)}
      />
      {isShowingMore ? (
        <div id={moreId}>
          <MoreChordTypes headingLevel="h4" value={value} onChange={onChange} />
        </div>
      ) : null}
    </>
  );
}
