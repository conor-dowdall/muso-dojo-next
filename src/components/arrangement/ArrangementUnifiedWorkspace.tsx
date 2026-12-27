"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { LibraryBig, Plus, RefreshCw } from "lucide-react";
import { partSequenceCoordinator } from "@/audio";
import { NoteColorProvider } from "@/components/note-colors/NoteColorProvider";
import { SessionChart } from "@/components/session/SessionView";
import { Button } from "@/components/ui/buttons/Button";
import { OptionButton } from "@/components/ui/buttons/OptionButton";
import { ControlHeader } from "@/components/ui/control-header/ControlHeader";
import { Text } from "@/components/ui/typography/Text";
import { WorkspaceEmptyState } from "@/components/workspace/WorkspaceEmptyState";
import { useArrangementChartCue } from "@/hooks/audio/useArrangementChartCue";
import { useArrangementTransport } from "@/hooks/audio/useArrangementTransport";
import { useAppStore } from "@/stores/appStore";
import { ArrangementHeader } from "./ArrangementHeader";
import { ArrangementSectionPicker } from "./ArrangementSectionPicker";
import { ArrangementSectionPlaybackDialog } from "./ArrangementSectionPlaybackDialog";
import { ArrangementSectionTile } from "./ArrangementSectionTile";
import { ArrangementSectionToolbar } from "./ArrangementSectionToolbar";
import { ArrangementSectionUpdateDialog } from "./ArrangementSectionUpdateDialog";
import {
  formatSectionPlayProgress,
  formatSourceNotice,
  getArrangementSectionTitle,
  getSectionSourceStatusLabel,
  summarizeArrangementSources,
} from "./arrangementSectionPresentation";
import styles from "./ArrangementUnifiedWorkspace.module.css";

export function ArrangementUnifiedWorkspace({
  arrangementId,
  onOpenLibrary,
  onUsePreviousInterface,
}: {
  arrangementId: string;
  onOpenLibrary: (returnFocusTo?: HTMLElement | null) => void;
  onUsePreviousInterface: () => void;
}) {
  const arrangement = useAppStore((state) => state.arrangements[arrangementId]);
  const sessions = useAppStore((state) => state.sessions);
  const noteColorConfig = useAppStore(
    (state) => state.dojoSettings.noteColorConfig,
  );
  const actions = useAppStore(
    useShallow((state) => ({
      addSection: state.addArrangementSectionFromSession,
      cloneEntry: state.cloneArrangementEntry,
      moveEntry: state.moveArrangementEntry,
      removeEntry: state.removeArrangementEntry,
      setPlayCount: state.setArrangementEntryPlayCount,
      updateChangedSections: state.updateChangedArrangementSections,
    })),
  );
  const [selectedEntryId, setSelectedEntryId] = useState<string | undefined>(
    () => arrangement?.entries[0]?.id,
  );
  const [pickerEntryId, setPickerEntryId] = useState<string | undefined>();
  const [playbackDialogEntryId, setPlaybackDialogEntryId] = useState<
    string | undefined
  >();
  const [playbackDialogOpen, setPlaybackDialogOpen] = useState(false);
  const [updateDialogOpen, setUpdateDialogOpen] = useState(false);
  const tileRefs = useRef(new Map<string, HTMLLIElement>());
  const transport = useArrangementTransport(arrangementId);

  // The toolbar and chart share one target. During a count-in nothing is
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

  useEffect(() => {
    if (!transport.activeEntryId) return;
    const activeEntryId = transport.activeEntryId;
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    tileRefs.current.get(activeEntryId)?.scrollIntoView({
      behavior: reducedMotion ? "auto" : "smooth",
      block: "nearest",
      inline: "nearest",
    });
    const selectionTimer = globalThis.setTimeout(
      () => setSelectedEntryId(activeEntryId),
      0,
    );
    return () => globalThis.clearTimeout(selectionTimer);
  }, [transport.activeEntryId]);

  if (!arrangement) return null;

  const { entries } = arrangement;
  const findSection = (sectionId: string | undefined) =>
    arrangement.sections.find(({ id }) => id === sectionId);
  const getTitle = (sectionId: string | undefined) => {
    const section = findSection(sectionId);
    return section ? getArrangementSectionTitle(section, sessions) : "Section";
  };

  const targetIndex = entries.findIndex(({ id }) => id === targetEntry?.id);
  const targetSection = findSection(targetEntry?.sectionId);
  const targetSession = targetSection
    ? sessions[targetSection.source.sessionId]
    : undefined;
  const pickerOpen =
    targetEntry !== undefined && pickerEntryId === targetEntry.id;
  const pickerId = `session-picker-${targetEntry?.id}`;

  const presentation = chartCue.presentation;
  const presentationSection = findSection(presentation?.sectionId);
  const presentationTitle = getTitle(presentation?.sectionId);
  // While counting in, the Section about to start is the upcoming one.
  let upcomingEntryId: string | undefined;
  if (transport.isActive && transport.activeEntryId === undefined) {
    upcomingEntryId = transport.pendingEntryId;
  } else if (transport.isActive && presentation?.kind === "upcoming") {
    upcomingEntryId = presentation.entryId;
  }
  const playbackDialogIndex = entries.findIndex(
    ({ id }) => id === playbackDialogEntryId,
  );
  const playbackDialogEntry = entries[playbackDialogIndex];

  const defaultSession = Object.values(sessions).find(
    ({ parts }) => parts.length > 0,
  );
  const sourceNotice = formatSourceNotice({
    unavailableCount: sources.unavailablePositionCount,
    updateCount: sources.updateablePositionCount,
  });

  const stopForMutation = () => {
    if (transport.isActive) partSequenceCoordinator.stop();
  };
  const openPlayback = (entryId: string) => {
    setPlaybackDialogEntryId(entryId);
    setPlaybackDialogOpen(true);
  };
  const revealEntry = (entryId: string) => {
    globalThis.setTimeout(() => {
      tileRefs.current
        .get(entryId)
        ?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }, 0);
  };
  const selectEntry = (entryId: string) => {
    setSelectedEntryId(entryId);
    setPickerEntryId(undefined);
  };
  const addSection = () => {
    if (!defaultSession) return;
    stopForMutation();
    const result = actions.addSection(arrangementId, defaultSession.id);
    if (!result) return;
    selectEntry(result.entryId);
    revealEntry(result.entryId);
  };
  const moveEntry = (entryId: string, direction: "earlier" | "later") => {
    stopForMutation();
    setSelectedEntryId(entryId);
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
    setSelectedEntryId(nextEntryId);
    setPickerEntryId(undefined);
    globalThis.setTimeout(() => {
      const nextTile = nextEntryId
        ? tileRefs.current.get(nextEntryId)?.querySelector("button")
        : undefined;
      const target =
        nextTile ??
        document.querySelector<HTMLElement>(
          '[aria-label="Arrangement actions"] button:not(:disabled)',
        );
      target?.focus();
    }, 0);
  };

  return (
    <NoteColorProvider config={noteColorConfig}>
      <div className={styles.workspace}>
        <ArrangementHeader
          arrangementId={arrangementId}
          canAddSection={defaultSession !== undefined}
          interfaceSwitch={{
            label: "Previous Interface",
            onSwitch: onUsePreviousInterface,
          }}
          transport={transport}
          onAddSection={addSection}
          onOpenLibrary={onOpenLibrary}
        />

        {entries.length === 0 ? (
          defaultSession ? (
            <WorkspaceEmptyState
              action={
                <Button
                  icon={<Plus />}
                  label="Add First Section"
                  size="sm"
                  onClick={addSection}
                />
              }
            >
              Adding a Session captures its current Parts and playback settings.
              If the Session changes, you can update the Section later.
            </WorkspaceEmptyState>
          ) : (
            <WorkspaceEmptyState
              action={
                <Button
                  icon={<LibraryBig />}
                  label="Open Library"
                  size="sm"
                  onClick={() => onOpenLibrary()}
                />
              }
            >
              Arrangements are built from Sessions. Add at least one Part to a
              Session first.
            </WorkspaceEmptyState>
          )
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
                      icon={<RefreshCw />}
                      label="Update All"
                      size="sm"
                      onClick={() => {
                        stopForMutation();
                        setUpdateDialogOpen(true);
                      }}
                    />
                  ) : undefined
                }
              />
            ) : null}

            <ol aria-label="Sections" className={styles.sequence}>
              {entries.map((entry, entryIndex) => (
                <li
                  key={entry.id}
                  ref={(node) => {
                    if (node) tileRefs.current.set(entry.id, node);
                    else tileRefs.current.delete(entry.id);
                  }}
                  className={styles.tileHost}
                >
                  <ArrangementSectionTile
                    current={transport.activeEntryId === entry.id}
                    entryIndex={entryIndex}
                    playbackActive={transport.isActive}
                    playCount={entry.playCount}
                    selected={entry.id === targetEntry?.id}
                    statusLabel={getSectionSourceStatusLabel(
                      sources.statusBySectionId.get(entry.sectionId),
                    )}
                    title={getTitle(entry.sectionId)}
                    upcoming={entry.id === upcomingEntryId}
                    onOpenPlayback={() => openPlayback(entry.id)}
                    onSelect={() => selectEntry(entry.id)}
                  />
                </li>
              ))}
              <li className={styles.tileHost}>
                <OptionButton
                  aria-label="Add Section to end"
                  className={styles.addTile}
                  disabled={!defaultSession}
                  icon={<Plus />}
                  presentation="tile"
                  label={undefined}
                  onClick={addSection}
                />
              </li>
            </ol>

            {targetEntry && targetSection ? (
              <div className={styles.target}>
                <ArrangementSectionToolbar
                  effectiveTempoBpm={
                    targetEntry.tempoOverrideBpm ?? arrangement.tempoBpm
                  }
                  entryIndex={targetIndex}
                  hasTempoOverride={targetEntry.tempoOverrideBpm !== undefined}
                  loopActive={
                    transport.snapshot.mode === "arrangement-entry-loop" &&
                    playbackEntryId === targetEntry.id
                  }
                  pickerId={pickerId}
                  pickerOpen={pickerOpen}
                  playCount={targetEntry.playCount}
                  progressLabel={
                    transport.isActive
                      ? formatSectionPlayProgress({
                          isEnding:
                            transport.snapshot.activeStepId ===
                            `${arrangementId}:ending`,
                          playCount: transport.activePlayCount,
                          playIndex: transport.activePlayIndex,
                        })
                      : undefined
                  }
                  sectionCount={entries.length}
                  statusLabel={getSectionSourceStatusLabel(
                    sources.statusBySectionId.get(targetSection.id),
                  )}
                  title={getTitle(targetSection.id)}
                  onDuplicate={() => duplicateEntry(targetEntry.id)}
                  onMove={(direction) => moveEntry(targetEntry.id, direction)}
                  onOpenPlayback={() => openPlayback(targetEntry.id)}
                  onPlayCountChange={(playCount) => {
                    stopForMutation();
                    setSelectedEntryId(targetEntry.id);
                    actions.setPlayCount(
                      arrangementId,
                      targetEntry.id,
                      playCount,
                    );
                  }}
                  onRemove={() => removeEntry(targetEntry.id)}
                  onTogglePicker={() => {
                    stopForMutation();
                    setSelectedEntryId(targetEntry.id);
                    setPickerEntryId(pickerOpen ? undefined : targetEntry.id);
                  }}
                />
                {pickerOpen ? (
                  <div className={styles.picker}>
                    <ArrangementSectionPicker
                      arrangementId={arrangementId}
                      id={pickerId}
                      sectionId={targetSection.id}
                      sectionLabel={`Section ${targetIndex + 1}`}
                      onBeforeChange={stopForMutation}
                      onClose={() => setPickerEntryId(undefined)}
                    />
                  </div>
                ) : targetSession?.parts.length === 0 ? (
                  <Text as="p" size="xs" variant="muted">
                    {targetSession.name} has no Parts to update
                  </Text>
                ) : null}
              </div>
            ) : null}

            {presentationSection && presentation ? (
              <SessionChart
                activePartId={
                  presentation.kind === "current"
                    ? presentation.activeSourcePartId
                    : undefined
                }
                ariaLabel={
                  presentation.kind === "upcoming"
                    ? `Up Next, ${presentationTitle}`
                    : `${presentationTitle} Chart`
                }
                backingBand={presentationSection.backingBand}
                parts={presentationSection.parts}
              />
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
            setPickerEntryId(undefined);
            setUpdateDialogOpen(false);
          }}
        />
        {playbackDialogEntry ? (
          <ArrangementSectionPlaybackDialog
            key={playbackDialogEntry.id}
            arrangementId={arrangementId}
            entryId={playbackDialogEntry.id}
            isOpen={playbackDialogOpen}
            sectionNumber={String(playbackDialogIndex + 1)}
            title={`Playback for ${getTitle(playbackDialogEntry.sectionId)}`}
            onClose={() => setPlaybackDialogOpen(false)}
          />
        ) : null}
      </div>
    </NoteColorProvider>
  );
}
