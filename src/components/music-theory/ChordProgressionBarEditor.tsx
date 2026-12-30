import {
  type ChordCollectionKey,
  type ChordRootDegree,
} from "@musodojo/music-theory-data";
import { Copy, ListEnd, ListStart, Trash2 } from "lucide-react";
import { useState, type CSSProperties, type ReactNode, type Ref } from "react";
import { BarMeterPicker } from "@/components/rhythm/BarMeterPicker";
import { Button } from "@/components/ui/buttons/Button";
import { IconButton } from "@/components/ui/buttons/IconButton";
import { OptionButton } from "@/components/ui/buttons/OptionButton";
import {
  ControlHeader,
  ControlHeaderCluster,
} from "@/components/ui/control-header/ControlHeader";
import { DisclosureListPanelActions } from "@/components/ui/disclosure-list/DisclosureList";
import { Heading } from "@/components/ui/typography/Heading";
import { getRhythmBeatGroups, type RhythmMeter } from "@/data/rhythmPresets";
import { type ChordPlacement } from "@/types/custom-chord-progression";
import { getChordRomanSymbol } from "@/data/customChordProgressionChordQualities";
import {
  chordPlacements,
  getCustomProgressionBarPositionCount,
  getPlacesPerBeat,
  meterHasPlacement,
  setCustomProgressionBarMeter,
  type CustomChordProgressionDraftBar,
} from "@/utils/music-theory/customChordProgressions";
import { formatBarMeter } from "@/utils/rhythm/barMeter";
import { AccidentalToggle, type Accidental } from "./AccidentalToggle";
import { ChordDegreePicker, getChordDegrees } from "./ChordDegreePicker";
import { ChordQualityPicker } from "./ChordQualityPicker";
import styles from "./ChordProgressionBarEditor.module.css";

export type BarPanel =
  { kind: "chord"; positionIndex: number } | { kind: "meter" };

type BarChange = (bar: CustomChordProgressionDraftBar) => void;

const placementLabels: Record<ChordPlacement, string> = {
  bar: "Bars",
  beat: "Beats",
  "half-beat": "½ Beats",
  "third-beat": "⅓ Beats",
  "quarter-beat": "¼ Beats",
};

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

function PanelSection({
  actions,
  children,
  title,
}: {
  actions?: ReactNode;
  children: ReactNode;
  title: string;
}) {
  return (
    <div className={styles.section}>
      <div className={styles.sectionHeader}>
        <Heading as="h4" size="xs" variant="muted">
          {title}
        </Heading>
        {actions}
      </div>
      {children}
    </div>
  );
}

function MeterPanel({
  bar,
  barNumber,
  canUseForAllBars,
  hasOtherBars,
  onChange,
  onClose,
  onUseForAllBars,
}: {
  bar: CustomChordProgressionDraftBar;
  barNumber: number;
  canUseForAllBars: boolean;
  hasOtherBars: boolean;
  onChange: BarChange;
  onClose: () => void;
  onUseForAllBars: () => void;
}) {
  return (
    <div className={`${styles.panel} ${styles.meterPanel}`}>
      <PanelSection title="Time Signature">
        <BarMeterPicker
          ariaLabel={`Time signature choices for bar ${barNumber}`}
          isAvailable={(meter) =>
            setCustomProgressionBarMeter(bar, meter) !== undefined
          }
          value={bar.meter}
          onChange={(meter) => {
            const next = setCustomProgressionBarMeter(bar, meter);
            if (next) onChange(next);
          }}
        />
      </PanelSection>
      <PanelSection title="Chords Fall On">
        <div
          aria-label={`Where chords fall in bar ${barNumber}`}
          className={styles.placements}
          role="group"
        >
          {chordPlacements.map((placement) => {
            const next = meterHasPlacement(bar.meter, placement)
              ? setCustomProgressionBarMeter(bar, bar.meter, placement)
              : undefined;

            return (
              <OptionButton
                key={placement}
                className={styles.placement}
                density="compact"
                disabled={!next}
                label={placementLabels[placement]}
                labelProps={{ titleSize: "sm" }}
                presentation="tile"
                selected={bar.placement === placement}
                onClick={() => {
                  if (next) onChange(next);
                }}
              />
            );
          })}
        </div>
      </PanelSection>
      <DisclosureListPanelActions>
        {hasOtherBars ? (
          <Button
            disabled={!canUseForAllBars}
            label="Use for All Bars"
            size="sm"
            onClick={onUseForAllBars}
          />
        ) : null}
        <Button label="Close" size="sm" onClick={onClose} />
      </DisclosureListPanelActions>
    </div>
  );
}

function ChordPanel({
  accidental,
  canRemove,
  chord,
  onAccidentalChange,
  onChange,
  onClose,
  onRemove,
}: {
  accidental: Accidental;
  canRemove: boolean;
  /** Missing until a chord is chosen for an empty place. */
  chord?: CustomChordProgressionDraftBar["chords"][number];
  onAccidentalChange: (accidental: Accidental) => void;
  onChange: (
    degree: ChordRootDegree,
    chordCollectionKey: ChordCollectionKey,
  ) => void;
  onClose: () => void;
  onRemove: () => void;
}) {
  // The type a new chord will have, until there is one to ask.
  const [newType, setNewType] = useState<ChordCollectionKey>("major");
  const type = chord?.chordCollectionKey ?? newType;
  const changeAccidental = (nextAccidental: Accidental) => {
    onAccidentalChange(nextAccidental);
    if (!chord) return;

    const nextDegree =
      getChordDegrees(nextAccidental)[
        getChordDegrees(accidental).indexOf(chord.degree)
      ];
    if (nextDegree && nextDegree !== chord.degree) {
      onChange(nextDegree, chord.chordCollectionKey);
    }
  };

  return (
    <div className={`${styles.panel} ${styles.chordPanel}`}>
      <PanelSection
        actions={
          <AccidentalToggle value={accidental} onChange={changeAccidental} />
        }
        title="Chord"
      >
        <ChordDegreePicker
          accidental={accidental}
          chordCollectionKey={type}
          value={chord?.degree}
          onChange={(degree) => onChange(degree, type)}
        />
      </PanelSection>
      <PanelSection title="Chord Type">
        <ChordQualityPicker
          value={type}
          onChange={(nextType) => {
            if (chord) onChange(chord.degree, nextType);
            else setNewType(nextType);
          }}
        />
      </PanelSection>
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

export function ChordProgressionBarEditor({
  accidental,
  bar,
  barCount,
  barIndex,
  barRef,
  canDuplicate,
  canUseForAllBars,
  meterChanges,
  panel,
  onAccidentalChange,
  onChange,
  onChooseChord,
  onDuplicate,
  onMove,
  onPanelChange,
  onRemove,
  onRemoveChord,
  onUseForAllBars,
}: {
  accidental: Accidental;
  bar: CustomChordProgressionDraftBar;
  barCount: number;
  barIndex: number;
  barRef?: Ref<HTMLElement>;
  canDuplicate: boolean;
  /** Whether some other bar can take on this one's settings. */
  canUseForAllBars: boolean;
  /** Whether the time signature differs from the bar before. */
  meterChanges: boolean;
  panel: BarPanel | undefined;
  onAccidentalChange: (accidental: Accidental) => void;
  onChange: BarChange;
  onChooseChord: (
    positionIndex: number,
    degree: ChordRootDegree,
    chordCollectionKey: ChordCollectionKey,
  ) => void;
  onDuplicate: () => void;
  onMove: (direction: -1 | 1) => void;
  onPanelChange: (panel: BarPanel | undefined) => void;
  onRemove: () => void;
  onRemoveChord: (chordIndex: number) => void;
  onUseForAllBars: () => void;
}) {
  const barNumber = barIndex + 1;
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
  const selectedPosition =
    panel?.kind === "chord" ? panel.positionIndex : undefined;
  const selectedChordIndex =
    selectedPosition === undefined ? -1 : chordStarts.indexOf(selectedPosition);
  const closePanel = () => onPanelChange(undefined);

  return (
    <section
      ref={barRef}
      aria-label={`Bar ${barNumber}`}
      className={styles.bar}
    >
      <ControlHeader
        className={styles.header}
        primary={
          <>
            <span aria-hidden="true" className={styles.number}>
              {String(barNumber).padStart(2, "0")}
            </span>
            <Button
              aria-expanded={panel?.kind === "meter"}
              aria-label={`Time signature for bar ${barNumber}. Current: ${formatBarMeter(bar.meter)}`}
              className={styles.meter}
              data-changes={meterChanges || undefined}
              density="compact"
              label={formatBarMeter(bar.meter)}
              size="sm"
              onClick={() =>
                onPanelChange(
                  panel?.kind === "meter" ? undefined : { kind: "meter" },
                )
              }
            />
          </>
        }
        actions={
          <ControlHeaderCluster gap="cluster">
            <ControlHeaderCluster
              aria-label={`Reorder bar ${barNumber}`}
              role="group"
            >
              <IconButton
                aria-label={`Move bar ${barNumber} earlier`}
                disabled={barIndex === 0}
                icon={<ListStart />}
                size="sm"
                onClick={() => onMove(-1)}
              />
              <IconButton
                aria-label={`Move bar ${barNumber} later`}
                disabled={barIndex === barCount - 1}
                icon={<ListEnd />}
                size="sm"
                onClick={() => onMove(1)}
              />
            </ControlHeaderCluster>
            <ControlHeaderCluster
              aria-label={`Manage bar ${barNumber}`}
              role="group"
            >
              <IconButton
                aria-label={`Duplicate bar ${barNumber}`}
                disabled={!canDuplicate}
                icon={<Copy />}
                size="sm"
                onClick={onDuplicate}
              />
              <IconButton
                aria-label={`Remove bar ${barNumber}`}
                disabled={barCount === 1}
                icon={<Trash2 />}
                size="sm"
                tone="danger"
                onClick={onRemove}
              />
            </ControlHeaderCluster>
          </ControlHeaderCluster>
        }
      />

      {panel?.kind === "meter" ? (
        <MeterPanel
          bar={bar}
          barNumber={barNumber}
          canUseForAllBars={canUseForAllBars}
          hasOtherBars={barCount > 1}
          onChange={onChange}
          onClose={closePanel}
          onUseForAllBars={onUseForAllBars}
        />
      ) : null}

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
          const selected = selectedPosition === positionIndex;

          return (
            <OptionButton
              key={positionIndex}
              aria-label={
                symbol
                  ? `Edit ${symbol} on ${beat} of bar ${barNumber}`
                  : `Add a chord on ${beat} of bar ${barNumber}`
              }
              className={styles.position}
              data-chord-start={symbol ? true : undefined}
              density="compact"
              label={
                chord?.degree ??
                (pulsePositions.includes(positionIndex) ? "/" : "·")
              }
              labelProps={{ titleSize: "lg", titleWeight: "semibold" }}
              presentation="tile"
              selected={selected}
              subtitle={symbol}
              onClick={() =>
                onPanelChange(
                  selected ? undefined : { kind: "chord", positionIndex },
                )
              }
            />
          );
        })}
      </div>

      {selectedPosition === undefined ? null : (
        <ChordPanel
          key={selectedPosition}
          accidental={accidental}
          canRemove={selectedChordIndex >= 0 && bar.chords.length > 1}
          chord={bar.chords[selectedChordIndex]}
          onAccidentalChange={onAccidentalChange}
          onChange={(degree, type) =>
            onChooseChord(selectedPosition, degree, type)
          }
          onClose={closePanel}
          onRemove={() => onRemoveChord(selectedChordIndex)}
        />
      )}
    </section>
  );
}
