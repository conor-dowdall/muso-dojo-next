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
import { useDragReorder } from "@/hooks/interaction/useDragReorder";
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
import { ChordProgressionBarEditor } from "./ChordProgressionBarEditor";
import { ChordProgressionBarMenu } from "./ChordProgressionBarMenu";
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
  // One place is open at a time, and none to begin with.
  const [openPlace, setOpenPlace] = useState<{
    barIndex: number;
    positionIndex: number;
  }>();
  // Kept after closing, so the menu stays whole while it animates away.
  const [menu, setMenu] = useState({ barIndex: 0, isOpen: false });
  const [isShowingMoreChords, setIsShowingMoreChords] = useState(false);
  const [isDiscarding, setIsDiscarding] = useState(false);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const barListRef = useRef<HTMLOListElement>(null);
  const newestBarRef = useRef<HTMLLIElement>(null);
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
    nextPlace?: typeof openPlace,
  ) => {
    setBars(nextBars);
    setOpenPlace(nextPlace);
  };

  const changeBar = (
    barIndex: number,
    nextBar: CustomChordProgressionDraftBar,
    nextPlace?: typeof openPlace,
  ) => changeBars(bars.with(barIndex, nextBar), nextPlace);

  const moveBar = (from: number, to: number) => {
    const bar = bars[from];
    if (bar) changeBars(bars.toSpliced(from, 1).toSpliced(to, 0, bar));
  };

  const addBar = () => {
    changeBars([...bars, createTonicBar(bars.at(-1))]);
    setAddedBarCount((count) => count + 1);
  };

  const closeMenu = () => setMenu({ ...menu, isOpen: false });
  const menuIndex = Math.min(menu.barIndex, bars.length - 1);
  const openMenuIndex = menu.isOpen ? menuIndex : undefined;
  const menuBar = bars[menuIndex]!;
  const usedForAll = bars.map((bar) => matchCustomProgressionBar(bar, menuBar));
  const reorder = useDragReorder({
    enabled: bars.length > 1,
    listRef: barListRef,
    onReorder: (barIndex, to) => moveBar(Number(barIndex), to),
  });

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
          <ol ref={barListRef} className={styles.barList} {...reorder}>
            {bars.map((bar, barIndex) => (
              <ChordProgressionBarEditor
                key={barIndex}
                bar={bar}
                barIndex={barIndex}
                barRef={barIndex === bars.length - 1 ? newestBarRef : undefined}
                isMenuOpen={barIndex === openMenuIndex}
                isShowingMoreChords={isShowingMoreChords}
                meterChanges={
                  !barMetersAreEqual(bar.meter, bars[barIndex - 1]?.meter)
                }
                openPosition={
                  openPlace?.barIndex === barIndex
                    ? openPlace.positionIndex
                    : undefined
                }
                onChooseChord={(positionIndex, degree, chordCollectionKey) => {
                  const selection = selectCustomProgressionBarPosition(
                    bar,
                    positionIndex,
                  );
                  if (!selection) return;

                  changeBar(
                    barIndex,
                    {
                      ...selection.bar,
                      chords: selection.bar.chords.map((chord, chordIndex) =>
                        chordIndex === selection.chordIndex
                          ? { ...chord, chordCollectionKey, degree }
                          : chord,
                      ),
                    },
                    openPlace,
                  );
                }}
                onOpenMenu={() => {
                  setOpenPlace(undefined);
                  setMenu({ barIndex, isOpen: true });
                }}
                onOpenPositionChange={(positionIndex) =>
                  setOpenPlace(
                    positionIndex === undefined
                      ? undefined
                      : { barIndex, positionIndex },
                  )
                }
                onRemoveChord={(chordIndex) =>
                  changeBar(
                    barIndex,
                    removeCustomProgressionDraftChord(bar, chordIndex) ?? bar,
                  )
                }
                onShowMoreChordsChange={setIsShowingMoreChords}
              />
            ))}
          </ol>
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
      <ChordProgressionBarMenu
        bar={menuBar}
        barCount={bars.length}
        barIndex={menuIndex}
        canDuplicate={canAddBar}
        canUseForAllBars={
          usedForAll.every((bar) => bar !== undefined) &&
          bars.some(
            ({ meter, placement }, index) =>
              placement !== usedForAll[index]?.placement ||
              !barMetersAreEqual(meter, menuBar.meter),
          )
        }
        isOpen={menu.isOpen}
        onChange={(nextBar) => changeBar(menuIndex, nextBar)}
        onClose={closeMenu}
        onDuplicate={() => {
          changeBars(bars.toSpliced(menuIndex + 1, 0, menuBar));
          closeMenu();
        }}
        onMove={(direction) => {
          moveBar(menuIndex, menuIndex + direction);
          setMenu({ ...menu, barIndex: menuIndex + direction });
        }}
        onRemove={() => {
          changeBars(bars.toSpliced(menuIndex, 1));
          closeMenu();
        }}
        onUseForAllBars={() =>
          changeBars(usedForAll.filter((bar) => bar !== undefined))
        }
      />
    </Dialog>
  );
}
