"use client";

import { rootAndNoteCollection } from "@musodojo/music-theory-data";
import {
  type CSSProperties,
  type ComponentPropsWithoutRef,
  useCallback,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from "react";
import { ListVideo, Square } from "lucide-react";
import {
  createPartSequencePlaybackPlan,
  createSessionPlaybackRequestFromPart,
  ensureAudioReady,
  getPartSequencePlanReconciliation,
  partSequenceCoordinator,
  stopTransportPlayback,
} from "@/audio";
import { useAppStore } from "@/stores/appStore";
import { IconButton } from "@/components/ui/buttons/IconButton";
import { useScopedTransportShortcuts } from "@/hooks/interaction/useScopedTransportShortcuts";
import { type SessionConfig } from "@/types/session";
import { createSessionBarPlan } from "@/utils/music-part/sessionBarPlan";
import styles from "./PracticeBandTransport.module.css";

export interface PracticeBandReadoutModel {
  barAccessibleLabel?: string;
  barNumberLabel?: string;
  barTotalAccessibleLabel?: string;
  barTotalLabel?: string;
  countLabel: string;
  identityAccessibleLabel?: string;
  identityLabel?: string;
  positionAccessibleLabel?: string;
  /** An empty label shows the bare "02 of 05" counter. */
  positionLabel?: "Bar" | "Part" | "§" | "";
}

function createPartReadout({
  activePartId,
  session,
}: {
  activePartId: string | undefined;
  session: SessionConfig;
}): PracticeBandReadoutModel {
  const activeIndex = session.parts.findIndex(
    (part) => part.id === activePartId,
  );
  const part = activeIndex < 0 ? undefined : session.parts[activeIndex];
  const barPlan = createSessionBarPlan(session.parts, session.backingBand);
  const barEntry = barPlan.entries.find((entry) =>
    entry.segments.some((segment) => segment.part.id === activePartId),
  );
  const activeSegment = barEntry?.segments.find(
    (segment) => segment.part.id === activePartId,
  );
  const countLabel = barPlan.totalCountLabel;

  if (!part || !barEntry) {
    return {
      countLabel,
    };
  }

  const identity = rootAndNoteCollection.getIdentity(part);

  return {
    countLabel,
    barAccessibleLabel: `${barEntry.accessibleLabel}${activeSegment?.segmentLabel ?? ""}`,
    barNumberLabel: barEntry.label,
    barTotalAccessibleLabel: barPlan.totalAccessibleLabel,
    barTotalLabel: barPlan.totalNumberLabel,
    identityAccessibleLabel: identity.accessibleLabel,
    identityLabel: identity.label,
    positionLabel: barPlan.positionLabel,
  };
}

export interface PracticeBandTransportState {
  canPlay: boolean;
  isActive: boolean;
  readout: PracticeBandReadoutModel | null;
  shortcuts: ReturnType<typeof useScopedTransportShortcuts>;
  togglePlayback: () => void;
}

export function usePracticeBandTransport(
  sessionId: string | null,
): PracticeBandTransportState {
  const session = useAppStore((state) =>
    sessionId ? state.sessions[sessionId] : undefined,
  );
  const snapshot = useSyncExternalStore(
    partSequenceCoordinator.subscribe,
    partSequenceCoordinator.getSnapshot,
    partSequenceCoordinator.getSnapshot,
  );
  const plan = useMemo(() => {
    if (!session) {
      return undefined;
    }

    if (snapshot.playing && snapshot.sessionId === sessionId) {
      if (snapshot.mode === "part-loop") {
        return createPartSequencePlaybackPlan(session, {
          mode: "part-loop",
          partId: snapshot.activePartId ?? snapshot.pendingPartId,
        });
      }
      if (snapshot.mode === "session-from-part") {
        return createPartSequencePlaybackPlan(session, {
          mode: "session-from-part",
        });
      }
    }
    return createPartSequencePlaybackPlan(session);
  }, [
    session,
    sessionId,
    snapshot.activePartId,
    snapshot.mode,
    snapshot.pendingPartId,
    snapshot.playing,
    snapshot.sessionId,
  ]);
  const isActive =
    sessionId !== null && snapshot.playing && snapshot.sessionId === sessionId;
  const partCount = session?.parts.length ?? 0;
  const canPlay = sessionId !== null && partCount > 0 && plan !== undefined;
  const readout =
    session && isActive
      ? createPartReadout({
          activePartId: snapshot.activePartId,
          session,
        })
      : null;
  const shortcuts = useScopedTransportShortcuts({
    isActive,
    onStop: () => partSequenceCoordinator.stop(),
  });

  useEffect(() => {
    if (!sessionId) {
      return;
    }

    const currentSnapshot = partSequenceCoordinator.getSnapshot();

    if (!currentSnapshot.playing || currentSnapshot.sessionId !== sessionId) {
      return;
    }

    const reconciliation = getPartSequencePlanReconciliation(
      currentSnapshot,
      plan,
    );

    if (reconciliation === "stop") {
      partSequenceCoordinator.stop();
    } else if (reconciliation === "retime" && plan) {
      void partSequenceCoordinator.retimeCurrentPart(plan);
    } else if (reconciliation === "restart" && plan) {
      void partSequenceCoordinator.restartCurrentPart(plan);
    } else if (reconciliation === "update" && plan) {
      partSequenceCoordinator.updatePlan(plan);
    }
  }, [plan, sessionId, snapshot]);

  const togglePlayback = useCallback(() => {
    if (!canPlay || !plan) {
      return;
    }

    if (isActive) {
      partSequenceCoordinator.stop();
      return;
    }

    stopTransportPlayback();
    void ensureAudioReady();
    void partSequenceCoordinator.start(plan);
  }, [canPlay, isActive, plan]);

  return {
    canPlay,
    isActive,
    readout,
    shortcuts,
    togglePlayback,
  };
}

export function usePartBandLoopTransport(
  sessionId: string | undefined,
  partId: string,
) {
  const session = useAppStore((state) =>
    sessionId ? state.sessions[sessionId] : undefined,
  );
  const snapshot = useSyncExternalStore(
    partSequenceCoordinator.subscribe,
    partSequenceCoordinator.getSnapshot,
    partSequenceCoordinator.getSnapshot,
  );
  const plan = useMemo(
    () =>
      session
        ? createPartSequencePlaybackPlan(session, {
            mode: "part-loop",
            partId,
          })
        : undefined,
    [partId, session],
  );
  const isActive =
    Boolean(sessionId) &&
    snapshot.playing &&
    snapshot.sessionId === sessionId &&
    snapshot.mode === "part-loop" &&
    (snapshot.activePartId === partId || snapshot.pendingPartId === partId);
  const canPlay = Boolean(plan?.parts.length);

  const togglePlayback = useCallback(() => {
    if (isActive) {
      partSequenceCoordinator.stop();
      return;
    }

    if (!plan || !canPlay) {
      return;
    }

    stopTransportPlayback();
    void ensureAudioReady();
    void partSequenceCoordinator.start(plan);
  }, [canPlay, isActive, plan]);

  return { canPlay, isActive, togglePlayback };
}

export function usePartBandPlayFromHereTransport(
  sessionId: string | undefined,
  partId: string,
) {
  const session = useAppStore((state) =>
    sessionId ? state.sessions[sessionId] : undefined,
  );
  const snapshot = useSyncExternalStore(
    partSequenceCoordinator.subscribe,
    partSequenceCoordinator.getSnapshot,
    partSequenceCoordinator.getSnapshot,
  );
  const request = useMemo(
    () =>
      session
        ? createSessionPlaybackRequestFromPart(session, partId)
        : undefined,
    [partId, session],
  );
  const isActive =
    Boolean(sessionId) &&
    snapshot.playing &&
    snapshot.sessionId === sessionId &&
    snapshot.mode === "session-from-part";
  const canPlay = Boolean(request?.plan.parts.length);

  const togglePlayback = useCallback(() => {
    if (isActive) {
      partSequenceCoordinator.stop();
      return;
    }
    if (!request || !canPlay) return;
    stopTransportPlayback();
    void ensureAudioReady();
    void partSequenceCoordinator.start(request.plan, request.start);
  }, [canPlay, isActive, request]);

  return { canPlay, isActive, togglePlayback };
}

interface PracticeBandPlayButtonProps extends Omit<
  ComponentPropsWithoutRef<typeof IconButton>,
  "aria-label" | "icon"
> {
  transport: PracticeBandTransportState;
}

export function PracticeBandPlayButton({
  transport,
  ...props
}: PracticeBandPlayButtonProps) {
  return (
    <IconButton
      {...props}
      aria-label={transport.isActive ? "Stop Session" : "Play Session"}
      aria-keyshortcuts={
        transport.isActive ? "Space Escape Shift+Space" : "Shift+Space"
      }
      disabled={!transport.canPlay}
      icon={transport.isActive ? <Square /> : <ListVideo />}
      selected={transport.isActive}
      shouldYield={false}
      size="sm"
      onClick={transport.togglePlayback}
    />
  );
}

interface PracticeBandReadoutProps {
  prominence?: "compact" | "title";
  readout: PracticeBandReadoutModel | null;
  showIdentity?: boolean;
}

type PracticeBandReadoutStyle = CSSProperties & {
  "--practice-band-compact-position-width": string;
  "--practice-band-part-number-width": string;
  "--practice-band-position-width": string;
};

export function PracticeBandReadout({
  prominence = "compact",
  readout,
  showIdentity = true,
}: PracticeBandReadoutProps) {
  if (!readout) {
    return null;
  }

  if (
    readout.barAccessibleLabel === undefined ||
    readout.barNumberLabel === undefined ||
    readout.barTotalLabel === undefined ||
    readout.barTotalAccessibleLabel === undefined ||
    !readout.identityLabel ||
    !readout.identityAccessibleLabel
  ) {
    return (
      <output
        aria-live="polite"
        className={styles.readout}
        data-prominence={prominence}
      >
        {readout.countLabel}
      </output>
    );
  }

  const positionLabel = readout.positionLabel ?? "Bar";
  const positionAccessibleLabel =
    readout.positionAccessibleLabel ?? positionLabel;
  const positionStyle =
    positionLabel === "§"
      ? "symbol"
      : positionLabel === ""
        ? "unlabelled"
        : undefined;
  const accessibleLabel = `${positionAccessibleLabel} ${readout.barAccessibleLabel} of ${readout.barTotalAccessibleLabel}. ${readout.identityAccessibleLabel}.`;
  const partNumberWidth = Math.max(
    readout.barNumberLabel.length,
    readout.barTotalLabel.length,
  );
  const readoutStyle: PracticeBandReadoutStyle = {
    "--practice-band-compact-position-width": `${partNumberWidth * 2 + 2.15}ch`,
    "--practice-band-part-number-width": `${partNumberWidth}ch`,
    "--practice-band-position-width": `${partNumberWidth * 2 + (positionLabel ? 5.7 : 2.15)}ch`,
  };

  return (
    <output
      aria-label={accessibleLabel}
      aria-live="polite"
      className={styles.readout}
      data-identity={showIdentity ? "visible" : "hidden"}
      data-prominence={prominence}
      style={readoutStyle}
    >
      <span
        aria-hidden="true"
        className={styles.partPosition}
        data-position-style={positionStyle}
      >
        {positionLabel ? (
          <span className={styles.partLabel}>{positionLabel}</span>
        ) : null}
        <span className={styles.partCounter}>
          <span className={styles.partNumber}>{readout.barNumberLabel}</span>
          <span className={styles.partOf}>of</span>
          <span className={styles.partTotal}>{readout.barTotalLabel}</span>
        </span>
      </span>
      {showIdentity ? (
        <span aria-hidden="true" className={styles.partIdentity}>
          {readout.identityLabel}
        </span>
      ) : null}
    </output>
  );
}
