"use client";

import {
  chordProgression,
  type ChordCollectionKey,
  type ChordProgression,
  type ChordRootDegree,
} from "@musodojo/music-theory-data";
import { Copy, ListEnd, ListStart, Plus, Trash2 } from "lucide-react";
import {
  type CSSProperties,
  type SyntheticEvent,
  useMemo,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/buttons/Button";
import { IconButton } from "@/components/ui/buttons/IconButton";
import { OptionButton } from "@/components/ui/buttons/OptionButton";
import choiceGridStyles from "@/components/ui/choice-grid/ChoiceGrid.module.css";
import {
  ControlHeader,
  ControlHeaderCluster,
} from "@/components/ui/control-header/ControlHeader";
import { ChoiceModeControl } from "@/components/ui/choice-mode-control/ChoiceModeControl";
import {
  DisclosureList,
  DisclosureListChoice,
  DisclosureListItem,
  DisclosureListPanelActions,
  useDisclosureList,
} from "@/components/ui/disclosure-list/DisclosureList";
import { NamedLibraryItemSaveField } from "@/components/ui/named-library-item/NamedLibraryItemSaveField";
import { Heading } from "@/components/ui/typography/Heading";
import { ChordQualityPicker } from "./ChordQualityPicker";
import {
  CUSTOM_CHORD_PROGRESSION_MAX_BARS,
  CUSTOM_CHORD_PROGRESSION_MAX_CHORDS_PER_BAR,
  CUSTOM_CHORD_PROGRESSION_MAX_GRID_POSITIONS,
  CUSTOM_CHORD_PROGRESSION_MIN_GRID_POSITIONS,
  createCustomProgressionBarMeters,
  createCustomProgressionBars,
  createCustomProgressionFromBars,
  customChordProgressionFlatDegrees,
  customChordProgressionSharpDegrees,
  getCustomProgressionBarPositionCount,
  getCustomProgressionCompatiblePositionCounts,
  normalizeCustomChordProgressionName,
  removeCustomProgressionDraftChord,
  resolveCustomProgressionEditingGridPositionCount,
  selectCustomProgressionBarPosition,
  setCustomProgressionBarMeter,
  type CustomChordProgressionDraftBar,
} from "@/utils/music-theory/customChordProgressions";
import { type SavedChordProgression } from "@/types/custom-chord-progression";
import { BarMeterPicker } from "@/components/rhythm/BarMeterPicker";
import {
  SAME_BAR_METER_LABEL,
  barMetersAreEqual,
  formatBarMeter,
} from "@/utils/rhythm/barMeter";
import styles from "./CustomChordProgressionEditor.module.css";

interface CustomChordProgressionEditorProps {
  initialBarMeters?: SavedChordProgression["barMeters"];
  initialEditingGridPositionCount?: number;
  initialName?: string;
  initialProgression?: ChordProgression;
  isNameAvailable?: (name: string) => boolean;
  onSave: (
    name: string,
    progression: ChordProgression,
    editingGridPositionCount: number,
    barMeters: SavedChordProgression["barMeters"],
  ) => boolean;
}

interface ExistingSelectedChord {
  barIndex: number;
  chordIndex: number;
  kind: "existing";
  draft: CustomChordProgressionDraftBar["chords"][number];
}

interface NewSelectedChord {
  barIndex: number;
  positionIndex: number;
  kind: "new";
  draft: {
    chordCollectionKey?: ChordCollectionKey;
    degree?: ChordRootDegree;
  };
}

type SelectedChord = ExistingSelectedChord | NewSelectedChord;
type SelectedChordDraftPatch = Partial<
  Pick<
    CustomChordProgressionDraftBar["chords"][number],
    "chordCollectionKey" | "degree"
  >
>;

type DegreeSpelling = "flat" | "sharp";

const degreeSpellingOptions = [
  {
    ariaLabel: "Use flat degree spellings",
    label: "Flat",
    value: "flat",
  },
  {
    ariaLabel: "Use sharp degree spellings",
    label: "Sharp",
    value: "sharp",
  },
] as const;

const tonicBar = {
  chords: [{ chordCollectionKey: "major", degree: "1", durationInBars: 1 }],
} satisfies CustomChordProgressionDraftBar;

function cloneBars(bars: readonly CustomChordProgressionDraftBar[]) {
  return bars.map((bar) => ({
    ...bar,
    chords: bar.chords.map((chord) => ({ ...chord })),
  }));
}

function getInitialBars(
  progression: ChordProgression | undefined,
  barMeters: SavedChordProgression["barMeters"],
) {
  return progression
    ? cloneBars(createCustomProgressionBars(progression, barMeters) ?? [])
    : cloneBars([tonicBar]);
}

function applySelectedChordDraft(
  bars: readonly CustomChordProgressionDraftBar[],
  selectedChord: SelectedChord | null,
  positionCount: number,
) {
  const clonedBars = bars.map((bar, barIndex) => ({
    ...bar,
    chords: bar.chords.map((chord, chordIndex) =>
      selectedChord?.kind === "existing" &&
      selectedChord.barIndex === barIndex &&
      selectedChord.chordIndex === chordIndex
        ? { ...selectedChord.draft }
        : { ...chord },
    ),
  }));

  if (
    selectedChord?.kind !== "new" ||
    !selectedChord.draft.degree ||
    !selectedChord.draft.chordCollectionKey
  ) {
    return clonedBars;
  }

  const bar = clonedBars[selectedChord.barIndex];
  if (!bar) return clonedBars;

  const selection = selectCustomProgressionBarPosition(
    bar,
    getCustomProgressionBarPositionCount(bar, positionCount),
    selectedChord.positionIndex,
  );
  if (!selection?.inserted) return clonedBars;

  const insertedChord = selection.bar.chords[selection.chordIndex];
  if (!insertedChord) return clonedBars;

  selection.bar.chords[selection.chordIndex] = {
    ...insertedChord,
    chordCollectionKey: selectedChord.draft.chordCollectionKey,
    degree: selectedChord.draft.degree,
  };
  clonedBars[selectedChord.barIndex] = selection.bar;

  return clonedBars;
}

function selectedChordIsComplete(selectedChord: SelectedChord | null) {
  return (
    selectedChord?.kind === "existing" ||
    (selectedChord?.kind === "new" &&
      selectedChord.draft.degree !== undefined &&
      selectedChord.draft.chordCollectionKey !== undefined)
  );
}

function barsAreEqual(
  left: readonly CustomChordProgressionDraftBar[],
  right: readonly CustomChordProgressionDraftBar[],
) {
  return (
    left.length === right.length &&
    left.every(
      (bar, barIndex) =>
        barMetersAreEqual(bar.meter, right[barIndex]?.meter) &&
        bar.chords.length === right[barIndex]?.chords.length &&
        bar.chords.every((chord, chordIndex) => {
          const candidate = right[barIndex]?.chords[chordIndex];
          return (
            chord.degree === candidate?.degree &&
            chord.chordCollectionKey === candidate.chordCollectionKey &&
            chord.durationInBars === candidate.durationInBars
          );
        }),
    )
  );
}

function getChordRomanSymbol(
  degree: ChordRootDegree,
  chordCollectionKey: ChordCollectionKey,
) {
  return (
    chordProgression.getDirectRomanSymbols({
      chords: [{ chordCollectionKey, degree, durationInBars: 1 }],
    })[0] ?? degree
  );
}

function formatBarNumber(barIndex: number) {
  return String(barIndex + 1).padStart(2, "0");
}

function getDegreeOptions(spelling: DegreeSpelling) {
  return spelling === "flat"
    ? customChordProgressionFlatDegrees
    : customChordProgressionSharpDegrees;
}

function getDegreeChromaticIndex(degree: ChordRootDegree) {
  const flatIndex = customChordProgressionFlatDegrees.indexOf(degree);
  return flatIndex >= 0
    ? flatIndex
    : customChordProgressionSharpDegrees.indexOf(degree);
}

function getChordIndexAtPosition(
  chordStartPositionIndexes: readonly number[],
  positionIndex: number,
) {
  let chordIndex = 0;

  for (let index = 1; index < chordStartPositionIndexes.length; index += 1) {
    if (chordStartPositionIndexes[index]! > positionIndex) break;
    chordIndex = index;
  }

  return chordIndex;
}

export function CustomChordProgressionEditor({
  initialBarMeters,
  initialEditingGridPositionCount,
  initialName = "",
  initialProgression,
  isNameAvailable = () => true,
  onSave,
}: CustomChordProgressionEditorProps) {
  const [initialBars] = useState(() =>
    getInitialBars(initialProgression, initialBarMeters),
  );
  const [initialPositionCount] = useState(() =>
    resolveCustomProgressionEditingGridPositionCount(
      initialBars,
      initialEditingGridPositionCount,
    ),
  );
  const [name, setName] = useState(initialName);
  const [bars, setBars] = useState(() => cloneBars(initialBars));
  const [positionCount, setPositionCount] = useState(initialPositionCount);
  const settings = useDisclosureList<"meters" | "places">(null);
  const [metersCanDiffer, setMetersCanDiffer] = useState(() =>
    initialBars.some(({ meter }) => meter),
  );
  const [selectedChord, setSelectedChord] = useState<SelectedChord | null>(
    null,
  );
  const [meterBarIndex, setMeterBarIndex] = useState<number | null>(null);
  const [degreeSpelling, setDegreeSpelling] = useState<DegreeSpelling>("flat");
  const submissionPendingRef = useRef(false);
  const [submissionPending, setSubmissionPending] = useState(false);
  const savableBars = useMemo(
    () =>
      selectedChordIsComplete(selectedChord)
        ? applySelectedChordDraft(bars, selectedChord, positionCount)
        : bars,
    [bars, positionCount, selectedChord],
  );
  const progression = useMemo(
    () => createCustomProgressionFromBars(savableBars),
    [savableBars],
  );
  const normalizedName = normalizeCustomChordProgressionName(name);
  const normalizedInitialName =
    normalizeCustomChordProgressionName(initialName);
  const hasNameConflict =
    normalizedName !== undefined && !isNameAvailable(normalizedName);
  const hasChanges =
    normalizedName !== normalizedInitialName ||
    !barsAreEqual(savableBars, initialBars) ||
    positionCount !== initialPositionCount;
  const canSave =
    normalizedName !== undefined &&
    !hasNameConflict &&
    progression !== undefined &&
    (initialProgression === undefined || hasChanges);
  const compatiblePositionCounts = useMemo(
    () =>
      getCustomProgressionCompatiblePositionCounts(
        bars.filter(({ meter }) => !meter),
      ),
    [bars],
  );
  const meterSetting = metersCanDiffer
    ? "Changes Between Bars"
    : "Same Throughout";
  const positionChoices = Array.from(
    {
      length:
        CUSTOM_CHORD_PROGRESSION_MAX_GRID_POSITIONS -
        CUSTOM_CHORD_PROGRESSION_MIN_GRID_POSITIONS +
        1,
    },
    (_, index) => CUSTOM_CHORD_PROGRESSION_MIN_GRID_POSITIONS + index,
  );

  const addBar = () => {
    setBars((current) => [
      ...applySelectedChordDraft(current, selectedChord, positionCount),
      cloneBars([tonicBar])[0]!,
    ]);
    setSelectedChord(null);
    setMeterBarIndex(null);
  };

  const updateSelectedChordDraft = (patch: SelectedChordDraftPatch) => {
    if (!selectedChord) return;

    if (selectedChord.kind === "existing") {
      setSelectedChord({
        ...selectedChord,
        draft: { ...selectedChord.draft, ...patch },
      });
      setBars((current) =>
        current.map((bar, barIndex) =>
          barIndex === selectedChord.barIndex
            ? {
                ...bar,
                chords: bar.chords.map((chord, chordIndex) =>
                  chordIndex === selectedChord.chordIndex
                    ? { ...chord, ...patch }
                    : chord,
                ),
              }
            : bar,
        ),
      );
      return;
    }

    setSelectedChord({
      ...selectedChord,
      draft: { ...selectedChord.draft, ...patch },
    });
  };

  const changeDegreeSpelling = (spelling: DegreeSpelling) => {
    setDegreeSpelling(spelling);
    if (!selectedChord?.draft.degree) return;

    const degreeIndex = getDegreeChromaticIndex(selectedChord.draft.degree);
    const nextDegree = getDegreeOptions(spelling)[degreeIndex];

    if (nextDegree && nextDegree !== selectedChord.draft.degree) {
      updateSelectedChordDraft({ degree: nextDegree });
    }
  };

  const commitNewSelectedChord = (patch: SelectedChordDraftPatch) => {
    if (selectedChord?.kind !== "new") return false;

    const bar = bars[selectedChord.barIndex];
    if (!bar) return false;

    const selection = selectCustomProgressionBarPosition(
      bar,
      getCustomProgressionBarPositionCount(bar, positionCount),
      selectedChord.positionIndex,
    );
    if (!selection?.inserted) return false;

    const insertedChord = selection.bar.chords[selection.chordIndex];
    if (!insertedChord) return false;

    const chord = {
      ...insertedChord,
      chordCollectionKey:
        patch.chordCollectionKey ??
        selectedChord.draft.chordCollectionKey ??
        "major",
      degree: patch.degree ?? selectedChord.draft.degree ?? "1",
    };
    selection.bar.chords[selection.chordIndex] = chord;

    setBars((current) =>
      current.map((candidateBar, barIndex) =>
        barIndex === selectedChord.barIndex ? selection.bar : candidateBar,
      ),
    );
    setSelectedChord({
      barIndex: selectedChord.barIndex,
      chordIndex: selection.chordIndex,
      draft: { ...chord },
      kind: "existing",
    });

    return true;
  };

  const selectChordDegree = (degree: ChordRootDegree) => {
    if (!commitNewSelectedChord({ degree })) {
      updateSelectedChordDraft({ degree });
    }
  };

  const selectChordQuality = (chordCollectionKey: ChordCollectionKey) => {
    if (!commitNewSelectedChord({ chordCollectionKey })) {
      updateSelectedChordDraft({ chordCollectionKey });
    }
  };

  const closeSelectedChordEditor = () => {
    if (selectedChordIsComplete(selectedChord)) {
      setBars((current) =>
        applySelectedChordDraft(current, selectedChord, positionCount),
      );
    }
    setSelectedChord(null);
  };

  const selectPosition = (barIndex: number, positionIndex: number) => {
    if (
      selectedChord?.kind === "new" &&
      selectedChord.barIndex === barIndex &&
      selectedChord.positionIndex === positionIndex
    ) {
      setBars(applySelectedChordDraft(bars, selectedChord, positionCount));
      setSelectedChord(null);
      return;
    }

    const committedBars = applySelectedChordDraft(
      bars,
      selectedChord,
      positionCount,
    );
    const bar = committedBars[barIndex];
    if (!bar) return;

    const selection = selectCustomProgressionBarPosition(
      bar,
      getCustomProgressionBarPositionCount(bar, positionCount),
      positionIndex,
    );
    if (!selection) return;

    settings.closeAll();
    setMeterBarIndex(null);

    if (
      !selection.inserted &&
      selectedChord?.kind === "existing" &&
      selectedChord.barIndex === barIndex &&
      selectedChord.chordIndex === selection.chordIndex
    ) {
      setBars(committedBars);
      setSelectedChord(null);
      return;
    }

    if (selection.inserted) {
      setBars(committedBars);
      setSelectedChord({
        barIndex,
        positionIndex,
        draft: {},
        kind: "new",
      });
      return;
    }

    const chord = selection.bar.chords[selection.chordIndex]!;

    if (chord.degree.startsWith("♯")) {
      setDegreeSpelling("sharp");
    } else if (chord.degree.startsWith("♭")) {
      setDegreeSpelling("flat");
    }

    setBars(
      committedBars.map((candidateBar, candidateBarIndex) =>
        candidateBarIndex === barIndex ? selection.bar : candidateBar,
      ),
    );

    setSelectedChord({
      barIndex,
      chordIndex: selection.chordIndex,
      draft: { ...chord },
      kind: "existing",
    });
  };

  const removeSelectedChord = () => {
    if (selectedChord?.kind !== "existing") return;

    const { barIndex, chordIndex } = selectedChord;
    setBars((current) =>
      current.map((bar, candidateBarIndex) =>
        candidateBarIndex === barIndex
          ? (removeCustomProgressionDraftChord(bar, chordIndex) ?? bar)
          : bar,
      ),
    );
    setSelectedChord(null);
  };

  const toggleMeterPicker = (barIndex: number) => {
    closeSelectedChordEditor();
    settings.closeAll();
    setMeterBarIndex((current) => (current === barIndex ? null : barIndex));
  };

  const changeBarMeter = (
    barIndex: number,
    meter: CustomChordProgressionDraftBar["meter"],
  ) => {
    setBars((current) =>
      current.map((bar, index) =>
        index === barIndex
          ? (setCustomProgressionBarMeter(bar, meter, positionCount) ?? bar)
          : bar,
      ),
    );
    setMeterBarIndex(null);
  };

  // Undefined where a bar has more chords than there are places without its own
  // time signature.
  const barsWithSharedMeter = bars.map((bar) =>
    bar.meter
      ? setCustomProgressionBarMeter(bar, undefined, positionCount)
      : bar,
  );
  const metersCanBeCleared = barsWithSharedMeter.every(
    (bar) => bar !== undefined,
  );

  const chooseSameMeter = () => {
    if (!metersCanBeCleared) return;

    setBars(barsWithSharedMeter);
    setMeterBarIndex(null);
    setMetersCanDiffer(false);
    settings.closeAll();
  };

  const toggleSetting = (setting: "meters" | "places") => {
    closeSelectedChordEditor();
    setMeterBarIndex(null);
    settings.toggleChoice(setting);
  };

  const moveBar = (barIndex: number, direction: "earlier" | "later") => {
    const nextIndex = direction === "earlier" ? barIndex - 1 : barIndex + 1;
    if (nextIndex < 0 || nextIndex >= bars.length) return;

    setBars((current) => {
      const next = [
        ...applySelectedChordDraft(current, selectedChord, positionCount),
      ];
      [next[barIndex], next[nextIndex]] = [next[nextIndex]!, next[barIndex]!];
      return next;
    });
    setSelectedChord(null);
    setMeterBarIndex(null);
  };

  const duplicateBar = (barIndex: number) => {
    if (bars.length >= CUSTOM_CHORD_PROGRESSION_MAX_BARS) return;

    setBars((current) => {
      const next = applySelectedChordDraft(
        current,
        selectedChord,
        positionCount,
      );

      return [
        ...next.slice(0, barIndex + 1),
        ...cloneBars([next[barIndex]!]),
        ...next.slice(barIndex + 1),
      ];
    });
    setSelectedChord(null);
    setMeterBarIndex(null);
  };

  const removeBar = (barIndex: number) => {
    setBars((current) =>
      applySelectedChordDraft(current, selectedChord, positionCount).filter(
        (_, index) => index !== barIndex,
      ),
    );
    setSelectedChord(null);
    setMeterBarIndex(null);
    if (bars.length === 1) settings.closeAll();
  };

  const handleSubmit = (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (
      submissionPendingRef.current ||
      !canSave ||
      !normalizedName ||
      !progression
    ) {
      return;
    }

    submissionPendingRef.current = true;
    setSubmissionPending(true);
    try {
      const wasSaved = onSave(
        normalizedName,
        progression,
        positionCount,
        createCustomProgressionBarMeters(savableBars),
      );

      if (!wasSaved) {
        submissionPendingRef.current = false;
        setSubmissionPending(false);
      }
    } catch (error) {
      submissionPendingRef.current = false;
      setSubmissionPending(false);
      throw error;
    }
  };

  return (
    <form className={styles.editor} onSubmit={handleSubmit}>
      <ControlHeader
        className={styles.editorHeader}
        primary={
          <Heading as="h3" size="xs" variant="muted">
            Bars
          </Heading>
        }
        actions={
          <Button
            disabled={bars.length >= CUSTOM_CHORD_PROGRESSION_MAX_BARS}
            icon={<Plus />}
            label="Add Bar"
            size="sm"
            onClick={addBar}
          />
        }
      />

      {bars.length === 0 ? (
        <div className={styles.emptyState}>
          <Button
            icon={<Plus />}
            label="Add First Bar"
            size="sm"
            onClick={addBar}
          />
        </div>
      ) : (
        <>
          <DisclosureList>
            <DisclosureListItem
              ariaLabel={`Time Signature. Current: ${meterSetting}`}
              isOpen={settings.isOpen("meters")}
              label="Time Signature"
              panelVariant="menu"
              preview={metersCanDiffer ? "Changes" : "Same"}
              onToggle={() => toggleSetting("meters")}
            >
              <DisclosureList density="compact">
                <DisclosureListChoice
                  disabled={!metersCanBeCleared}
                  label="Same Throughout"
                  selected={!metersCanDiffer}
                  selectedPreviewKind="current"
                  subtitle={
                    metersCanBeCleared
                      ? "Every bar follows the Session"
                      : "A bar has too many chords for this"
                  }
                  onClick={chooseSameMeter}
                />
                <DisclosureListChoice
                  label="Changes Between Bars"
                  selected={metersCanDiffer}
                  selectedPreviewKind="current"
                  subtitle="Choose a time signature on any bar"
                  onClick={() => {
                    setMetersCanDiffer(true);
                    settings.closeAll();
                  }}
                />
              </DisclosureList>
            </DisclosureListItem>
            <DisclosureListItem
              ariaLabel={`Chord Places per Bar. Current: ${positionCount}`}
              isOpen={settings.isOpen("places")}
              label="Chord Places per Bar"
              panelVariant="menu"
              preview={positionCount}
              onToggle={() => toggleSetting("places")}
            >
              <div
                aria-label="Chord places per bar"
                className={`${choiceGridStyles.tokenGrid} ${choiceGridStyles.numericTokenGrid}`}
                role="group"
              >
                {positionChoices.map((candidatePositionCount) => {
                  const isAvailable = compatiblePositionCounts.includes(
                    candidatePositionCount,
                  );

                  return (
                    <OptionButton
                      key={candidatePositionCount}
                      aria-label={
                        isAvailable
                          ? `Use ${candidatePositionCount} chord ${candidatePositionCount === 1 ? "place" : "places"} per bar`
                          : `${candidatePositionCount} chord places per bar. Not compatible with the current chord changes`
                      }
                      className={`${choiceGridStyles.tokenChoice} ${choiceGridStyles.squareTokenChoice}`}
                      disabled={!isAvailable}
                      label={candidatePositionCount}
                      presentation="tile"
                      selected={positionCount === candidatePositionCount}
                      onClick={() => {
                        setPositionCount(candidatePositionCount);
                        settings.closeAll();
                      }}
                    />
                  );
                })}
              </div>
            </DisclosureListItem>
          </DisclosureList>

          <div className={styles.barList}>
            {bars.map((bar, barIndex) => {
              const barPositionCount = getCustomProgressionBarPositionCount(
                bar,
                positionCount,
              );
              const meterLabel = bar.meter
                ? formatBarMeter(bar.meter)
                : SAME_BAR_METER_LABEL;
              let elapsedDurationInBars = 0;
              const chordStartPositionIndexes = bar.chords.map((chord) => {
                const startPositionIndex = Math.round(
                  elapsedDurationInBars * barPositionCount,
                );
                elapsedDurationInBars += chord.durationInBars;
                return startPositionIndex;
              });
              const barGridStyle = {
                "--custom-progression-grid-columns": barPositionCount,
              } as CSSProperties;

              return (
                <section
                  key={`bar-${barIndex}`}
                  aria-label={`Bar ${barIndex + 1}`}
                  className={styles.bar}
                >
                  <ControlHeader
                    className={styles.barHeader}
                    primary={
                      <ControlHeaderCluster gap="cluster">
                        <span aria-hidden="true" className={styles.barNumber}>
                          {formatBarNumber(barIndex)}
                        </span>
                        {metersCanDiffer ? (
                          <Button
                            aria-expanded={meterBarIndex === barIndex}
                            aria-label={`Time signature for bar ${barIndex + 1}. Current: ${meterLabel}`}
                            label={bar.meter ? meterLabel : "Same"}
                            size="sm"
                            onClick={() => toggleMeterPicker(barIndex)}
                          />
                        ) : null}
                      </ControlHeaderCluster>
                    }
                    actions={
                      <ControlHeaderCluster gap="cluster">
                        <ControlHeaderCluster
                          aria-label={`Reorder bar ${barIndex + 1}`}
                          role="group"
                        >
                          <IconButton
                            aria-label={`Move bar ${barIndex + 1} earlier`}
                            disabled={barIndex === 0}
                            icon={<ListStart />}
                            size="sm"
                            onClick={() => moveBar(barIndex, "earlier")}
                          />
                          <IconButton
                            aria-label={`Move bar ${barIndex + 1} later`}
                            disabled={barIndex === bars.length - 1}
                            icon={<ListEnd />}
                            size="sm"
                            onClick={() => moveBar(barIndex, "later")}
                          />
                        </ControlHeaderCluster>
                        <ControlHeaderCluster
                          aria-label={`Manage bar ${barIndex + 1}`}
                          role="group"
                        >
                          <IconButton
                            aria-label={`Duplicate bar ${barIndex + 1}`}
                            disabled={
                              bars.length >= CUSTOM_CHORD_PROGRESSION_MAX_BARS
                            }
                            icon={<Copy />}
                            size="sm"
                            onClick={() => duplicateBar(barIndex)}
                          />
                          <IconButton
                            aria-label={`Remove bar ${barIndex + 1}`}
                            icon={<Trash2 />}
                            size="sm"
                            tone="danger"
                            onClick={() => removeBar(barIndex)}
                          />
                        </ControlHeaderCluster>
                      </ControlHeaderCluster>
                    }
                  />

                  {meterBarIndex === barIndex ? (
                    <div className={styles.meterEditor}>
                      <BarMeterPicker
                        ariaLabel={`Time signature choices for bar ${barIndex + 1}`}
                        isAvailable={(meter) =>
                          setCustomProgressionBarMeter(
                            bar,
                            meter,
                            positionCount,
                          ) !== undefined
                        }
                        value={bar.meter}
                        onChange={(meter) => changeBarMeter(barIndex, meter)}
                      />
                    </div>
                  ) : null}

                  <div
                    aria-label={`Chords in bar ${barIndex + 1}`}
                    className={styles.chordPositionGrid}
                    role="group"
                    style={barGridStyle}
                  >
                    {positionChoices
                      .slice(0, barPositionCount)
                      .map((_, positionIndex) => {
                        const chordStartIndex =
                          chordStartPositionIndexes.indexOf(positionIndex);
                        const isChordStart = chordStartIndex >= 0;
                        const chordIndex = getChordIndexAtPosition(
                          chordStartPositionIndexes,
                          positionIndex,
                        );
                        const chord = bar.chords[chordIndex]!;
                        const existingSelected =
                          selectedChord?.kind === "existing" &&
                          selectedChord.barIndex === barIndex &&
                          selectedChord.chordIndex === chordIndex;
                        const pendingSelected =
                          selectedChord?.kind === "new" &&
                          selectedChord.barIndex === barIndex &&
                          selectedChord.positionIndex === positionIndex;
                        const displayChord = existingSelected
                          ? selectedChord.draft
                          : chord;
                        const romanSymbol = getChordRomanSymbol(
                          displayChord.degree,
                          displayChord.chordCollectionKey,
                        );

                        return (
                          <OptionButton
                            key={positionIndex}
                            aria-label={
                              isChordStart
                                ? `Edit ${romanSymbol} at position ${positionIndex + 1} in bar ${barIndex + 1}`
                                : `Choose a chord for position ${positionIndex + 1} in bar ${barIndex + 1}`
                            }
                            className={styles.chordPositionButton}
                            data-chord-start={isChordStart ? true : undefined}
                            data-repeat={isChordStart ? undefined : true}
                            density="compact"
                            disabled={
                              !isChordStart &&
                              bar.chords.length >=
                                CUSTOM_CHORD_PROGRESSION_MAX_CHORDS_PER_BAR
                            }
                            label={isChordStart ? romanSymbol : "/"}
                            labelProps={{
                              titleSize: "lg",
                              titleWeight: "semibold",
                            }}
                            presentation="tile"
                            selected={
                              pendingSelected ||
                              (isChordStart ? existingSelected : false)
                            }
                            onClick={() =>
                              selectPosition(barIndex, positionIndex)
                            }
                          />
                        );
                      })}
                  </div>

                  {selectedChord?.barIndex === barIndex
                    ? (() => {
                        if (
                          selectedChord.kind === "existing" &&
                          !bar.chords[selectedChord.chordIndex]
                        ) {
                          return null;
                        }
                        const draft = selectedChord.draft;
                        const selectedChordKey =
                          selectedChord.kind === "existing"
                            ? `chord-${selectedChord.chordIndex}`
                            : `position-${selectedChord.positionIndex}`;

                        return (
                          <div className={styles.chordEditor}>
                            <div className={styles.choiceSection}>
                              <ChoiceModeControl
                                ariaLabel="Degree spelling"
                                options={degreeSpellingOptions}
                                value={degreeSpelling}
                                onChange={changeDegreeSpelling}
                              />
                              <div
                                aria-label="Chord degree"
                                className={styles.degreeGrid}
                                role="group"
                              >
                                {getDegreeOptions(degreeSpelling).map(
                                  (degree) => (
                                    <OptionButton
                                      key={degree}
                                      aria-label={`Use ${degree} degree`}
                                      className={styles.degreeChoice}
                                      density="compact"
                                      label={degree}
                                      presentation="tile"
                                      selected={draft.degree === degree}
                                      onClick={() => selectChordDegree(degree)}
                                    />
                                  ),
                                )}
                              </div>
                            </div>

                            <div className={styles.choiceSection}>
                              <ChordQualityPicker
                                key={`${barIndex}-${selectedChordKey}`}
                                value={draft.chordCollectionKey}
                                onChange={selectChordQuality}
                              />
                            </div>

                            <DisclosureListPanelActions>
                              <Button
                                disabled={
                                  selectedChord.kind !== "existing" ||
                                  bar.chords.length <= 1
                                }
                                label="Remove Chord"
                                size="sm"
                                tone="danger"
                                onClick={removeSelectedChord}
                              />
                              <Button
                                label="Close"
                                size="sm"
                                onClick={closeSelectedChordEditor}
                              />
                            </DisclosureListPanelActions>
                          </div>
                        );
                      })()
                    : null}
                </section>
              );
            })}
          </div>

          <div className={styles.addBarAction}>
            <Button
              disabled={bars.length >= CUSTOM_CHORD_PROGRESSION_MAX_BARS}
              icon={<Plus />}
              label="Add Bar"
              size="sm"
              onClick={addBar}
            />
          </div>
        </>
      )}

      <NamedLibraryItemSaveField
        disabled={!canSave || submissionPending}
        errorMessage={
          hasNameConflict ? "That name is already in use." : undefined
        }
        label="Progression Name"
        saveAriaLabel="Save progression"
        saveLabel="Save"
        value={name}
        onChange={setName}
      />
    </form>
  );
}
