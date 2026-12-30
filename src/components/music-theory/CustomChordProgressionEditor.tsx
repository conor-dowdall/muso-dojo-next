"use client";

import { type ChordProgression } from "@musodojo/music-theory-data";
import { Pencil, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/buttons/Button";
import {
  Dialog,
  DialogContent,
  DialogContentSection,
  DialogFooter,
  DialogFooterActionBar,
  DialogFooterActionGroup,
  DialogHeader,
} from "@/components/ui/dialog/Dialog";
import { NamedLibraryItemField } from "@/components/ui/named-library-item/NamedLibraryItemField";
import { Heading } from "@/components/ui/typography/Heading";
import {
  type SavedChordProgression,
  type SavedChordProgressionInput,
} from "@/types/custom-chord-progression";
import {
  CUSTOM_CHORD_PROGRESSION_MAX_BARS,
  createCustomProgressionBars,
  createCustomProgressionFromBars,
  matchCustomProgressionBar,
  normalizeCustomChordProgressionName,
  removeCustomProgressionDraftChord,
  selectCustomProgressionBarPosition,
  type CustomChordProgressionDraftBar,
} from "@/utils/music-theory/customChordProgressions";
import { DEFAULT_BAR_METER, barMetersAreEqual } from "@/utils/rhythm/barMeter";
import { type Accidental } from "./AccidentalToggle";
import {
  ChordProgressionBarEditor,
  type BarPanel,
} from "./ChordProgressionBarEditor";
import styles from "./CustomChordProgressionEditor.module.css";

interface CustomChordProgressionEditorProps {
  /** A name to start from, for a new progression. */
  initialName: string;
  /** The progression being edited. A new one starts with a single bar. */
  initialProgression?: SavedChordProgression;
  isNameAvailable: (name: string) => boolean;
  isOpen: boolean;
  onClose: () => void;
  onSave: (progression: SavedChordProgressionInput) => void;
}

/** Another bar carries on from the last, in the same time signature. */
function createTonicBar(
  previous?: CustomChordProgressionDraftBar,
): CustomChordProgressionDraftBar {
  return {
    chords: [{ chordCollectionKey: "major", degree: "1", durationInBars: 1 }],
    meter: previous?.meter ?? DEFAULT_BAR_METER,
    placement: previous?.placement ?? "beat",
  };
}

function progressionsAreEqual(left: ChordProgression, right: ChordProgression) {
  return JSON.stringify(left) === JSON.stringify(right);
}

export function CustomChordProgressionEditor({
  initialName,
  initialProgression,
  isNameAvailable,
  isOpen,
  onClose,
  onSave,
}: CustomChordProgressionEditorProps) {
  const isNew = initialProgression === undefined;
  const [initialBars] = useState(() =>
    initialProgression
      ? createCustomProgressionBars(initialProgression)
      : [createTonicBar()],
  );
  const [name, setName] = useState(initialName);
  const [bars, setBars] = useState(initialBars);
  // One panel is open at a time. A new progression starts with its first chord.
  const [openPanel, setOpenPanel] = useState<
    (BarPanel & { barIndex: number }) | undefined
  >(isNew ? { barIndex: 0, kind: "chord", positionIndex: 0 } : undefined);
  const [accidental, setAccidental] = useState<Accidental>("flat");
  const [isDiscarding, setIsDiscarding] = useState(false);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const newestBarRef = useRef<HTMLElement>(null);
  const keepEditingRef = useRef<HTMLButtonElement>(null);
  const [addedBarCount, setAddedBarCount] = useState(0);

  const progression = createCustomProgressionFromBars(bars);
  const savedName = normalizeCustomChordProgressionName(name);
  const nameError =
    savedName === undefined
      ? "Add a name before saving."
      : isNameAvailable(savedName)
        ? undefined
        : "That name is already in use.";
  const initialChords = createCustomProgressionFromBars(initialBars);
  const hasChanges =
    savedName !== initialName ||
    !progression ||
    !initialChords ||
    !progressionsAreEqual(progression, initialChords) ||
    bars.some(
      ({ meter, placement }, index) =>
        placement !== initialBars[index]?.placement ||
        !barMetersAreEqual(meter, initialBars[index]?.meter),
    );
  const canAddBar = bars.length < CUSTOM_CHORD_PROGRESSION_MAX_BARS;

  useEffect(() => {
    if (addedBarCount > 0) {
      newestBarRef.current?.scrollIntoView({ block: "nearest" });
    }
  }, [addedBarCount]);

  useEffect(() => {
    if (isDiscarding) keepEditingRef.current?.focus();
  }, [isDiscarding]);

  const changeBars = (
    nextBars: CustomChordProgressionDraftBar[],
    nextPanel?: typeof openPanel,
  ) => {
    setBars(nextBars);
    setOpenPanel(nextPanel);
  };

  const changeBar = (
    barIndex: number,
    nextBar: CustomChordProgressionDraftBar,
  ) => changeBars(bars.with(barIndex, nextBar), openPanel);

  const addBar = () => {
    changeBars([...bars, createTonicBar(bars.at(-1))], {
      barIndex: bars.length,
      kind: "chord",
      positionIndex: 0,
    });
    setAddedBarCount((count) => count + 1);
  };

  const requestClose = () => {
    // Asking twice goes back to editing. Only the Discard button discards.
    if (hasChanges) setIsDiscarding(!isDiscarding);
    else onClose();
  };

  const save = () => {
    if (nameError || !savedName || !progression) {
      nameInputRef.current?.focus();
      return;
    }

    onSave({
      barMeters: bars.map(({ meter }) => meter),
      barPlacements: bars.map(({ placement }) => placement),
      name: savedName,
      progression,
    });
  };

  return (
    <Dialog isOpen={isOpen} size="wide" onClose={requestClose}>
      <DialogHeader
        icon={isNew ? <Plus /> : <Pencil />}
        title={isNew ? "New Progression" : "Edit Progression"}
        onClose={requestClose}
      />
      <DialogContent layout="stack" menuRhythm="standard">
        <DialogContentSection ariaLabel="Name" menuGroup>
          <Heading as="h3" size="xs" variant="muted">
            Name
          </Heading>
          <form
            onSubmit={(event) => {
              // Enter finishes the name. The bars are usually still to come.
              event.preventDefault();
              nameInputRef.current?.blur();
            }}
          >
            <NamedLibraryItemField
              errorMessage={nameError}
              inputRef={nameInputRef}
              label="Progression Name"
              value={name}
              onChange={setName}
              onFocus={(event) => {
                // The suggested name is there to be typed over.
                if (isNew && name === initialName) event.currentTarget.select();
              }}
            />
          </form>
        </DialogContentSection>

        <DialogContentSection ariaLabel="Bars" menuGroup>
          <Heading as="h3" size="xs" variant="muted">
            Bars
          </Heading>
          <div className={styles.barList}>
            {bars.map((bar, barIndex) => {
              const usedForAll = bars.map((candidate) =>
                matchCustomProgressionBar(candidate, bar),
              );

              return (
                <ChordProgressionBarEditor
                  key={barIndex}
                  accidental={accidental}
                  bar={bar}
                  barCount={bars.length}
                  barIndex={barIndex}
                  barRef={
                    barIndex === bars.length - 1 ? newestBarRef : undefined
                  }
                  canDuplicate={canAddBar}
                  canUseForAllBars={
                    usedForAll.every((candidate) => candidate !== undefined) &&
                    bars.some(
                      (candidate, index) =>
                        candidate.placement !== usedForAll[index]?.placement ||
                        !barMetersAreEqual(candidate.meter, bar.meter),
                    )
                  }
                  meterChanges={
                    !barMetersAreEqual(bar.meter, bars[barIndex - 1]?.meter)
                  }
                  panel={
                    openPanel?.barIndex === barIndex ? openPanel : undefined
                  }
                  onAccidentalChange={setAccidental}
                  onChange={(nextBar) => changeBar(barIndex, nextBar)}
                  onChooseChord={(
                    positionIndex,
                    degree,
                    chordCollectionKey,
                  ) => {
                    const selection = selectCustomProgressionBarPosition(
                      bar,
                      positionIndex,
                    );
                    if (!selection) return;

                    changeBar(barIndex, {
                      ...selection.bar,
                      chords: selection.bar.chords.map((chord, chordIndex) =>
                        chordIndex === selection.chordIndex
                          ? { ...chord, chordCollectionKey, degree }
                          : chord,
                      ),
                    });
                  }}
                  onDuplicate={() =>
                    changeBars(bars.toSpliced(barIndex + 1, 0, bar))
                  }
                  onMove={(direction) =>
                    changeBars(
                      bars
                        .toSpliced(barIndex, 1)
                        .toSpliced(barIndex + direction, 0, bar),
                    )
                  }
                  onPanelChange={(panel) => {
                    setOpenPanel(panel && { ...panel, barIndex });
                    // Show the chord in the spelling it was written with.
                    if (panel?.kind !== "chord") return;
                    const selection = selectCustomProgressionBarPosition(
                      bar,
                      panel.positionIndex,
                    );
                    const degree =
                      selection && !selection.inserted
                        ? bar.chords[selection.chordIndex]?.degree
                        : undefined;
                    if (degree?.startsWith("♯")) setAccidental("sharp");
                    else if (degree?.startsWith("♭")) setAccidental("flat");
                  }}
                  onRemove={() => changeBars(bars.toSpliced(barIndex, 1))}
                  onRemoveChord={(chordIndex) =>
                    changeBars(
                      bars.with(
                        barIndex,
                        removeCustomProgressionDraftChord(bar, chordIndex) ??
                          bar,
                      ),
                    )
                  }
                  onUseForAllBars={() =>
                    changeBars(
                      usedForAll.filter((candidate) => candidate !== undefined),
                      openPanel,
                    )
                  }
                />
              );
            })}
          </div>
        </DialogContentSection>
      </DialogContent>
      <DialogFooter>
        <DialogFooterActionBar className={styles.footerActions}>
          <DialogFooterActionGroup
            className={styles.footerGroup}
            placement="secondary"
          >
            {isDiscarding ? (
              <Button
                ref={keepEditingRef}
                label="Keep Editing"
                size="lg"
                onClick={() => setIsDiscarding(false)}
              />
            ) : (
              <Button
                disabled={!canAddBar}
                icon={<Plus />}
                label="Add Bar"
                size="lg"
                onClick={addBar}
              />
            )}
          </DialogFooterActionGroup>
          <DialogFooterActionGroup
            className={styles.footerGroup}
            placement="primary"
          >
            {isDiscarding ? (
              <Button
                aria-label="Discard changes"
                label="Discard"
                size="lg"
                tone="danger"
                onClick={onClose}
              />
            ) : (
              <Button
                aria-label="Save progression"
                disabled={!isNew && !hasChanges}
                label="Save"
                preventConcurrentClicks
                size="lg"
                onClick={save}
              />
            )}
          </DialogFooterActionGroup>
        </DialogFooterActionBar>
      </DialogFooter>
    </Dialog>
  );
}
