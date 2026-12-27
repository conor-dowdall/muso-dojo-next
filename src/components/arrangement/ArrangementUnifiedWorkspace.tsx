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
import { useDragReorder } from "@/hooks/interaction/useDragReorder";
import { useIsInView } from "@/hooks/interaction/useIsInView";
import { useAppStore } from "@/stores/appStore";
import { ArrangementPlayAlong } from "./ArrangementPlayAlong";
import { ArrangementSectionEditGroup } from "./ArrangementSectionEditGroup";
import { ArrangementSectionPlaybackDialog } from "./ArrangementSectionPlaybackDialog";
import { ArrangementSectionTile } from "./ArrangementSectionTile";
import { ArrangementSectionToolbar } from "./ArrangementSectionToolbar";
import { ArrangementSectionUpdateDialog } from "./ArrangementSectionUpdateDialog";
import { ArrangementSessionDialog } from "./ArrangementSessionDialog";
import { ArrangementTopBar } from "./ArrangementTopBar";
import {
  formatSourceNotice,
  getArrangementSectionTitle,
  getSectionPass,
  getSectionSourceStatusLabel,
  summarizeArrangementSources,
} from "./arrangementSectionPresentation";
import styles from "./ArrangementUnifiedWorkspace.module.css";

function getScrollBehavior(): ScrollBehavior {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? "auto"
    : "smooth";
}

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
      moveEntryToIndex: state.moveArrangementEntryToIndex,
      removeEntry: state.removeArrangementEntry,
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
  const [addedEntryId, setAddedEntryId] = useState<string | undefined>();
  const [playbackDialogEntryId, setPlaybackDialogEntryId] = useState<
    string | undefined
  >();
  const [playbackDialogOpen, setPlaybackDialogOpen] = useState(false);
  const [playbackDialogEdits, setPlaybackDialogEdits] = useState(false);
  const [updateDialogOpen, setUpdateDialogOpen] = useState(false);
  const tileRefs = useRef(new Map<string, HTMLLIElement>());
  const sequenceRef = useRef<HTMLOListElement>(null);
  const chartRef = useRef<HTMLDivElement>(null);
  const topBarRef = useRef<HTMLElement>(null);
  const topBarInView = useIsInView(topBarRef);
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

  const presentation = chartCue.presentation;
  const activeSourcePartId =
    presentation?.kind === "current"
      ? presentation.activeSourcePartId
      : undefined;

  useEffect(() => {
    if (!transport.activeEntryId) return;
    const activeEntryId = transport.activeEntryId;
    const selectionTimer = globalThis.setTimeout(
      () => setSelectedEntryId(activeEntryId),
      0,
    );
    return () => globalThis.clearTimeout(selectionTimer);
  }, [transport.activeEntryId]);

  // Follow the music hands-free. The tiles move only within their own row, so
  // they never pull the page away from the bar being played.
  useEffect(() => {
    const sequence = sequenceRef.current;
    const tile = playbackEntryId
      ? tileRefs.current.get(playbackEntryId)
      : undefined;
    if (!sequence || !tile) return;
    sequence.scrollTo({
      behavior: getScrollBehavior(),
      left: tile.offsetLeft - (sequence.clientWidth - tile.clientWidth) / 2,
    });
  }, [playbackEntryId]);

  useEffect(() => {
    if (!transport.isActive) return;
    const chart = chartRef.current;
    const bar =
      chart
        ?.querySelector('[data-part-sequence-state="active"]')
        ?.closest("li") ?? chart?.querySelector("li");
    bar?.scrollIntoView({ behavior: getScrollBehavior(), block: "nearest" });
  }, [activeSourcePartId, presentation?.entryId, transport.isActive]);

  // Reordering would interrupt the music, so it waits until playback stops.
  const reorder = useDragReorder({
    enabled: !transport.isActive && (arrangement?.entries.length ?? 0) > 1,
    listRef: sequenceRef,
    onReorder: (entryId, index) => {
      setSelectedEntryId(entryId);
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

  const targetIndex = entries.findIndex(({ id }) => id === targetEntry?.id);
  const targetSection = findSection(targetEntry?.sectionId);
  const targetSession = targetSection
    ? sessions[targetSection.source.sessionId]
    : undefined;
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

  const sessionDialogIndex = entries.findIndex(
    ({ id }) => id === sessionDialogEntryId,
  );
  const sessionDialogEntry = entries[sessionDialogIndex];
  const canAddSection = Object.values(sessions).some(
    ({ parts }) => parts.length > 0,
  );
  const isEnding =
    transport.isActive &&
    transport.snapshot.activeStepId === `${arrangementId}:ending`;
  // The readout names whatever the chart shows, including an early turn.
  const isUpcoming = presentation?.kind === "upcoming";
  const upcomingEntry = isUpcoming
    ? entries.find(({ id }) => id === presentation.entryId)
    : undefined;
  let playAlongPass: ReturnType<typeof getSectionPass>;
  if (upcomingEntry) {
    playAlongPass = getSectionPass(0, upcomingEntry.playCount);
  } else if (!isEnding) {
    playAlongPass = getSectionPass(
      transport.activePlayIndex,
      transport.activePlayCount,
    );
  }
  const sourceNotice = formatSourceNotice({
    unavailableCount: sources.unavailablePositionCount,
    updateCount: sources.updateablePositionCount,
  });

  const stopForMutation = () => {
    if (transport.isActive) partSequenceCoordinator.stop();
  };
  // One dialog per Section: playback choices from a tile while the music
  // plays, editing choices from the toolbar while it does not.
  const openSectionDialog = (entryId: string, edits: boolean) => {
    setPlaybackDialogEntryId(entryId);
    setPlaybackDialogEdits(edits);
    setPlaybackDialogOpen(true);
  };
  const openSessionDialog = (entryId?: string) => {
    setAddedEntryId(undefined);
    setSessionDialogEntryId(entryId);
    setSessionDialogOpen(true);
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
      const result = actions.addSection(arrangementId, sessionId);
      if (result) {
        setSelectedEntryId(result.entryId);
        setAddedEntryId(result.entryId);
      }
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
  const stopPlaying = () => {
    partSequenceCoordinator.stop();
    // Stop leaves with the readout, so hand focus to the matching control.
    globalThis.setTimeout(() => {
      document
        .querySelector<HTMLElement>('[aria-label="Play Arrangement"]')
        ?.focus({ preventScroll: true });
    }, 0);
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
    setSelectedEntryId(cloneId);
    revealEntry(cloneId);
  };
  const removeEntry = (entryId: string) => {
    stopForMutation();
    const index = entries.findIndex(({ id }) => id === entryId);
    const nextEntryId = entries[index + 1]?.id ?? entries[index - 1]?.id;
    actions.removeEntry(arrangementId, entryId);
    setSelectedEntryId(nextEntryId);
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
          barRef={topBarRef}
          transport={transport}
          onOpenLibrary={onOpenLibrary}
          onUsePreviousInterface={onUsePreviousInterface}
        />

        {entries.length === 0 ? (
          canAddSection ? (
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
              Adding a Session captures its current Parts and playback settings.
              If the Session changes, you can update the Section later.
            </WorkspaceEmptyState>
          ) : (
            <WorkspaceEmptyState
              action={
                <Button
                  data-arrangement-empty-action
                  icon={<LibraryBig />}
                  label="Open Library"
                  size="lg"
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
            {sourceNotice !== "" && !transport.isActive ? (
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

            <div
              className={styles.map}
              data-playing={transport.isActive || undefined}
            >
              <ol
                ref={sequenceRef}
                aria-label="Sections"
                className={styles.sequence}
                data-playing={transport.isActive || undefined}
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
                      current={transport.activeEntryId === entry.id}
                      entryIndex={entryIndex}
                      playbackActive={transport.isActive}
                      playCount={entry.playCount}
                      selected={entry.id === targetEntry?.id}
                      statusLabel={
                        transport.isActive
                          ? undefined
                          : getSectionSourceStatusLabel(
                              sources.statusBySectionId.get(entry.sectionId),
                            )
                      }
                      title={getTitle(entry.sectionId)}
                      upcoming={entry.id === upcomingEntryId}
                      onOpenPlayback={() => openSectionDialog(entry.id, false)}
                      onSelect={() => setSelectedEntryId(entry.id)}
                    />
                  </li>
                ))}
                <li className={styles.addTileHost}>
                  <OptionButton
                    aria-label="Add Section to end"
                    className={styles.addTile}
                    disabled={!canAddSection}
                    icon={<Plus />}
                    presentation="tile"
                    label={undefined}
                    onClick={() => openSessionDialog()}
                  />
                </li>
              </ol>

              {targetEntry && targetSection ? (
                transport.isActive ? (
                  <ArrangementPlayAlong
                    isUpcoming={isUpcoming}
                    pass={playAlongPass}
                    showStop={!topBarInView}
                    title={isEnding ? "Ending" : presentationTitle}
                    onStop={stopPlaying}
                  />
                ) : (
                  <div className={styles.target}>
                    <ArrangementSectionToolbar
                      arrangementId={arrangementId}
                      entryId={targetEntry.id}
                      entryIndex={targetIndex}
                      playCount={targetEntry.playCount}
                      statusLabel={getSectionSourceStatusLabel(
                        sources.statusBySectionId.get(targetSection.id),
                      )}
                      tempoOverrideBpm={targetEntry.tempoOverrideBpm}
                      title={getTitle(targetSection.id)}
                      onChangeSession={() => openSessionDialog(targetEntry.id)}
                      onOpenMenu={() => openSectionDialog(targetEntry.id, true)}
                      onPlayCountChange={(playCount) =>
                        actions.setPlayCount(
                          arrangementId,
                          targetEntry.id,
                          playCount,
                        )
                      }
                    />
                    {targetSession?.parts.length === 0 ? (
                      <Text as="p" size="xs" variant="muted">
                        {targetSession.name} has no Parts to update
                      </Text>
                    ) : null}
                  </div>
                )
              ) : null}
            </div>

            {presentationSection && presentation ? (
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
        {playbackDialogEntry ? (
          <ArrangementSectionPlaybackDialog
            key={playbackDialogEntry.id}
            arrangementId={arrangementId}
            entryId={playbackDialogEntry.id}
            isOpen={playbackDialogOpen}
            sectionNumber={String(playbackDialogIndex + 1)}
            editActions={
              playbackDialogEdits ? (
                <ArrangementSectionEditGroup
                  entryIndex={playbackDialogIndex}
                  sectionCount={entries.length}
                  onDuplicate={() => {
                    setPlaybackDialogOpen(false);
                    duplicateEntry(playbackDialogEntry.id);
                  }}
                  onMove={(direction) =>
                    moveEntry(playbackDialogEntry.id, direction)
                  }
                  onRemove={() => {
                    setPlaybackDialogOpen(false);
                    removeEntry(playbackDialogEntry.id);
                  }}
                />
              ) : undefined
            }
            title={
              playbackDialogEdits
                ? getTitle(playbackDialogEntry.sectionId)
                : `Playback for ${getTitle(playbackDialogEntry.sectionId)}`
            }
            onClose={() => setPlaybackDialogOpen(false)}
          />
        ) : null}
      </div>
    </NoteColorProvider>
  );
}
