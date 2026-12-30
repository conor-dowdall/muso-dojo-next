"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { useShallow } from "zustand/react/shallow";
import styles from "./page.module.css";
import { AudioStatusViewport } from "@/components/audio/AudioStatusViewport";
import { Dialog } from "@/components/ui/dialog/Dialog";
import { AddToSessionDialog } from "@/components/session/AddToSessionDialog";
import { SessionHeader } from "@/components/session/SessionHeader";
import { SessionLoader } from "@/components/session/SessionLoader";
import { WorkspaceLibraryDialog } from "@/components/workspace/WorkspaceLibraryDialog";
import { PersistenceStatusViewport } from "@/components/workspace/PersistenceStatusViewport";
import { ArrangementWorkspace } from "@/components/arrangement/ArrangementWorkspace";
import { SessionTempoDialog } from "@/components/session/SessionTempoDialog";
import { SessionView } from "@/components/session/SessionView";
import {
  isSessionFocusViewMode,
  isSessionWorkspaceViewMode,
  requiresSessionParts,
  type SessionViewMode,
  type SessionWorkspaceViewMode,
} from "@/components/session/sessionViewMode";
import {
  createInstrumentCreationRangeContextFromSignature,
  createInstrumentCreationRangeContextSignature,
} from "@/components/instrument-creation/instrumentCreationRangeContext";
import {
  ensureAudioReady,
  musoAudioEngine,
  partSequenceCoordinator,
  stopAllAudioPlayback,
} from "@/audio";
import { useDojoGlobalShortcuts } from "@/hooks/interaction/useDojoGlobalShortcuts";
import { useSessionPlaybackReconciliation } from "@/hooks/audio/useSessionPlaybackReconciliation";
import { useWorkspaceAudioTransitionPolicy } from "@/hooks/audio/useWorkspaceAudioTransitionPolicy";
import { useAppStore, useHydrateAppStore } from "@/stores/appStore";
import { createChordProgressionParts } from "@/utils/music-part/createChordProgressionParts";
import { barMetersAreEqual } from "@/utils/rhythm/barMeter";
import { normalizeSessionBackingBandConfig } from "@/utils/session/sessionBackingBand";
import { createDefaultMusicPartConfig } from "@/utils/session/createSessionEntities";

interface HydratedSessionProps {
  onSessionViewModeChange: (mode: SessionViewMode) => void;
  sessionViewMode: SessionViewMode;
  sessionWorkspaceViewMode: SessionWorkspaceViewMode;
  viewModeTransitionPending: boolean;
}

function HydratedSession({
  onSessionViewModeChange,
  sessionViewMode,
  sessionWorkspaceViewMode,
  viewModeTransitionPending,
}: HydratedSessionProps) {
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [addDialogKey, setAddDialogKey] = useState(0);
  const [isSessionLibraryOpen, setIsSessionLibraryOpen] = useState(false);
  const [isSessionTempoOpen, setIsSessionTempoOpen] = useState(false);
  const [sessionLibraryReturnFocusTo, setSessionLibraryReturnFocusTo] =
    useState<HTMLElement | null>(null);
  const [sessionDialogKey, setSessionDialogKey] = useState(0);
  const [sessionDialogTempoId, setSessionDialogTempoId] = useState<
    string | null
  >(null);
  const activeSessionId = useAppStore((state) => state.activeSessionId);
  const activeWorkspace = useAppStore((state) => state.activeWorkspace);
  const workspaceMountRevision = useAppStore(
    (state) => state.workspaceMountRevision,
  );
  const instrumentCreationRangeContextSignature = useAppStore(
    useShallow((state) =>
      createInstrumentCreationRangeContextSignature(
        state.activeSessionId
          ? (state.sessions[state.activeSessionId]?.parts ?? [])
          : [],
      ),
    ),
  );
  const addPart = useAppStore((state) => state.addPart);
  const addParts = useAppStore((state) => state.addParts);
  const replaceParts = useAppStore((state) => state.replaceParts);
  const setSessionBackingBand = useAppStore(
    (state) => state.setSessionBackingBand,
  );
  const activeSessionPartCount = useAppStore((state) =>
    state.activeSessionId
      ? (state.sessions[state.activeSessionId]?.parts.length ?? 0)
      : 0,
  );
  const activeSessionMeter = useAppStore((state) =>
    state.activeSessionId
      ? state.sessions[state.activeSessionId]?.backingBand?.meter
      : undefined,
  );
  const isFocusViewMode = isSessionFocusViewMode(sessionViewMode);
  const closeAddDialog = () => setIsAddDialogOpen(false);
  const instrumentCreationRangeContext =
    createInstrumentCreationRangeContextFromSignature(
      instrumentCreationRangeContextSignature,
    );
  const openAddDialog = () => {
    setIsSessionLibraryOpen(false);
    setIsSessionTempoOpen(false);
    setAddDialogKey((currentKey) => currentKey + 1);
    setIsAddDialogOpen(true);
  };
  const openSessionLibrary = (returnFocusTo?: HTMLElement | null) => {
    setSessionLibraryReturnFocusTo(returnFocusTo ?? null);
    setIsAddDialogOpen(false);
    setSessionDialogKey((currentKey) => currentKey + 1);
    setSessionDialogTempoId(null);
    setIsSessionTempoOpen(false);
    setIsSessionLibraryOpen(true);
  };
  const openSessionTempo = (sessionId: string) => {
    setIsAddDialogOpen(false);
    setSessionDialogKey((currentKey) => currentKey + 1);
    setSessionDialogTempoId(sessionId);
    setIsSessionLibraryOpen(false);
    setIsSessionTempoOpen(true);
  };
  const handleSessionViewModeChange = (nextViewMode: SessionViewMode) => {
    if (nextViewMode !== "session") {
      setIsAddDialogOpen(false);
      void ensureAudioReady({ feedback: "silent" });
    }

    onSessionViewModeChange(nextViewMode);
  };
  const exitFocusViewMode = useCallback(() => {
    onSessionViewModeChange(sessionWorkspaceViewMode);
  }, [onSessionViewModeChange, sessionWorkspaceViewMode]);

  useDojoGlobalShortcuts({
    activeSessionId,
    dialogOpen: isAddDialogOpen || isSessionLibraryOpen || isSessionTempoOpen,
    onExitFocusMode: isFocusViewMode ? exitFocusViewMode : undefined,
  });
  useSessionPlaybackReconciliation(activeSessionId);
  useWorkspaceAudioTransitionPolicy();

  useEffect(() => {
    if (!activeWorkspace || !musoAudioEngine.isSupported()) {
      return;
    }

    const gestureEvents = ["pointerdown", "keydown"] as const;
    const listenerOptions = {
      capture: true,
      passive: true,
    } satisfies AddEventListenerOptions;

    function removeListeners() {
      gestureEvents.forEach((eventName) => {
        window.removeEventListener(
          eventName,
          handleFirstUserGesture,
          listenerOptions,
        );
      });
    }

    function handleFirstUserGesture() {
      removeListeners();
      void ensureAudioReady({ feedback: "silent" });
    }

    gestureEvents.forEach((eventName) => {
      window.addEventListener(
        eventName,
        handleFirstUserGesture,
        listenerOptions,
      );
    });

    return removeListeners;
  }, [activeWorkspace]);

  useEffect(() => {
    if (!activeWorkspace || !musoAudioEngine.isSupported()) {
      return;
    }

    // Sample-pack fetches wait for service-worker control, so this warm-up
    // cannot race the worker's Ogg precache on a first visit.
    void musoAudioEngine.warm();
  }, [activeWorkspace]);

  useEffect(() => {
    if (!activeSessionId && sessionViewMode !== "session") {
      onSessionViewModeChange("session");
    }
  }, [activeSessionId, onSessionViewModeChange, sessionViewMode]);

  useEffect(() => {
    if (activeSessionPartCount === 0 && requiresSessionParts(sessionViewMode)) {
      onSessionViewModeChange("session");
    }
  }, [activeSessionPartCount, onSessionViewModeChange, sessionViewMode]);

  useEffect(() => {
    const snapshot = partSequenceCoordinator.getSnapshot();

    if (
      snapshot.playing &&
      (!activeWorkspace ||
        snapshot.owner?.kind !== activeWorkspace.kind ||
        snapshot.owner.id !== activeWorkspace.id)
    ) {
      partSequenceCoordinator.stop();
    }
  }, [activeWorkspace]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        stopAllAudioPlayback();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, []);

  if (activeWorkspace?.kind === "arrangement") {
    return (
      <>
        <ArrangementWorkspace
          key={`${workspaceMountRevision}:${activeWorkspace.id}`}
          arrangementId={activeWorkspace.id}
          onOpenLibrary={openSessionLibrary}
        />
        <Dialog
          isOpen={isSessionLibraryOpen}
          onClose={() => setIsSessionLibraryOpen(false)}
          returnFocusTo={sessionLibraryReturnFocusTo}
          size="standard"
        >
          <WorkspaceLibraryDialog
            key={sessionDialogKey}
            onClose={() => setIsSessionLibraryOpen(false)}
          />
        </Dialog>
        <AudioStatusViewport />
      </>
    );
  }

  return (
    <>
      <div className={styles.sessionChrome}>
        <SessionHeader
          viewMode={sessionViewMode}
          workspaceViewMode={sessionWorkspaceViewMode}
          onOpenAddDialog={openAddDialog}
          onOpenSessionTempo={openSessionTempo}
          onOpenSessionsDialog={openSessionLibrary}
          onViewModeChange={handleSessionViewModeChange}
          onViewModeExit={isFocusViewMode ? exitFocusViewMode : undefined}
          viewModeTransitionPending={viewModeTransitionPending}
        />
      </div>
      {activeSessionId ? (
        // Keep stateful Part and Module hooks scoped to one Session and one
        // complete Dojo graph, even when IDs are reused by copies or backups.
        <SessionView
          key={`${workspaceMountRevision}:${activeSessionId}`}
          sessionId={activeSessionId}
          viewMode={sessionViewMode}
          onOpenAddDialog={isFocusViewMode ? undefined : openAddDialog}
          onOpenSessionTempo={openSessionTempo}
        />
      ) : null}
      <Dialog
        isOpen={isSessionLibraryOpen}
        onClose={() => setIsSessionLibraryOpen(false)}
        returnFocusTo={sessionLibraryReturnFocusTo}
        size="standard"
      >
        <WorkspaceLibraryDialog
          key={sessionDialogKey}
          onClose={() => setIsSessionLibraryOpen(false)}
        />
      </Dialog>
      <Dialog
        isOpen={isSessionTempoOpen}
        onClose={() => setIsSessionTempoOpen(false)}
        size="standard"
      >
        {sessionDialogTempoId ? (
          <SessionTempoDialog
            key={sessionDialogKey}
            sessionId={sessionDialogTempoId}
            onClose={() => setIsSessionTempoOpen(false)}
          />
        ) : null}
      </Dialog>
      <Dialog isOpen={isAddDialogOpen} onClose={closeAddDialog} size="wide">
        <AddToSessionDialog
          key={addDialogKey}
          canReplaceSession={activeSessionPartCount > 0}
          instrumentCreationRangeContext={instrumentCreationRangeContext}
          sessionMeter={activeSessionMeter}
          onAddCustomChordOrScale={({
            rootNote,
            noteCollectionKey,
            moduleRequests,
            replaceSession,
          }) => {
            if (!activeSessionId) {
              return;
            }

            const partSettings = {
              rootNote,
              noteCollectionKey,
              moduleRequests,
            };

            if (replaceSession) {
              replaceParts(activeSessionId, [
                createDefaultMusicPartConfig(partSettings),
              ]);
              return;
            }

            addPart(activeSessionId, partSettings);
          }}
          onAddChordProgression={(settings) => {
            if (!activeSessionId) {
              return;
            }

            const parts = createChordProgressionParts(settings);
            const { sessionMeter } = settings;

            if (!barMetersAreEqual(sessionMeter, activeSessionMeter)) {
              setSessionBackingBand(activeSessionId, {
                ...normalizeSessionBackingBandConfig(
                  useAppStore.getState().sessions[activeSessionId]?.backingBand,
                ),
                meter: sessionMeter,
              });
            }

            if (settings.replaceSession) {
              replaceParts(activeSessionId, parts);
              return;
            }

            addParts(activeSessionId, parts);
          }}
          onClose={closeAddDialog}
        />
      </Dialog>
      <AudioStatusViewport />
    </>
  );
}

function SessionLoadingFallback() {
  return <SessionLoader />;
}

function HydratedDojoSessionPage({
  persistenceLoadError,
}: {
  persistenceLoadError?: string;
}) {
  const activeSessionId = useAppStore((state) => state.activeSessionId);
  const sessionWorkspaceViewMode = useAppStore(
    (state) =>
      (state.activeSessionId
        ? state.sessions[state.activeSessionId]?.workspaceViewMode
        : undefined) ?? "session",
  );
  const activeSessionPartCount = useAppStore(
    (state) =>
      (state.activeSessionId
        ? state.sessions[state.activeSessionId]?.parts.length
        : 0) ?? 0,
  );
  const workspaceMountRevision = useAppStore(
    (state) => state.workspaceMountRevision,
  );
  const persistSessionWorkspaceViewMode = useAppStore(
    (state) => state.setSessionWorkspaceViewMode,
  );
  const [sessionViewState, setSessionViewState] = useState(() => ({
    mode: sessionWorkspaceViewMode as SessionViewMode,
    sessionId: activeSessionId,
    workspaceMountRevision,
  }));
  let sessionViewMode = sessionViewState.mode;

  if (
    sessionViewState.workspaceMountRevision !== workspaceMountRevision ||
    sessionViewState.sessionId !== activeSessionId
  ) {
    sessionViewMode = sessionWorkspaceViewMode;
    setSessionViewState({
      mode: sessionWorkspaceViewMode,
      sessionId: activeSessionId,
      workspaceMountRevision,
    });
  } else if (
    activeSessionPartCount === 0 &&
    isSessionFocusViewMode(sessionViewState.mode)
  ) {
    sessionViewMode = requiresSessionParts(sessionWorkspaceViewMode)
      ? "session"
      : sessionWorkspaceViewMode;
    setSessionViewState({
      mode: sessionWorkspaceViewMode,
      sessionId: activeSessionId,
      workspaceMountRevision,
    });
  } else if (
    !activeSessionId ||
    (activeSessionPartCount === 0 && requiresSessionParts(sessionViewMode))
  ) {
    sessionViewMode = "session";
  }

  const [viewModeTransitionPending, startViewModeTransition] = useTransition();
  useEffect(
    () => () => {
      stopAllAudioPlayback();
    },
    [],
  );
  const handleSessionViewModeChange = useCallback(
    (mode: SessionViewMode) => {
      const resolvedMode =
        isSessionWorkspaceViewMode(mode) && activeSessionId
          ? persistSessionWorkspaceViewMode(activeSessionId, mode)
          : mode;

      // Session views can contain several complex instruments. Let React split
      // that work across tasks so the main-thread audio lookahead can keep
      // scheduling while the view changes. Only Session and Chart are persisted;
      // Live and Clean return to that underlying workspace when closed.
      startViewModeTransition(() =>
        setSessionViewState({
          mode: resolvedMode,
          sessionId: activeSessionId,
          workspaceMountRevision,
        }),
      );
    },
    [activeSessionId, persistSessionWorkspaceViewMode, workspaceMountRevision],
  );
  const isFocusViewMode = isSessionFocusViewMode(sessionViewMode);

  return (
    <>
      <main className={styles.main}>
        <div
          className={`${styles.container} ${styles.hydrated}`}
          data-session-focus-mode={isFocusViewMode ? true : undefined}
          data-session-view-mode={sessionViewMode}
        >
          <HydratedSession
            sessionViewMode={sessionViewMode}
            sessionWorkspaceViewMode={sessionWorkspaceViewMode}
            onSessionViewModeChange={handleSessionViewModeChange}
            viewModeTransitionPending={viewModeTransitionPending}
          />
        </div>
      </main>
      <PersistenceStatusViewport loadError={persistenceLoadError} />
    </>
  );
}

export default function DojoSessionPage() {
  const { hasHydrated, persistenceLoadError } = useHydrateAppStore();

  if (hasHydrated) {
    return (
      <HydratedDojoSessionPage persistenceLoadError={persistenceLoadError} />
    );
  }

  return (
    <main className={styles.main}>
      <div className={styles.container} data-session-view-mode="session">
        <SessionLoadingFallback />
      </div>
    </main>
  );
}
