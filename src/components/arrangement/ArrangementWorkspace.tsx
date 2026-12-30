"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { ListMusic, Plus, RefreshCw } from "lucide-react";
import { getArrangementEndingStepId, partSequenceCoordinator } from "@/audio";
import { NoteColorProvider } from "@/components/note-colors/NoteColorProvider";
import { SessionChart } from "@/components/session/SessionView";
import { Button } from "@/components/ui/buttons/Button";
import { OptionButton } from "@/components/ui/buttons/OptionButton";
import { chartBoxStyles } from "@/components/ui/chart-box/ChartBox";
import { ControlHeader } from "@/components/ui/control-header/ControlHeader";
import { ObjectMenuDialog } from "@/components/ui/object-menu";
import { Text } from "@/components/ui/typography/Text";
import { WorkspaceEmptyState } from "@/components/workspace/WorkspaceEmptyState";
import { useArrangementChartCue } from "@/hooks/audio/useArrangementChartCue";
import { useArrangementTransport } from "@/hooks/audio/useArrangementTransport";
import { useDragReorder } from "@/hooks/interaction/useDragReorder";
import { useAppStore } from "@/stores/appStore";
import { ArrangementControlBar } from "./ArrangementControlBar";
import { ArrangementEndingBar } from "./ArrangementEndingBar";
import { ArrangementEndingPanel } from "./ArrangementEndingPanel";
import { ArrangementEndingTile } from "./ArrangementEndingTile";
import { ArrangementProgressionChoice } from "./ArrangementProgressionChoice";
import { ArrangementProgressionPicker } from "./ArrangementProgressionPicker";
import { ArrangementSectionBar } from "./ArrangementSectionBar";
import { ArrangementSectionMenu } from "./ArrangementSectionMenu";
import { ArrangementSectionPlaybackDialog } from "./ArrangementSectionPlaybackDialog";
import { ArrangementSectionTile } from "./ArrangementSectionTile";
import { ArrangementSectionUpdateDialog } from "./ArrangementSectionUpdateDialog";
import { ArrangementSessionDialog } from "./ArrangementSessionDialog";
import { ArrangementSettingsDialog } from "./ArrangementSettingsDialog";
import { ArrangementTempoDialog } from "./ArrangementTempoDialog";
import { ArrangementTopBar } from "./ArrangementTopBar";
import {
  getArrangementEntryPlayback,
  resolveArrangementEntrySection,
} from "@/utils/arrangement/arrangementPlayback";
import { getArrangementSectionSession } from "@/utils/arrangement/arrangementSectionSource";
import {
  formatSourceNotice,
  getArrangementEndingSummary,
  getArrangementFinish,
  getArrangementSectionTitle,
  getSectionPass,
  getSectionSourceStatusLabel,
  summarizeArrangementSources,
} from "./arrangementSectionPresentation";
import styles from "./ArrangementWorkspace.module.css";

function getScrollBehavior(): ScrollBehavior {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? "auto"
    : "smooth";
}

export function ArrangementWorkspace({
  arrangementId,
  onOpenLibrary,
}: {
  arrangementId: string;
  onOpenLibrary: (returnFocusTo?: HTMLElement | null) => void;
}) {
  const arrangement = useAppStore((state) => state.arrangements[arrangementId]);
  const sessions = useAppStore((state) => state.sessions);
  const noteColorConfig = useAppStore(
    (state) => state.dojoSettings.noteColorConfig,
  );
  const actions = useAppStore(
    useShallow((state) => ({
      addProgression: state.addArrangementSectionFromProgression,
      addSection: state.addArrangementSectionFromSession,
      cloneEntry: state.cloneArrangementEntry,
      moveEntry: state.moveArrangementEntry,
      moveEntryToIndex: state.moveArrangementEntryToIndex,
      removeEntry: state.removeArrangementEntry,
      renameSection: state.renameArrangementSection,
      replaceProgression: state.replaceArrangementSectionProgression,
      replaceSection: state.replaceArrangementSectionFromSession,
      setPlayCount: state.setArrangementEntryPlayCount,
      updateChangedSections: state.updateChangedArrangementSections,
    })),
  );
  const [selectedEntryId, setSelectedEntryId] = useState<string | undefined>(
    () => arrangement?.entries[0]?.id,
  );
  // An undefined target adds a Section; an entry id changes that Section.
  const [sessionDialogEntryId, setSessionDialogEntryId] = useState<
    string | undefined
  >();
  const [sessionDialogOpen, setSessionDialogOpen] = useState(false);
  // Each visit to the dialog starts with its lists closed.
  const [sessionDialogVisit, setSessionDialogVisit] = useState(0);
  const [addedEntryId, setAddedEntryId] = useState<string | undefined>();
  // The Section dialogs share one target, kept while a dialog animates away.
  const [dialogEntryId, setDialogEntryId] = useState<string | undefined>();
  const [openDialog, setOpenDialog] = useState<
    "menu" | "playback" | "progression" | "settings" | "tempo" | undefined
  >();
  const [isEndingSelected, setIsEndingSelected] = useState(false);
  const [isSectionLoopOn, setIsSectionLoopOn] = useState(false);
  const [updateDialogOpen, setUpdateDialogOpen] = useState(false);
  const tileRefs = useRef(new Map<string, HTMLLIElement>());
  const sequenceRef = useRef<HTMLOListElement>(null);
  const chartRef = useRef<HTMLDivElement>(null);
  const transport = useArrangementTransport(arrangementId);

  // The control bar and chart share one target. During a count-in nothing is
  // sounding yet, so they already show the Section that is about to start.
  const playbackEntryId = transport.activeEntryId ?? transport.pendingEntryId;
  const targetEntry =
    arrangement?.entries.find(({ id }) => id === playbackEntryId) ??
    arrangement?.entries.find(({ id }) => id === selectedEntryId) ??
    arrangement?.entries[0];
  const chartCue = useArrangementChartCue(
    transport.plan,
    targetEntry
      ? { entryId: targetEntry.id, sectionId: targetEntry.sectionId }
      : undefined,
  );
  const sources = useMemo(
    () => summarizeArrangementSources(arrangement, sessions),
    [arrangement, sessions],
  );

  const presentation = chartCue.presentation;
  const activeSourcePartId =
    presentation?.kind === "current"
      ? presentation.activeSourcePartId
      : undefined;

  const isEnding =
    transport.isActive &&
    (transport.snapshot.activeStepId ?? transport.snapshot.pendingStepId) ===
      getArrangementEndingStepId(arrangementId);
  const isPlayingSections = transport.isActive && !isEnding;
  const showsEnding = transport.isActive ? isEnding : isEndingSelected;

  // The selection follows the music, so Stop leaves the player where they are.
  useEffect(() => {
    const activeEntryId = isEnding ? undefined : transport.activeEntryId;
    if (!activeEntryId && !isEnding) return;
    const selectionTimer = globalThis.setTimeout(() => {
      if (activeEntryId) setSelectedEntryId(activeEntryId);
      setIsEndingSelected(isEnding);
    }, 0);
    return () => globalThis.clearTimeout(selectionTimer);
  }, [isEnding, transport.activeEntryId]);

  useEffect(() => {
    if (!transport.isActive || isEnding) return;
    const chart = chartRef.current;
    const bar =
      chart
        ?.querySelector('[data-part-sequence-state="active"]')
        ?.closest("li") ?? chart?.querySelector("li");
    bar?.scrollIntoView({ behavior: getScrollBehavior(), block: "nearest" });
  }, [activeSourcePartId, isEnding, presentation?.entryId, transport.isActive]);

  const selectEntry = (entryId: string | undefined) => {
    // The song is over once its Ending rings, so moving on lets it go.
    if (isEnding) partSequenceCoordinator.stop();
    setSelectedEntryId(entryId);
    setIsEndingSelected(false);
  };

  // Reordering would interrupt the music, so it waits until playback stops.
  const reorder = useDragReorder({
    enabled: !transport.isActive && (arrangement?.entries.length ?? 0) > 1,
    listRef: sequenceRef,
    onReorder: (entryId, index) => {
      selectEntry(entryId);
      actions.moveEntryToIndex(arrangementId, entryId, index);
    },
  });

  if (!arrangement) return null;

  const { entries } = arrangement;
  const findSection = (sectionId: string | undefined) =>
    arrangement.sections.find(({ id }) => id === sectionId);
  const getTitle = (sectionId: string | undefined) => {
    const section = findSection(sectionId);
    return section ? getArrangementSectionTitle(section, sessions) : "Section";
  };

  // The bar names whatever the chart shows, including an early turn.
  const barIndex = Math.max(
    0,
    entries.findIndex(({ id }) => id === presentation?.entryId),
  );
  const barEntry = entries[barIndex];
  const barSection = findSection(barEntry?.sectionId);
  const barSession =
    barSection && getArrangementSectionSession(barSection, sessions);
  const presentationEntry = entries.find(
    ({ id }) => id === presentation?.entryId,
  );
  const presentationSection =
    presentationEntry &&
    resolveArrangementEntrySection(arrangement, presentationEntry);
  const presentationTitle = getTitle(presentation?.sectionId);
  // While counting in, the Section about to start is the upcoming one.
  let upcomingEntryId: string | undefined;
  if (transport.isActive && transport.activeEntryId === undefined) {
    upcomingEntryId = transport.pendingEntryId;
  } else if (transport.isActive && presentation?.kind === "upcoming") {
    upcomingEntryId = presentation.entryId;
  }
  const dialogEntryIndex = entries.findIndex(({ id }) => id === dialogEntryId);
  const dialogEntry = entries[dialogEntryIndex];
  const dialogTitle = getTitle(dialogEntry?.sectionId);
  const dialogSection = findSection(dialogEntry?.sectionId);

  const sessionDialogIndex = entries.findIndex(
    ({ id }) => id === sessionDialogEntryId,
  );
  const sessionDialogEntry = entries[sessionDialogIndex];
  const isUpcoming = presentation?.kind === "upcoming";
  const activePass = isEnding
    ? undefined
    : getSectionPass(transport.activePlayIndex, transport.activePlayCount);
  const sourceNotice = formatSourceNotice({
    unavailableCount: sources.unavailablePositionCount,
    updateCount: sources.updateablePositionCount,
  });

  const stopForMutation = () => {
    if (transport.isActive) partSequenceCoordinator.stop();
  };
  const openSectionDialog = (
    dialog: NonNullable<typeof openDialog>,
    entryId: string,
  ) => {
    setDialogEntryId(entryId);
    setOpenDialog(dialog);
  };
  const closeSectionDialog = () => setOpenDialog(undefined);
  const openSessionDialog = (entryId?: string) => {
    setAddedEntryId(undefined);
    setSessionDialogEntryId(entryId);
    setSessionDialogVisit((visit) => visit + 1);
    setSessionDialogOpen(true);
  };
  const showAddedSection = (result: { entryId: string } | undefined) => {
    if (!result) return;
    selectEntry(result.entryId);
    setAddedEntryId(result.entryId);
  };
  const chooseSession = (sessionId: string) => {
    stopForMutation();
    if (sessionDialogEntry) {
      actions.replaceSection(
        arrangementId,
        sessionDialogEntry.sectionId,
        sessionId,
      );
    } else {
      showAddedSection(actions.addSection(arrangementId, sessionId));
    }
    setSessionDialogOpen(false);
  };
  const focusTile = (entryId: string) =>
    tileRefs.current.get(entryId)?.querySelector("button")?.focus();
  const revealEntry = (entryId: string) => {
    globalThis.setTimeout(() => {
      tileRefs.current
        .get(entryId)
        ?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }, 0);
  };
  const moveEntry = (entryId: string, direction: "earlier" | "later") => {
    stopForMutation();
    selectEntry(entryId);
    actions.moveEntry(arrangementId, entryId, direction);
    revealEntry(entryId);
  };
  const duplicateEntry = (entryId: string) => {
    stopForMutation();
    const cloneId = actions.cloneEntry(arrangementId, entryId);
    if (!cloneId) return;
    selectEntry(cloneId);
    revealEntry(cloneId);
  };
  const removeEntry = (entryId: string) => {
    stopForMutation();
    const index = entries.findIndex(({ id }) => id === entryId);
    const nextEntryId = entries[index + 1]?.id ?? entries[index - 1]?.id;
    actions.removeEntry(arrangementId, entryId);
    selectEntry(nextEntryId);
    globalThis.setTimeout(() => {
      if (nextEntryId) {
        focusTile(nextEntryId);
        return;
      }
      document
        .querySelector<HTMLElement>("[data-arrangement-empty-action]")
        ?.focus();
    }, 0);
  };

  return (
    <NoteColorProvider config={noteColorConfig}>
      <div className={styles.workspace}>
        <ArrangementTopBar
          arrangementId={arrangementId}
          transport={transport}
          onOpenLibrary={onOpenLibrary}
        />

        {entries.length === 0 ? (
          <WorkspaceEmptyState
            action={
              <Button
                data-arrangement-empty-action
                icon={<Plus />}
                label="Add First Section"
                size="lg"
                onClick={() => openSessionDialog()}
              />
            }
          >
            Build a song from Chord Progressions and Sessions. You can change
            its key, time signature, rhythm and tempo for the whole song at
            once.
          </WorkspaceEmptyState>
        ) : (
          <section aria-label="Arrangement" className={styles.surface}>
            {sourceNotice !== "" ? (
              <ControlHeader
                aria-label="Arrangement source status"
                className={styles.sourceNotice}
                primary={
                  <span className={styles.sourceNoticeCopy}>
                    <Text as="span" size="sm" weight="semibold">
                      {sourceNotice}
                    </Text>
                    <Text as="span" size="xs" variant="muted">
                      Saved Arrangement content will still play.
                    </Text>
                  </span>
                }
                actions={
                  sources.updateablePositionCount > 0 ? (
                    <Button
                      disabled={transport.isActive}
                      icon={<RefreshCw />}
                      label="Update All"
                      size="lg"
                      onClick={() => {
                        stopForMutation();
                        setUpdateDialogOpen(true);
                      }}
                    />
                  ) : undefined
                }
              />
            ) : null}

            <ol
              ref={sequenceRef}
              aria-label="Sections"
              className={`${chartBoxStyles.grid} ${styles.sequence}`}
              {...reorder}
            >
              {entries.map((entry, entryIndex) => (
                <li
                  key={entry.id}
                  ref={(node) => {
                    if (node) tileRefs.current.set(entry.id, node);
                    else tileRefs.current.delete(entry.id);
                  }}
                  className={styles.tileHost}
                  data-reorder-id={entry.id}
                >
                  <ArrangementSectionTile
                    current={transport.activeEntryId === entry.id && !isEnding}
                    entry={entry}
                    entryIndex={entryIndex}
                    pass={
                      transport.activeEntryId === entry.id
                        ? activePass
                        : undefined
                    }
                    playbackActive={isPlayingSections}
                    selected={!showsEnding && entry.id === targetEntry?.id}
                    statusLabel={getSectionSourceStatusLabel(
                      sources.statusBySectionId.get(entry.sectionId),
                    )}
                    title={getTitle(entry.sectionId)}
                    upcoming={entry.id === upcomingEntryId}
                    onOpenPlayback={() =>
                      openSectionDialog("playback", entry.id)
                    }
                    onSelect={() => selectEntry(entry.id)}
                  />
                </li>
              ))}
              <li className={styles.tileHost}>
                <OptionButton
                  aria-label="Add Section to end"
                  className={styles.addTile}
                  disabled={transport.isActive}
                  icon={<Plus />}
                  presentation="tile"
                  label={undefined}
                  onClick={() => openSessionDialog()}
                />
              </li>
              <li className={styles.tileHost}>
                <ArrangementEndingTile
                  current={isEnding}
                  finish={getArrangementFinish(arrangement)}
                  summary={getArrangementEndingSummary(arrangement)}
                  playbackActive={transport.isActive}
                  selected={showsEnding}
                  onSelect={() => setIsEndingSelected(true)}
                />
              </li>
            </ol>

            <ArrangementControlBar>
              {showsEnding ? (
                <div aria-label="Ending" className={styles.target} role="group">
                  <ArrangementEndingBar arrangementId={arrangementId} />
                </div>
              ) : barEntry && barSection ? (
                <div
                  aria-label={
                    transport.isActive ? "Now playing" : "Selected Section"
                  }
                  className={styles.target}
                  role="group"
                >
                  <ArrangementSectionBar
                    arrangement={arrangement}
                    entry={barEntry}
                    entryIndex={barIndex}
                    isLoopOn={
                      transport.isActive
                        ? transport.snapshot.mode === "arrangement-entry-loop"
                        : isSectionLoopOn
                    }
                    isPlaying={transport.isActive}
                    isUpcoming={isUpcoming}
                    pass={
                      transport.activeEntryId === barEntry.id
                        ? activePass
                        : undefined
                    }
                    title={getTitle(barSection.id)}
                    onLoopToggle={() => setIsSectionLoopOn((isOn) => !isOn)}
                    onOpenMenu={() => openSectionDialog("menu", barEntry.id)}
                    onOpenSettings={() =>
                      openSectionDialog("settings", barEntry.id)
                    }
                    onOpenTempo={() => openSectionDialog("tempo", barEntry.id)}
                    onPlayCountChange={(playCount) =>
                      actions.setPlayCount(
                        arrangementId,
                        barEntry.id,
                        playCount,
                      )
                    }
                  />
                  {barSession?.parts.length === 0 ? (
                    <Text as="p" size="xs" variant="muted">
                      {barSession.name} has no Parts to update
                    </Text>
                  ) : null}
                </div>
              ) : null}
            </ArrangementControlBar>

            {showsEnding ? (
              <ArrangementEndingPanel
                arrangement={arrangement}
                firstTitle={getTitle(entries[0]?.sectionId)}
                isPlaying={isEnding}
                lastTitle={getTitle(entries.at(-1)?.sectionId)}
              />
            ) : presentationSection && presentation ? (
              <div ref={chartRef}>
                <SessionChart
                  activePartId={activeSourcePartId}
                  ariaLabel={
                    presentation.kind === "upcoming"
                      ? `Up Next, ${presentationTitle}`
                      : `${presentationTitle} Chart`
                  }
                  backingBand={presentationSection.backingBand}
                  prominence="large"
                  parts={presentationSection.parts}
                />
              </div>
            ) : null}
          </section>
        )}

        <ArrangementSectionUpdateDialog
          isOpen={updateDialogOpen}
          sectionCount={sources.updateablePositionCount}
          sessionCount={sources.updateableSessionCount}
          onClose={() => setUpdateDialogOpen(false)}
          onConfirm={() => {
            actions.updateChangedSections(arrangementId);
            setUpdateDialogOpen(false);
          }}
        />
        <ArrangementSessionDialog
          arrangementId={arrangementId}
          isOpen={sessionDialogOpen}
          progressionChoice={
            sessionDialogEntry ? undefined : (
              <ArrangementProgressionChoice
                key={sessionDialogVisit}
                arrangement={arrangement}
                onChoose={(selection, key) => {
                  stopForMutation();
                  showAddedSection(
                    actions.addProgression(arrangementId, selection, key),
                  );
                  setSessionDialogOpen(false);
                }}
              />
            )
          }
          restoreFocusOnClose={addedEntryId === undefined}
          target={
            sessionDialogEntry
              ? {
                  sectionId: sessionDialogEntry.sectionId,
                  sectionLabel: `Section ${sessionDialogIndex + 1}`,
                }
              : undefined
          }
          onAfterClose={() => {
            if (addedEntryId) focusTile(addedEntryId);
          }}
          onChoose={chooseSession}
          onClose={() => setSessionDialogOpen(false)}
        />
        {dialogEntry ? (
          <Fragment key={dialogEntry.id}>
            <ArrangementSectionPlaybackDialog
              arrangementId={arrangementId}
              entryId={dialogEntry.id}
              isOpen={openDialog === "playback"}
              sectionLabel={`Section ${dialogEntryIndex + 1}`}
              title={dialogTitle}
              onClose={closeSectionDialog}
            />
            <ArrangementSettingsDialog
              arrangementId={arrangementId}
              isOpen={openDialog === "settings"}
              sectionEntryId={dialogEntry.id}
              onClose={closeSectionDialog}
            />
            <ArrangementTempoDialog
              arrangementId={arrangementId}
              isOpen={openDialog === "tempo"}
              section={{ entryId: dialogEntry.id, title: dialogTitle }}
              onClose={closeSectionDialog}
            />
            <ObjectMenuDialog
              icon={<ListMusic />}
              isOpen={openDialog === "progression"}
              title="Change Chord Progression"
              onClose={closeSectionDialog}
            >
              <ArrangementProgressionPicker
                current={dialogSection?.parts[0]?.authoredProgression?.source}
                rootNote={
                  getArrangementEntryPlayback(arrangement, dialogEntry).key
                }
                onChoose={(selection) => {
                  stopForMutation();
                  actions.replaceProgression(
                    arrangementId,
                    dialogEntry.sectionId,
                    selection,
                  );
                  closeSectionDialog();
                }}
              />
            </ObjectMenuDialog>
            <ArrangementSectionMenu
              entryIndex={dialogEntryIndex}
              isOpen={openDialog === "menu"}
              progression={
                dialogSection && !dialogSection.source
                  ? {
                      onChange: () => setOpenDialog("progression"),
                      onRename: (name) =>
                        actions.renameSection(
                          arrangementId,
                          dialogSection.id,
                          name,
                        ),
                    }
                  : undefined
              }
              sectionCount={entries.length}
              statusLabel={getSectionSourceStatusLabel(
                sources.statusBySectionId.get(dialogEntry.sectionId),
              )}
              title={dialogTitle}
              onChangeSession={() => {
                closeSectionDialog();
                openSessionDialog(dialogEntry.id);
              }}
              onClose={closeSectionDialog}
              onDuplicate={() => {
                closeSectionDialog();
                duplicateEntry(dialogEntry.id);
              }}
              onMove={(direction) => moveEntry(dialogEntry.id, direction)}
              onRemove={() => {
                closeSectionDialog();
                removeEntry(dialogEntry.id);
              }}
            />
          </Fragment>
        ) : null}
      </div>
    </NoteColorProvider>
  );
}
