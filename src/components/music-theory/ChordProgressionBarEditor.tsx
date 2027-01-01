import {
  type ChordCollectionKey,
  type ChordRootDegree,
} from "@musodojo/music-theory-data";
import { useId, useState, type CSSProperties, type Ref } from "react";
import { Button } from "@/components/ui/buttons/Button";
import { OptionButton } from "@/components/ui/buttons/OptionButton";
import {
  ChartBoxContent,
  ChartBoxTitle,
} from "@/components/ui/chart-box/ChartBox";
import {
  DisclosureListPanel,
  DisclosureListPanelActions,
} from "@/components/ui/disclosure-list/DisclosureList";
import { OverflowMenuButton } from "@/components/ui/object-menu";
import { SettingGroup } from "@/components/ui/setting-group/SettingGroup";
import { getRhythmBeatGroups, type RhythmMeter } from "@/data/rhythmPresets";
import { getChordRomanSymbol } from "@/data/chordTypes";
import {
  getCustomProgressionBarPositionCount,
  getPlacesPerBeat,
  type CustomChordProgressionDraftBar,
} from "@/utils/music-theory/customChordProgressions";
import { formatBarMeter } from "@/utils/rhythm/barMeter";
import { ChordDegreePicker } from "./ChordDegreePicker";
import { ChordSymbol } from "./ChordSymbol";
import { ChordTypePicker } from "./ChordTypePicker";
import styles from "./ChordProgressionBarEditor.module.css";

/** What to add to a beat's number, for each place within it. */
const beatFractions: Record<number, readonly string[]> = {
  1: [""],
  2: ["", "½"],
  3: ["", "⅓", "⅔"],
  4: ["", "¼", "½", "¾"],
};

/**
 * Where the pulse of a bar falls, counted in beats. Eighth notes are felt in
 * groups, so only the first of each group counts.
 */
function getPulseBeats({ beats, beatUnit }: RhythmMeter) {
  if (beatUnit === 4) return Array.from({ length: beats }, (_, beat) => beat);

  let start = 0;
  return getRhythmBeatGroups(beats).map((group) => {
    const pulse = start;
    start += group;
    return pulse;
  });
}

/** Columns for as few rows as fit, each starting on a beat. */
function getColumnCount(
  beats: number,
  placesPerBeat: number,
  maxColumns: number,
) {
  let rows = 1;
  while (rows < beats && Math.ceil(beats / rows) * placesPerBeat > maxColumns) {
    rows += 1;
  }
  return Math.ceil(beats / rows) * placesPerBeat;
}

function getChordStarts(bar: CustomChordProgressionDraftBar) {
  const positionCount = getCustomProgressionBarPositionCount(bar);
  let elapsedInBars = 0;

  return bar.chords.map(({ durationInBars }) => {
    const start = Math.round(elapsedInBars * positionCount);
    elapsedInBars += durationInBars;
    return start;
  });
}

function ChordPanel({
  canRemove,
  chord,
  isShowingMoreChords,
  onChange,
  onClose,
  onRemove,
  onShowMoreChordsChange,
}: {
  canRemove: boolean;
  /** Missing until a chord is chosen for an empty place. */
  chord?: CustomChordProgressionDraftBar["chords"][number];
  onChange: (
    degree: ChordRootDegree,
    chordCollectionKey: ChordCollectionKey,
  ) => void;
  isShowingMoreChords: boolean;
  onClose: () => void;
  onRemove: () => void;
  onShowMoreChordsChange: (isShowingMore: boolean) => void;
}) {
  // The type a new chord will have, until there is one to ask.
  const [newType, setNewType] = useState<ChordCollectionKey>("major");
  const type = chord?.chordCollectionKey ?? newType;
  return (
    <div className={styles.panel}>
      <SettingGroup headingLevel="h4" label="Chord">
        <ChordDegreePicker
          chordCollectionKey={type}
          value={chord?.degree}
          onChange={(degree) => onChange(degree, type)}
        />
      </SettingGroup>
      <SettingGroup headingLevel="h4" label="Chord Type">
        <ChordTypePicker
          isShowingMore={isShowingMoreChords}
          value={type}
          onChange={(nextType) => {
            if (chord) onChange(chord.degree, nextType);
            else setNewType(nextType);
          }}
          onShowMoreChange={onShowMoreChordsChange}
        />
      </SettingGroup>
      <DisclosureListPanelActions>
        <Button
          disabled={!canRemove}
          label="Remove Chord"
          size="sm"
          tone="danger"
          onClick={onRemove}
        />
        <Button label="Close" size="sm" onClick={onClose} />
      </DisclosureListPanelActions>
    </div>
  );
}

/**
 * A bar as its Chart shows it, with a place for a chord on every beat. Its menu
 * holds the rest, and it can be dragged among the others.
 */
export function ChordProgressionBarEditor({
  bar,
  barIndex,
  barRef,
  isMenuOpen,
  isShowingMoreChords,
  meterChanges,
  openPosition,
  onChooseChord,
  onOpenMenu,
  onOpenPositionChange,
  onRemoveChord,
  onShowMoreChordsChange,
}: {
  bar: CustomChordProgressionDraftBar;
  barIndex: number;
  barRef?: Ref<HTMLLIElement>;
  isMenuOpen: boolean;
  /** Kept for the whole progression, so the chords stay out once shown. */
  isShowingMoreChords: boolean;
  /** Whether the time signature differs from the bar before. */
  meterChanges: boolean;
  /** The place whose chord is being chosen. */
  openPosition: number | undefined;
  onChooseChord: (
    positionIndex: number,
    degree: ChordRootDegree,
    chordCollectionKey: ChordCollectionKey,
  ) => void;
  onOpenMenu: () => void;
  onOpenPositionChange: (positionIndex: number | undefined) => void;
  onRemoveChord: (chordIndex: number) => void;
  onShowMoreChordsChange: (isShowingMore: boolean) => void;
}) {
  const panelId = useId();
  const barNumber = barIndex + 1;
  const meterLabel = formatBarMeter(bar.meter);
  const positionCount = getCustomProgressionBarPositionCount(bar);
  const placesPerBeat = Math.max(1, getPlacesPerBeat(bar));
  const pulsePositions = getPulseBeats(bar.meter).map(
    (beat) => beat * placesPerBeat,
  );
  const positionsStyle = {
    "--columns": Math.min(
      positionCount,
      getColumnCount(bar.meter.beats, placesPerBeat, 8),
    ),
    "--narrow-columns": Math.min(
      positionCount,
      getColumnCount(bar.meter.beats, placesPerBeat, 4),
    ),
  } as CSSProperties;
  const chordStarts = getChordStarts(bar);
  const openChordIndex =
    openPosition === undefined ? -1 : chordStarts.indexOf(openPosition);

  return (
    <li
      ref={barRef}
      aria-label={`Bar ${barNumber}, ${meterLabel}`}
      className={styles.bar}
      data-reorder-id={barIndex}
    >
      <div className={styles.row}>
        <div className={styles.box}>
          <ChartBoxTitle
            details={[meterChanges ? meterLabel : undefined]}
            number={String(barNumber)}
          />
          <div
            aria-label={`Chords in bar ${barNumber}`}
            className={styles.positions}
            role="group"
            style={positionsStyle}
          >
            {Array.from({ length: positionCount }, (_, positionIndex) => {
              const chord = bar.chords[chordStarts.indexOf(positionIndex)];
              const symbol =
                chord &&
                getChordRomanSymbol(chord.degree, chord.chordCollectionKey);
              const beat = `beat ${Math.floor(positionIndex / placesPerBeat) + 1}${beatFractions[placesPerBeat]?.[positionIndex % placesPerBeat] ?? ""}`;
              const isOpen = openPosition === positionIndex;

              return (
                <OptionButton
                  key={positionIndex}
                  aria-controls={isOpen ? panelId : undefined}
                  aria-expanded={isOpen}
                  aria-label={
                    symbol
                      ? `Edit ${symbol} on ${beat} of bar ${barNumber}`
                      : `Add a chord on ${beat} of bar ${barNumber}`
                  }
                  className={styles.position}
                  data-chord-start={symbol ? true : undefined}
                  density="compact"
                  label={
                    <ChartBoxContent
                      name={
                        chord?.degree ??
                        (pulsePositions.includes(positionIndex) ? "/" : "·")
                      }
                      subtitle={symbol ? <ChordSymbol symbol={symbol} /> : null}
                    />
                  }
                  presentation="tile"
                  selected={isOpen}
                  selectionSemantics="visual"
                  onClick={() =>
                    onOpenPositionChange(isOpen ? undefined : positionIndex)
                  }
                />
              );
            })}
          </div>
        </div>
        <OverflowMenuButton
          aria-haspopup="dialog"
          aria-label={`Bar ${barNumber} menu. Time signature ${meterLabel}`}
          className={styles.menuButton}
          selected={isMenuOpen}
          selectionSemantics="visual"
          size="xl"
          onClick={onOpenMenu}
        />
      </div>

      <DisclosureListPanel
        data-reorder-ignore
        id={panelId}
        isOpen={openPosition !== undefined}
        variant="menu"
      >
        {openPosition === undefined ? null : (
          <ChordPanel
            key={openPosition}
            canRemove={openChordIndex >= 0 && bar.chords.length > 1}
            chord={bar.chords[openChordIndex]}
            isShowingMoreChords={isShowingMoreChords}
            onShowMoreChordsChange={onShowMoreChordsChange}
            onChange={(degree, type) =>
              onChooseChord(openPosition, degree, type)
            }
            onClose={() => onOpenPositionChange(undefined)}
            onRemove={() => onRemoveChord(openChordIndex)}
          />
        )}
      </DisclosureListPanel>
    </li>
  );
}
