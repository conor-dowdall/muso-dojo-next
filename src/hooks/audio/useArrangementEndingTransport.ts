"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import {
  createArrangementEndingPlaybackRequest,
  ensureAudioReady,
  getArrangementEndingStepId,
  partSequenceCoordinator,
  stopTransportPlayback,
} from "@/audio";
import { useAppStore } from "@/stores/appStore";

/** Plays the Ending by itself, to hear a choice without the whole song. */
export function useArrangementEndingTransport(arrangementId: string) {
  const arrangement = useAppStore((state) => state.arrangements[arrangementId]);
  const snapshot = useSyncExternalStore(
    partSequenceCoordinator.subscribe,
    partSequenceCoordinator.getSnapshot,
    partSequenceCoordinator.getSnapshot,
  );
  const request = useMemo(
    () =>
      arrangement
        ? createArrangementEndingPlaybackRequest(arrangement)
        : undefined,
    [arrangement],
  );
  const isActive =
    snapshot.playing &&
    (snapshot.activeStepId ?? snapshot.pendingStepId) ===
      getArrangementEndingStepId(arrangementId);

  const togglePlayback = useCallback(() => {
    if (isActive) {
      partSequenceCoordinator.stop();
      return;
    }
    if (!request) return;
    stopTransportPlayback();
    void ensureAudioReady();
    void partSequenceCoordinator.start(request.plan, request.start);
  }, [isActive, request]);

  return { canPlay: request !== undefined, isActive, togglePlayback };
}
