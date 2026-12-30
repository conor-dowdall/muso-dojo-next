import { createDefaultMusicPartConfig } from "@/utils/session/createSessionEntities";
import { getCollectionTonePresentationMetadata } from "@/utils/note-collection/collectionTonePresentation";
import {
  type MusicPartConfig,
  type PartModuleConfig,
  type SessionConfig,
} from "@/types/session";
import { cloneMusicPartConfig } from "./cloneConfig";
import { resolveSettingValue } from "./settingValue";
import {
  appendPart,
  appendSessionParts,
  findPartById,
  insertPartAfter,
  removePartById,
  replaceSessionParts,
  updatePartById,
  updateSessionById,
} from "./sessionGraph";
import {
  clearActiveNotesAffectedByPartTheory,
  normalizeSessionForWrite,
} from "./writeNormalization";
import { type AppStoreGet, type AppStoreSet, type PartActions } from "./types";
import { setPartBandSource as applyPartBandSource } from "@/utils/music-part/partBand";
import { createPartBarTimeline } from "@/utils/music-part/partBarTimeline";
import { resolvePartBackingBand } from "@/utils/music-part/resolvePartBackingBand";
import { barMetersAreEqual, createRhythmLength } from "@/utils/rhythm/barMeter";
import { withRhythmLength } from "@/utils/rhythm/rhythmConfig";

function resolveTargetSessionId(
  get: AppStoreGet,
  sessionId: string | undefined,
) {
  const state = get();
  const targetSessionId = sessionId ?? state.activeSessionId;

  return targetSessionId && state.sessions[targetSessionId]
    ? targetSessionId
    : undefined;
}

/** Gives the whole bar that holds a Part one time signature. */
function withBarMeter(
  session: SessionConfig,
  partId: string,
  barMeter: MusicPartConfig["barMeter"],
): SessionConfig {
  const { entries } = createPartBarTimeline(session.parts);
  const barNumber = entries.find((entry) => entry.partId === partId)?.barNumber;
  const partIds = new Set(
    entries
      .filter((entry) => entry.barNumber === barNumber)
      .map((entry) => entry.partId),
  );

  return {
    ...session,
    parts: session.parts.map((candidate) => {
      if (!partIds.has(candidate.id)) return candidate;

      const { barMeter: _replaced, ...withoutBarMeter } = candidate;
      return barMeter ? { ...withoutBarMeter, barMeter } : withoutBarMeter;
    }),
  };
}

function resetCollectionDependentNoteRange(
  partModule: PartModuleConfig,
): PartModuleConfig {
  switch (partModule.type) {
    case "drone": {
      const nextModule = { ...partModule };
      delete nextModule.noteCount;
      return nextModule;
    }
    case "exercise-looper": {
      const nextModule = { ...partModule };
      delete nextModule.end;
      delete nextModule.start;
      return nextModule;
    }
    case "instrument":
    case "rhythm":
      return partModule;
  }
}

function noteCollectionsShareRangeShape(
  currentKey: Parameters<typeof getCollectionTonePresentationMetadata>[0],
  nextKey: Parameters<typeof getCollectionTonePresentationMetadata>[0],
) {
  const current = getCollectionTonePresentationMetadata(currentKey);
  const next = getCollectionTonePresentationMetadata(nextKey);

  return (
    current.tones.length === next.tones.length &&
    current.isFiniteVoicing === next.isFiniteVoicing
  );
}

export function createPartActions(
  set: AppStoreSet,
  get: AppStoreGet,
): PartActions {
  return {
    addPart: (sessionId, settings) => {
      const targetSessionId = resolveTargetSessionId(get, sessionId);
      if (!targetSessionId) {
        return undefined;
      }

      const part = createDefaultMusicPartConfig(settings);

      set((currentState) =>
        updateSessionById(currentState, targetSessionId, (currentSession) =>
          appendPart(currentSession, part),
        ),
      );

      return part.id;
    },
    addParts: (sessionId, parts) => {
      if (parts.length === 0) {
        return [];
      }

      const targetSessionId = resolveTargetSessionId(get, sessionId);
      if (!targetSessionId) {
        return [];
      }

      let addedPartIds: string[] = [];

      set((currentState) =>
        updateSessionById(currentState, targetSessionId, (currentSession) => {
          const previousPartCount = currentSession.parts.length;
          const nextSession = normalizeSessionForWrite(
            appendSessionParts(currentSession, parts),
          );
          addedPartIds = nextSession.parts
            .slice(previousPartCount)
            .map((part) => part.id);

          return nextSession;
        }),
      );

      return addedPartIds;
    },
    replaceParts: (sessionId, parts) => {
      const targetSessionId = resolveTargetSessionId(get, sessionId);
      if (!targetSessionId) {
        return [];
      }

      let replacementPartIds: string[] = [];

      set((currentState) =>
        updateSessionById(currentState, targetSessionId, (currentSession) => {
          const nextSession = normalizeSessionForWrite(
            replaceSessionParts(currentSession, parts),
          );
          replacementPartIds = nextSession.parts.map((part) => part.id);

          return nextSession;
        }),
      );

      return replacementPartIds;
    },
    updatePartSettings: (sessionId, partId, patch) => {
      const shouldClearActiveNotes =
        patch.rootNote !== undefined || patch.noteCollectionKey !== undefined;

      set((state) =>
        updateSessionById(state, sessionId, (session) =>
          updatePartById(session, partId, (part) => {
            const shouldResetCollectionDependentNoteRanges =
              patch.noteCollectionKey !== undefined &&
              patch.noteCollectionKey !== part.noteCollectionKey &&
              !noteCollectionsShareRangeShape(
                part.noteCollectionKey,
                patch.noteCollectionKey,
              );
            const patchedPart = {
              ...part,
              ...patch,
              ...(shouldResetCollectionDependentNoteRanges
                ? {
                    modules: part.modules.map(
                      resetCollectionDependentNoteRange,
                    ),
                  }
                : {}),
            };

            return shouldClearActiveNotes
              ? clearActiveNotesAffectedByPartTheory(patchedPart)
              : patchedPart;
          }),
        ),
      );
    },
    clonePart: (sessionId, partId) => {
      const session = get().sessions[sessionId];
      const part = findPartById(session, partId);

      if (!session || !part) {
        return undefined;
      }

      const clonedPart = cloneMusicPartConfig(
        part,
        session.parts.map((candidatePart) => candidatePart.id),
        session.parts.flatMap((candidatePart) =>
          candidatePart.modules.map((module) => module.id),
        ),
      );

      set((state) =>
        updateSessionById(state, sessionId, (currentSession) =>
          insertPartAfter(currentSession, partId, clonedPart),
        ),
      );

      return clonedPart.id;
    },
    removePart: (sessionId, partId) => {
      set((state) =>
        updateSessionById(state, sessionId, (session) =>
          removePartById(session, partId),
        ),
      );
    },
    setPartRootNote: (sessionId, partId, rootNote) => {
      const part = findPartById(get().sessions[sessionId], partId);

      if (!part) {
        return;
      }

      const nextRootNote = resolveSettingValue(rootNote, part.rootNote);

      if (nextRootNote === part.rootNote) {
        return;
      }

      get().updatePartSettings(sessionId, partId, {
        rootNote: nextRootNote,
      });
    },
    setPartNoteCollectionKey: (sessionId, partId, noteCollectionKey) => {
      const part = findPartById(get().sessions[sessionId], partId);

      if (!part) {
        return;
      }

      const nextNoteCollectionKey = resolveSettingValue(
        noteCollectionKey,
        part.noteCollectionKey,
      );

      if (nextNoteCollectionKey === part.noteCollectionKey) {
        return;
      }

      get().updatePartSettings(sessionId, partId, {
        noteCollectionKey: nextNoteCollectionKey,
      });
    },
    setPartBarMeter: (sessionId, partId, barMeter) => {
      const part = findPartById(get().sessions[sessionId], partId);
      if (!part || barMetersAreEqual(part.barMeter, barMeter)) return;

      set((state) =>
        updateSessionById(state, sessionId, (session) =>
          withBarMeter(session, partId, barMeter),
        ),
      );
    },
    setPartLengthLeader: (sessionId, partId, leader) => {
      const session = get().sessions[sessionId];
      const part = findPartById(session, partId);
      if (!session || !part) return;

      const {
        backingNotes,
        barMeter: currentBarMeter,
        barRhythm,
        fillsBar,
        lengthLeader,
        rhythm,
        session: band,
      } = resolvePartBackingBand(part, session.backingBand);
      const looperId = backingNotes.module?.id;
      const rhythmId = rhythm.module?.id;
      const canLead = {
        looper: fillsBar && looperId !== undefined,
        part: true,
        rhythm: fillsBar && rhythmId !== undefined,
        session: true,
      };
      if (leader === lengthLeader || !canLead[leader]) return;

      if (leader === "looper") {
        // The exercise plays over the bars that were already there, so their
        // time signature stays and comes back when the Looper stops leading.
        get().updateExerciseLooperSettings(sessionId, partId, looperId!, {
          setsPartLength: true,
        });
        return;
      }

      const barMeter =
        leader === "session"
          ? undefined
          : leader === "part"
            ? (part.barMeter ?? band.meter)
            : part.barMeter;

      set((state) =>
        updateSessionById(state, sessionId, (current) =>
          updatePartById(
            withBarMeter(current, partId, barMeter),
            partId,
            (currentPart) => ({
              ...currentPart,
              modules: currentPart.modules.map((partModule) => {
                if (
                  partModule.type === "exercise-looper" &&
                  partModule.id === looperId
                ) {
                  const { setsPartLength: _led, ...following } = partModule;
                  return following;
                }
                if (
                  partModule.type !== "rhythm" ||
                  partModule.id !== rhythmId
                ) {
                  return partModule;
                }

                return withRhythmLength(
                  partModule,
                  leader === "rhythm"
                    ? createRhythmLength(
                        barRhythm.beats,
                        barRhythm.beatEighths ?? 2,
                        currentBarMeter,
                      )
                    : undefined,
                );
              }),
            }),
          ),
        ),
      );
    },
    setPartBackingNotesPattern: (sessionId, partId, pattern) => {
      const part = findPartById(get().sessions[sessionId], partId);
      if (!part || part.backingNotesPattern === pattern) return;

      set((state) =>
        updateSessionById(state, sessionId, (session) =>
          updatePartById(session, partId, (current) => {
            const { backingNotesPattern: _replaced, ...following } = current;
            return pattern
              ? { ...following, backingNotesPattern: pattern }
              : following;
          }),
        ),
      );
    },
    setPartBandSource: (sessionId, partId, role, source) => {
      const part = findPartById(get().sessions[sessionId], partId);

      if (!part) {
        return;
      }

      const nextPart = applyPartBandSource(part, role, source);
      get().updatePartSettings(sessionId, partId, {
        band: nextPart.band,
      });
    },
  };
}
