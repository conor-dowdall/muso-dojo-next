"use client";

import { useCallback, useLayoutEffect, useMemo, useRef } from "react";
import { useSyncExternalStore } from "react";
import {
  beatTransportCoordinator,
  ensureAudioReady,
  getRhythmPlaybackOwner,
  isRhythmPlaybackActive,
  rhythmPlaybackCoordinator,
} from "@/audio";
import { createRhythmPattern, type FittedRhythm } from "@/data/rhythmPresets";

function rhythmResetFieldsAreEqual(left: FittedRhythm, right: FittedRhythm) {
  return (
    left.beats === right.beats &&
    left.beatLength === right.beatLength &&
    left.grouping === right.grouping &&
    left.groove === right.groove
  );
}

export function useRhythmPlayback({
  id,
  rhythm,
  tempoBpm,
}: {
  id: string;
  rhythm: FittedRhythm;
  tempoBpm: number;
}) {
  const snapshot = useSyncExternalStore(
    rhythmPlaybackCoordinator.subscribe,
    rhythmPlaybackCoordinator.getSnapshot,
    rhythmPlaybackCoordinator.getSnapshot,
  );
  const pattern = useMemo(() => createRhythmPattern(rhythm), [rhythm]);
  const request = useMemo(
    () => ({
      id,
      pattern,
      tempoBpm,
    }),
    [id, pattern, tempoBpm],
  );
  const submittedRequest = useRef(request);
  const submittedRhythm = useRef(rhythm);
  const isActive = isRhythmPlaybackActive(snapshot, id);
  const isPlaying = snapshot.playbacks[id] !== undefined;
  const playbackOwner = getRhythmPlaybackOwner(snapshot, id);
  const isBandOwned = playbackOwner === "part-sequence";
  const start = useCallback(() => {
    void ensureAudioReady();
    submittedRequest.current = request;
    submittedRhythm.current = rhythm;
    void beatTransportCoordinator.startRhythm(request);
  }, [rhythm, request]);
  const stop = useCallback(() => {
    beatTransportCoordinator.stopRhythm(id);
  }, [id]);

  useLayoutEffect(() => {
    const submitted = submittedRequest.current;
    const restartFieldsChanged =
      submitted.id !== request.id ||
      submitted.tempoBpm !== request.tempoBpm ||
      !rhythmResetFieldsAreEqual(submittedRhythm.current, rhythm);
    const patternChanged = submitted.pattern !== request.pattern;

    if (!isActive) {
      submittedRequest.current = request;
      submittedRhythm.current = rhythm;
      return;
    }

    if (!isPlaying) {
      if (restartFieldsChanged || patternChanged) {
        submittedRequest.current = request;
        submittedRhythm.current = rhythm;

        if (!isBandOwned) {
          void beatTransportCoordinator.startRhythm(request);
        }
      }
      return;
    }

    if (restartFieldsChanged) {
      submittedRequest.current = request;
      submittedRhythm.current = rhythm;
      if (!isBandOwned) {
        void beatTransportCoordinator.startRhythm(request);
      }
      return;
    }

    if (patternChanged && !isBandOwned) {
      rhythmPlaybackCoordinator.setPattern(id, request.pattern);
    }

    submittedRequest.current = request;
    submittedRhythm.current = rhythm;
  }, [id, isActive, isBandOwned, isPlaying, rhythm, request]);

  return {
    isActive,
    isPlaying,
    start,
    stop,
  };
}
