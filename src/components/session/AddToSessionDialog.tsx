"use client";

import { type ReactNode, useState } from "react";
import {
  chordProgression,
  chordProgressions,
  noteCollection,
  normalizeRootNoteString,
  type ChordProgression,
  type ChordProgressionKey,
  type NoteCollectionKey,
  type RootNote,
} from "@musodojo/music-theory-data";
import {
  LayoutPanelTop,
  ListChecks,
  ListMusic,
  Music3,
  Orbit,
  Plus,
} from "lucide-react";
import {
  DialogContent,
  DialogContentSection,
  DialogFooter,
  DialogFooterActionBar,
  DialogFooterActionGroup,
  DialogHeader,
} from "@/components/ui/dialog/Dialog";
import { Button } from "@/components/ui/buttons/Button";
import { CheckOptionButton } from "@/components/ui/buttons/CheckOptionButton";
import { Heading } from "@/components/ui/typography/Heading";
import {
  DisclosureList,
  DisclosureListChoice,
  DisclosureListItem,
  useDisclosureList,
} from "@/components/ui/disclosure-list/DisclosureList";
import { type InstrumentCreationRangeContext } from "@/components/instrument-creation/instrumentCreationConfig";
import {
  ModuleCreationList,
  type ModuleCreationListDraft,
} from "@/components/part-module-creation/ModuleCreationList";
import { createRememberModuleCreationRequest } from "@/components/part-module-creation/moduleCreationDraft";
import { ChordProgressionPicker } from "@/components/music-theory/ChordProgressionPicker";
import { CustomChordProgressionsDialog } from "@/components/music-theory/CustomChordProgressionsDialog";
import { NoteCollectionPicker } from "@/components/music-theory/NoteCollectionPicker";
import { AddToSessionRootNoteItem } from "@/components/session/AddToSessionRootNoteItem";
import { useAppStore } from "@/stores/appStore";
import { getChordProgressionDisplayLabels } from "@/utils/music-theory/chordProgressions";
import { type RhythmMeter } from "@/data/rhythmPresets";
import { DEFAULT_BAR_METER } from "@/utils/rhythm/barMeter";
import { progressionPrefersSwing } from "@/utils/music-theory/chordProgressionRhythm";
import { DISPLAY_VALUE_SEPARATOR } from "@/utils/valueSummary";
import localStyles from "./AddToSessionDialog.module.css";
import {
  type ChordProgressionChordListMode,
  type PartModuleCreationRequest,
  type SessionMaterialCreationKind,
} from "@/types/session";
import {
  type ChordProgressionSelection,
  type SavedChordProgression,
} from "@/types/custom-chord-progression";
import {
  DEFAULT_PART_NOTE_COLLECTION_KEY,
  DEFAULT_PART_ROOT_NOTE,
} from "@/utils/session/sessionDefaults";
import { getMainBarMeter } from "@/utils/music-theory/customChordProgressions";
import {
  DEFAULT_SESSION_MATERIAL_CREATION_CHORD_LIST_MODE,
  DEFAULT_SESSION_MATERIAL_CREATION_KIND,
  DEFAULT_SESSION_MATERIAL_CREATION_PROGRESSION_KEY,
} from "@/utils/session/sessionMaterialCreationDefaults";

type SessionChoice = "key" | "collection" | "progression" | "chord-list";

interface AddToSessionDialogProps {
  /** The time signature new Parts play in. */
  sessionMeter?: RhythmMeter;
  canReplaceSession?: boolean;
  instrumentCreationRangeContext?: InstrumentCreationRangeContext;
  onAddCustomChordOrScale: (settings: {
    rootNote: RootNote;
    noteCollectionKey: NoteCollectionKey;
    moduleRequests: PartModuleCreationRequest[];
    replaceSession: boolean;
  }) => void;
  onAddChordProgression: (
    settings: {
      rootNote: RootNote;
      chordListMode: ChordProgressionChordListMode;
      moduleRequests: PartModuleCreationRequest[];
      replaceSession: boolean;
      /** The time signature the Session plays in from now on. */
      sessionMeter: RhythmMeter;
    } & (
      | {
          progression?: never;
          progressionKey: ChordProgressionKey;
          progressionName?: never;
        }
      | {
          barMeters: SavedChordProgression["barMeters"];
          progression: ChordProgression;
          progressionKey?: never;
          progressionName: string;
        }
    ),
  ) => void;
  onClose: () => void;
}

const sessionAddOptions = [
  {
    icon: <LayoutPanelTop />,
    id: "part",
    title: "Part",
    subtitle: `One Part${DISPLAY_VALUE_SEPARATOR}Root Note and Chord or Scale`,
  },
  {
    icon: <ListMusic />,
    id: "chord-progression",
    title: "Chord Progression",
    subtitle: `Two or More Parts${DISPLAY_VALUE_SEPARATOR}Tonal Center and Progression`,
  },
] as const satisfies readonly {
  icon: ReactNode;
  id: SessionMaterialCreationKind;
  title: string;
  subtitle: string;
}[];

const chordListOptions = [
  {
    id: "full-song-order",
    title: "Full Progression",
    subtitle: "Every Chord in Song Order",
  },
  {
    id: "each-chord-once",
    title: "Each Chord Once",
    subtitle: "One Part per Unique Chord",
  },
] as const satisfies readonly {
  id: ChordProgressionChordListMode;
  title: string;
  subtitle: string;
}[];

function getDefaultProgressionSelection(): ChordProgressionSelection {
  return {
    kind: "built-in",
    progressionKey: DEFAULT_SESSION_MATERIAL_CREATION_PROGRESSION_KEY,
  };
}

function getInitialProgressionSelection(
  selection: ChordProgressionSelection | undefined,
  customProgressions: readonly SavedChordProgression[],
): ChordProgressionSelection {
  if (
    selection?.kind === "custom" &&
    customProgressions.some(
      (progression) => progression.id === selection.progressionId,
    )
  ) {
    return selection;
  }

  return selection?.kind === "built-in" &&
    chordProgression.isValidKey(selection.progressionKey)
    ? selection
    : getDefaultProgressionSelection();
}

const emptyModuleDraft = {
  moduleKinds: [],
  moduleRequests: [],
} satisfies ModuleCreationListDraft;
const emptyCustomChordProgressions: readonly SavedChordProgression[] = [];

function getChordListOption(mode: ChordProgressionChordListMode) {
  return (
    chordListOptions.find((option) => option.id === mode) ?? chordListOptions[0]
  );
}

export function AddToSessionDialog({
  canReplaceSession = true,
  instrumentCreationRangeContext,
  onAddCustomChordOrScale,
  onAddChordProgression,
  onClose,
  sessionMeter = DEFAULT_BAR_METER,
}: AddToSessionDialogProps) {
  const sessionMaterialCreationDefaults = useAppStore(
    (state) => state.dojoSettings.sessionMaterialCreationDefaults,
  );
  const savedCustomChordProgressions = useAppStore(
    (state) => state.dojoSettings.customChordProgressions,
  );
  const customChordProgressions =
    savedCustomChordProgressions ?? emptyCustomChordProgressions;
  const [selectedMode, setSelectedMode] = useState<SessionMaterialCreationKind>(
    () =>
      sessionMaterialCreationDefaults?.materialKind ??
      DEFAULT_SESSION_MATERIAL_CREATION_KIND,
  );
  const [rootNote, setRootNote] = useState<RootNote>(
    () => sessionMaterialCreationDefaults?.rootNote ?? DEFAULT_PART_ROOT_NOTE,
  );
  const [noteCollectionKey, setNoteCollectionKey] = useState<NoteCollectionKey>(
    () =>
      sessionMaterialCreationDefaults?.noteCollectionKey ??
      DEFAULT_PART_NOTE_COLLECTION_KEY,
  );
  const [progressionSelection, setProgressionSelection] =
    useState<ChordProgressionSelection>(() =>
      getInitialProgressionSelection(
        sessionMaterialCreationDefaults?.progression,
        customChordProgressions,
      ),
    );
  const [chordListMode, setChordListMode] =
    useState<ChordProgressionChordListMode>(
      () =>
        sessionMaterialCreationDefaults?.chordListMode ??
        DEFAULT_SESSION_MATERIAL_CREATION_CHORD_LIST_MODE,
    );
  const [replaceSession, setReplaceSession] = useState(false);
  const [isCustomProgressionsOpen, setIsCustomProgressionsOpen] =
    useState(false);
  const [moduleDraft, setModuleDraft] =
    useState<ModuleCreationListDraft>(emptyModuleDraft);
  const sessionDisclosure = useDisclosureList<SessionChoice>();
  const rememberModuleCreation = useAppStore(
    (state) => state.rememberModuleCreation,
  );
  const rememberSessionMaterialCreation = useAppStore(
    (state) => state.rememberSessionMaterialCreation,
  );

  const effectiveReplaceSession = canReplaceSession && replaceSession;
  const selectedRootNote =
    normalizeRootNoteString(rootNote) ?? DEFAULT_PART_ROOT_NOTE;
  const selectedCustomProgression =
    progressionSelection.kind === "custom"
      ? customChordProgressions.find(
          (progression) =>
            progression.id === progressionSelection.progressionId,
        )
      : undefined;
  const effectiveProgressionSelection = selectedCustomProgression
    ? progressionSelection
    : progressionSelection.kind === "built-in"
      ? progressionSelection
      : getDefaultProgressionSelection();
  const selectedProgressionKey =
    effectiveProgressionSelection.kind === "built-in"
      ? effectiveProgressionSelection.progressionKey
      : undefined;
  const selectedProgression =
    selectedCustomProgression?.progression ??
    chordProgressions[
      selectedProgressionKey ??
        DEFAULT_SESSION_MATERIAL_CREATION_PROGRESSION_KEY
    ];
  const progressionInput = selectedProgressionKey ?? selectedProgression;
  const {
    chordLabel: progressionChordLabel,
    romanLabel: progressionRomanLabel,
    titleLabel: progressionTitleLabel,
  } = getChordProgressionDisplayLabels(
    selectedRootNote,
    progressionInput,
    selectedCustomProgression?.name,
  );
  // Nothing else is there to keep its own time, so the Session takes this one.
  const partsMeter =
    selectedMode === "chord-progression" &&
    selectedCustomProgression &&
    chordListMode === "full-song-order" &&
    (effectiveReplaceSession || !canReplaceSession)
      ? getMainBarMeter(selectedCustomProgression.barMeters)
      : sessionMeter;
  const selectedChordListOption = getChordListOption(chordListMode);
  const selectedNoteCollectionName =
    noteCollection.getDisplayName(noteCollectionKey);
  const rhythmPreferredStarterId =
    selectedMode === "chord-progression" &&
    progressionPrefersSwing(progressionInput)
      ? "swing"
      : undefined;
  const actionLabel = effectiveReplaceSession
    ? "Replace Parts"
    : selectedMode === "part"
      ? "Add Part"
      : "Add Progression";

  const handleModeSelect = (mode: SessionMaterialCreationKind) => {
    setSelectedMode(mode);
    sessionDisclosure.closeAll();
  };

  const handleRootNoteSelect = (nextRootNote: RootNote) => {
    setRootNote(nextRootNote);
    sessionDisclosure.closeChoice("key");
  };

  const handleNoteCollectionSelect = (
    nextNoteCollectionKey: NoteCollectionKey,
  ) => {
    setNoteCollectionKey(nextNoteCollectionKey);
    sessionDisclosure.closeChoice("collection");
  };

  const rememberSessionModuleCreation = () => {
    rememberModuleCreation(
      createRememberModuleCreationRequest(moduleDraft, "session"),
    );
  };

  const rememberSessionMaterial = () => {
    rememberSessionMaterialCreation({
      chordListMode,
      materialKind: selectedMode,
      noteCollectionKey,
      progression: effectiveProgressionSelection,
      rootNote: selectedRootNote,
    });
  };

  const handleSubmit = () => {
    if (selectedMode === "part") {
      onAddCustomChordOrScale({
        rootNote: selectedRootNote,
        noteCollectionKey,
        moduleRequests: moduleDraft.moduleRequests,
        replaceSession: effectiveReplaceSession,
      });
      rememberSessionMaterial();
      rememberSessionModuleCreation();
      onClose();
      return;
    }

    const progressionSettings = selectedCustomProgression
      ? {
          barMeters: selectedCustomProgression.barMeters,
          progression: selectedCustomProgression.progression,
          progressionName: selectedCustomProgression.name,
        }
      : {
          progressionKey:
            selectedProgressionKey ??
            DEFAULT_SESSION_MATERIAL_CREATION_PROGRESSION_KEY,
        };

    onAddChordProgression({
      rootNote: selectedRootNote,
      chordListMode,
      moduleRequests: moduleDraft.moduleRequests,
      replaceSession: effectiveReplaceSession,
      sessionMeter: partsMeter,
      ...progressionSettings,
    });
    rememberSessionMaterial();
    rememberSessionModuleCreation();
    onClose();
  };

  return (
    <>
      <DialogHeader icon={<Plus />} title="Add to Session" onClose={onClose} />
      <DialogContent layout="stack" menuRhythm="standard">
        <DialogContentSection ariaLabel="Choose what to add" menuGroup>
          <DisclosureList>
            {sessionAddOptions.map((option) => (
              <DisclosureListChoice
                key={option.id}
                icon={option.icon}
                label={option.title}
                selected={selectedMode === option.id}
                subtitle={option.subtitle}
                onClick={() => handleModeSelect(option.id)}
              />
            ))}
          </DisclosureList>
        </DialogContentSection>

        <DialogContentSection ariaLabel="Configure" menuGroup>
          <Heading as="h3" size="xs" variant="muted">
            Configure
          </Heading>
          <DisclosureList>
            {selectedMode === "part" ? (
              <>
                <AddToSessionRootNoteItem
                  icon={<Music3 />}
                  isOpen={sessionDisclosure.openChoice === "key"}
                  label="Root Note"
                  selectedRootNote={selectedRootNote}
                  value={rootNote}
                  onChange={handleRootNoteSelect}
                  onToggle={() => sessionDisclosure.toggleChoice("key")}
                />

                <DisclosureListItem
                  ariaLabel={`Choose chord or scale, ${selectedNoteCollectionName} selected`}
                  icon={<Orbit />}
                  isOpen={sessionDisclosure.openChoice === "collection"}
                  keepMounted
                  label="Chord or Scale"
                  panelVariant="menu"
                  preview={selectedNoteCollectionName}
                  onToggle={() => sessionDisclosure.toggleChoice("collection")}
                >
                  <NoteCollectionPicker
                    value={noteCollectionKey}
                    onChange={handleNoteCollectionSelect}
                  />
                </DisclosureListItem>
              </>
            ) : (
              <>
                <AddToSessionRootNoteItem
                  icon={<Music3 />}
                  isOpen={sessionDisclosure.openChoice === "key"}
                  label="Tonal Center"
                  selectedRootNote={selectedRootNote}
                  value={rootNote}
                  onChange={handleRootNoteSelect}
                  onToggle={() => sessionDisclosure.toggleChoice("key")}
                />

                <DisclosureListItem
                  ariaLabel={`Choose chord progression, ${progressionRomanLabel} gives ${progressionChordLabel}`}
                  icon={<ListMusic />}
                  isOpen={sessionDisclosure.openChoice === "progression"}
                  keepMounted
                  label="Progression"
                  panelVariant="menu"
                  preview={
                    <span className={localStyles.progressionChordPreview}>
                      {progressionTitleLabel}
                    </span>
                  }
                  subtitle={
                    <span className={localStyles.progressionChordPreview}>
                      {progressionChordLabel}
                    </span>
                  }
                  onToggle={() => sessionDisclosure.toggleChoice("progression")}
                >
                  <ChordProgressionPicker
                    customSelected={
                      effectiveProgressionSelection.kind === "custom"
                    }
                    onManageCustom={() => setIsCustomProgressionsOpen(true)}
                    rootNote={selectedRootNote}
                    value={selectedProgressionKey}
                    onChange={(candidateKey) => {
                      setProgressionSelection({
                        kind: "built-in",
                        progressionKey: candidateKey,
                      });
                      sessionDisclosure.closeChoice("progression");
                    }}
                  />
                </DisclosureListItem>

                <DisclosureListItem
                  ariaLabel={`Choose chords to add, ${selectedChordListOption.title} selected`}
                  icon={<ListChecks />}
                  isOpen={sessionDisclosure.openChoice === "chord-list"}
                  keepMounted
                  label="Chords to Add"
                  panelVariant="menu"
                  preview={selectedChordListOption.title}
                  onToggle={() => sessionDisclosure.toggleChoice("chord-list")}
                >
                  <DisclosureList>
                    {chordListOptions.map((option) => (
                      <DisclosureListChoice
                        key={option.id}
                        label={option.title}
                        selected={chordListMode === option.id}
                        subtitle={option.subtitle}
                        onClick={() => {
                          setChordListMode(option.id);
                          sessionDisclosure.closeChoice("chord-list");
                        }}
                      />
                    ))}
                  </DisclosureList>
                </DisclosureListItem>
              </>
            )}
          </DisclosureList>
        </DialogContentSection>

        <DialogContentSection
          ariaLabel={
            selectedMode === "part"
              ? "Optional Modules"
              : "Optional Modules in Each Part"
          }
          menuGroup
        >
          <Heading as="h3" size="xs" variant="muted">
            {selectedMode === "part"
              ? "Modules (Optional)"
              : "Modules in Each Part (Optional)"}
          </Heading>
          <ModuleCreationList
            context="session"
            instrumentCreationRangeContext={instrumentCreationRangeContext}
            onDraftChange={setModuleDraft}
            canSetPartLength={selectedMode !== "chord-progression"}
            rhythmMeter={partsMeter}
            rhythmPreferredStarterId={rhythmPreferredStarterId}
          />
        </DialogContentSection>
      </DialogContent>
      <DialogFooter>
        <DialogFooterActionBar ariaLabel="Selection">
          {canReplaceSession ? (
            <DialogFooterActionGroup placement="secondary">
              <CheckOptionButton
                label="Replace Existing Parts"
                selected={replaceSession}
                onClick={() =>
                  setReplaceSession((currentValue) => !currentValue)
                }
              />
            </DialogFooterActionGroup>
          ) : null}
          <DialogFooterActionGroup placement="primary">
            <Button
              label={actionLabel}
              preventConcurrentClicks
              size="lg"
              onClick={handleSubmit}
            />
          </DialogFooterActionGroup>
        </DialogFooterActionBar>
      </DialogFooter>
      <CustomChordProgressionsDialog
        isOpen={isCustomProgressionsOpen}
        mode="choose"
        selectedId={
          effectiveProgressionSelection.kind === "custom"
            ? effectiveProgressionSelection.progressionId
            : undefined
        }
        onClose={() => setIsCustomProgressionsOpen(false)}
        onDeleteSelected={() =>
          setProgressionSelection(getDefaultProgressionSelection())
        }
        onSelect={(progression) => {
          setProgressionSelection({
            kind: "custom",
            progressionId: progression.id,
          });
          sessionDisclosure.closeChoice("progression");
        }}
      />
    </>
  );
}
