import {
  DEFAULT_EXERCISE_METRONOME_ENABLED,
  DEFAULT_EXERCISE_OCTAVE_OFFSET,
  DEFAULT_EXERCISE_PATTERN,
  DEFAULT_EXERCISE_START,
  DEFAULT_EXERCISE_SUBDIVISION,
  exercisePatternsAreEqual,
} from "@/utils/exercise-looper/exerciseConfig";
import {
  createExerciseSequence,
  type ExercisePattern,
} from "@/utils/exercise-looper/exerciseSequence";
import {
  resolvePartBackingBand,
  type ResolvedPartBackingBand,
} from "@/utils/music-part/resolvePartBackingBand";
import { createSessionBarPlan } from "@/utils/music-part/sessionBarPlan";
import {
  getRhythmSelectionPattern,
  getRhythmSelectionRecipe,
} from "@/utils/rhythm/rhythmConfig";
import {
  type ExerciseLooperPartModuleConfig,
  type MusicPartConfig,
  type SessionConfig,
  type SessionBackingBandConfig,
} from "@/types/session";
import { getSessionBackingBandConfig } from "@/utils/session/sessionBackingBand";
import {
  createExercisePlaybackRequest,
  getExercisePlaybackCycleDurationBeats,
} from "./exercisePlaybackRequest";
import { type ExercisePlaybackRequest } from "./exercisePlaybackCoordinator";
import { type RhythmPlaybackRequest } from "./rhythmPlaybackCoordinator";
import { type BeatTransportCountIn } from "./beatTransportCoordinator";
import { type EndingPlaybackRequest } from "./endingPlaybackCoordinator";

const PART_SEQUENCE_DEFAULT_EXERCISE_ID_PREFIX = "part-sequence-looper";
const PART_SEQUENCE_DEFAULT_RHYTHM_ID_PREFIX = "part-sequence-drums";

export type PlaybackSequenceOwner =
  { kind: "session"; id: string } | { kind: "arrangement"; id: string };

export type PlaybackCompletionPolicy = "loop" | "stop-at-end";

export interface ArrangementStepContext {
  entryId: string;
  entryIndex: number;
  sectionId: string;
  playIndex: number;
  playCount: number;
  sourcePartId: string;
}

export interface PartSequenceStepPlan {
  arrangement?: ArrangementStepContext;
  continueRhythm: boolean;
  durationBeats: number;
  endingRequest?: EndingPlaybackRequest;
  exerciseRequests: readonly ExercisePlaybackRequest[];
  index: number;
  partId: string;
  sourcePartId?: string;
  stepId?: string;
  resetSignature: string;
  rhythmRequests: readonly RhythmPlaybackRequest[];
  releaseSeconds?: number;
  tempoBpm: number;
  updateSignature: string;
}

export interface PartSequencePlaybackPlan {
  completionPolicy?: PlaybackCompletionPolicy;
  countIn: BeatTransportCountIn;
  contentSignature: string;
  mode:
    | "session"
    | "session-from-part"
    | "part-loop"
    | "arrangement"
    | "arrangement-from-entry"
    | "arrangement-entry-loop";
  /** Prefix of `parts` that repeats when completionPolicy is `loop`. */
  loopPartCount?: number;
  owner?: PlaybackSequenceOwner;
  partResetSignatures: readonly string[];
  parts: readonly PartSequenceStepPlan[];
  steps?: readonly PartSequenceStepPlan[];
  sessionId: string;
  signature: string;
  sourceSignature: string;
  tempoBpm: number;
  tempoSignature: string;
  updateSignature: string;
}

export function getPartSequenceLoopPartCount(
  plan: Pick<PartSequencePlaybackPlan, "loopPartCount" | "parts">,
) {
  return Math.min(
    plan.parts.length,
    Math.max(0, Math.round(plan.loopPartCount ?? plan.parts.length)),
  );
}

export function getPartSequencePlaybackPartCount(
  plan: Pick<
    PartSequencePlaybackPlan,
    "completionPolicy" | "loopPartCount" | "parts"
  >,
) {
  return plan.completionPolicy === "stop-at-end"
    ? plan.parts.length
    : getPartSequenceLoopPartCount(plan);
}

export function getPartSequencePartIndex(
  plan: Pick<
    PartSequencePlaybackPlan,
    "completionPolicy" | "loopPartCount" | "parts"
  >,
  occurrence: number,
) {
  return plan.completionPolicy === "stop-at-end"
    ? occurrence
    : occurrence % getPartSequenceLoopPartCount(plan);
}

export interface PartSequencePlaybackPlanOptions {
  mode?: "session" | "session-from-part" | "part-loop";
  partId?: string;
}

export interface PartSequenceStartOptions {
  startIndex: number;
  countIn: BeatTransportCountIn;
}

function getEffectiveExercisePattern({
  end,
  noteCollectionKey,
  octaveOffset = DEFAULT_EXERCISE_OCTAVE_OFFSET,
  pattern = DEFAULT_EXERCISE_PATTERN,
  rootNote,
  start = DEFAULT_EXERCISE_START,
}: {
  end: ExerciseLooperPartModuleConfig["end"];
  noteCollectionKey: MusicPartConfig["noteCollectionKey"];
  octaveOffset: ExerciseLooperPartModuleConfig["octaveOffset"];
  pattern: ExercisePattern;
  rootNote: MusicPartConfig["rootNote"];
  start: ExerciseLooperPartModuleConfig["start"];
}) {
  const requestedSequence = createExerciseSequence({
    end,
    noteCollectionKey,
    octaveOffset,
    pattern,
    rootNote,
    start,
  });
  const effectivePattern =
    requestedSequence.supportsScaleDegreeExercises || pattern.mode === "single"
      ? pattern
      : { ...pattern, mode: "single" as const };

  return exercisePatternsAreEqual(effectivePattern, pattern)
    ? requestedSequence
    : createExerciseSequence({
        end,
        noteCollectionKey,
        octaveOffset,
        pattern: effectivePattern,
        rootNote,
        start,
      });
}

function createExerciseRequest({
  automaticLooper,
  metronomeEnabled,
  module,
  part,
  tempoBpm,
}: {
  automaticLooper?: SessionBackingBandConfig["looper"];
  metronomeEnabled: boolean;
  module: ExerciseLooperPartModuleConfig | undefined;
  part: MusicPartConfig;
  tempoBpm: number;
}) {
  const sequence = getEffectiveExercisePattern({
    end: module?.end,
    noteCollectionKey: part.noteCollectionKey,
    octaveOffset: module?.octaveOffset ?? automaticLooper?.octaveOffset,
    pattern: module?.pattern ?? DEFAULT_EXERCISE_PATTERN,
    rootNote: part.rootNote,
    start: module?.start,
  });
  const request = createExercisePlaybackRequest({
    audioPresetId: module?.audioPresetId ?? automaticLooper?.audioPresetId,
    countInBeats: 0,
    id: module?.id ?? `${PART_SEQUENCE_DEFAULT_EXERCISE_ID_PREFIX}:${part.id}`,
    metronomeEnabled,
    steps: sequence.steps,
    // Automatic notes follow the beat, so eighth-note bars get eighths.
    subdivision:
      module?.subdivision ??
      (!module && part.barMeter?.beatUnit === 8
        ? "2-per-beat"
        : DEFAULT_EXERCISE_SUBDIVISION),
    tempoBpm,
  });

  return getExercisePlaybackCycleDurationBeats(request.events) > 0
    ? request
    : undefined;
}

function createExerciseRequestsForPart(
  part: MusicPartConfig,
  tempoBpm: number,
  resolvedBand: ResolvedPartBackingBand,
) {
  if (!resolvedBand.backingNotes.enabled) {
    return [];
  }

  const selectedModule = resolvedBand.backingNotes.module;
  if (!selectedModule) {
    const request = createExerciseRequest({
      automaticLooper: resolvedBand.session.looper,
      metronomeEnabled: DEFAULT_EXERCISE_METRONOME_ENABLED,
      module: undefined,
      part,
      tempoBpm,
    });
    return request ? [request] : [];
  }

  const request = createExerciseRequest({
    metronomeEnabled:
      selectedModule.metronomeEnabled ?? DEFAULT_EXERCISE_METRONOME_ENABLED,
    module: selectedModule,
    part,
    tempoBpm,
  });

  return request ? [request] : [];
}

function createRhythmRequest({
  part,
  resolvedBand,
  tempoBpm,
}: {
  part: MusicPartConfig;
  resolvedBand: ResolvedPartBackingBand;
  tempoBpm: number;
}): RhythmPlaybackRequest {
  const selectedRhythmModule = resolvedBand.rhythm.module;

  return {
    id:
      selectedRhythmModule?.id ??
      `${PART_SEQUENCE_DEFAULT_RHYTHM_ID_PREFIX}:${part.id}`,
    pattern: getRhythmSelectionPattern(resolvedBand.rhythm.selection),
    tempoBpm,
  };
}

function createContinuousBarRhythmRequest({
  firstPartId,
  selection,
  spansMultipleParts,
  tempoBpm,
}: {
  firstPartId: string;
  selection: SessionBackingBandConfig["rhythm"]["selection"];
  spansMultipleParts: boolean;
  tempoBpm: number;
}): RhythmPlaybackRequest {
  return {
    id: `${PART_SEQUENCE_DEFAULT_RHYTHM_ID_PREFIX}:${spansMultipleParts ? "bar:" : ""}${firstPartId}`,
    pattern: getRhythmSelectionPattern(selection),
    tempoBpm,
  };
}

function createRhythmRequestsForPart(
  part: MusicPartConfig,
  tempoBpm: number,
  resolvedBand: ResolvedPartBackingBand,
) {
  if (!resolvedBand.rhythm.enabled) {
    return [];
  }

  return [
    createRhythmRequest({
      part,
      resolvedBand,
      tempoBpm,
    }),
  ];
}

function getPartCountIn(
  part: MusicPartConfig | undefined,
  backingBand: SessionBackingBandConfig,
) {
  if (!part || backingBand.countInBeats === 0) {
    return { durationBeats: 0, pulses: 0 };
  }

  return {
    durationBeats: backingBand.countInBeats,
    pulses: backingBand.countInBeats,
  };
}

function createExerciseResetSignature(request: ExercisePlaybackRequest) {
  return {
    events: request.events,
    id: request.id,
    presetId: request.presetId,
  };
}

function createRhythmResetSignature(request: RhythmPlaybackRequest) {
  return {
    cycleTicks: request.pattern.cycleTicks,
    meter: request.pattern.meter,
    swing: request.pattern.swing,
  };
}

function createEndingSignature(request: EndingPlaybackRequest | undefined) {
  return request === undefined
    ? undefined
    : { ...request, tempoBpm: undefined };
}

export function createPartSequenceStepResetSignature({
  continueRhythm,
  durationBeats,
  endingRequest,
  exerciseRequests,
  rhythmRequests,
}: Pick<
  PartSequenceStepPlan,
  | "continueRhythm"
  | "durationBeats"
  | "endingRequest"
  | "exerciseRequests"
  | "rhythmRequests"
>) {
  return JSON.stringify({
    continueRhythm,
    durationBeats,
    ending: createEndingSignature(endingRequest),
    exercises: exerciseRequests.map(createExerciseResetSignature),
    rhythms: rhythmRequests.map(createRhythmResetSignature),
  });
}

export function createPartSequenceStepUpdateSignature({
  continueRhythm,
  durationBeats,
  endingRequest,
  exerciseRequests,
  rhythmRequests,
}: Pick<
  PartSequenceStepPlan,
  | "continueRhythm"
  | "durationBeats"
  | "endingRequest"
  | "exerciseRequests"
  | "rhythmRequests"
>) {
  return JSON.stringify({
    continueRhythm,
    durationBeats,
    ending: createEndingSignature(endingRequest),
    exercises: exerciseRequests.map((request) => ({
      ...request,
      tempoBpm: undefined,
    })),
    rhythms: rhythmRequests.map((request) => ({
      ...request,
      tempoBpm: undefined,
    })),
  });
}

function createContentSignature(parts: readonly PartSequenceStepPlan[]) {
  return JSON.stringify(
    parts.map((part) => ({
      partId: part.partId,
      resetSignature: part.resetSignature,
    })),
  );
}

function createUpdateSignature(parts: readonly PartSequenceStepPlan[]) {
  return JSON.stringify(
    parts.map((part) => ({
      partId: part.partId,
      updateSignature: part.updateSignature,
    })),
  );
}

function createSourceSignature(
  session: SessionConfig,
  mode: PartSequencePlaybackPlan["mode"],
  parts: readonly PartSequenceStepPlan[],
) {
  return JSON.stringify({
    mode,
    sessionId: session.id,
    parts: parts.map((part) => ({ partId: part.partId })),
  });
}

function normalizeStepTempo(tempoBpm: number) {
  return Math.min(300, Math.max(30, Math.round(tempoBpm)));
}

export function createPartSequenceTempoSignature(
  parts: readonly PartSequenceStepPlan[],
) {
  return JSON.stringify(
    parts.map((part) => ({
      stepId: part.stepId ?? part.partId,
      tempoBpm: normalizeStepTempo(part.tempoBpm),
    })),
  );
}

export function createPartSequencePlaybackPlan(
  session: SessionConfig,
  options: PartSequencePlaybackPlanOptions = {},
): PartSequencePlaybackPlan {
  const tempoBpm = session.tempoBpm ?? 80;
  const backingBand = getSessionBackingBandConfig(session.backingBand);
  const mode = options.mode ?? "session";
  const selectedParts =
    mode === "part-loop"
      ? session.parts.filter((part) => part.id === options.partId)
      : session.parts;
  const continuousBarRhythms = new Map<
    string,
    { continueRhythm: boolean; request: RhythmPlaybackRequest }
  >();
  const authoredResolvedBands = new Map<string, ResolvedPartBackingBand>();

  if (mode === "session" || mode === "session-from-part") {
    const barPlan = createSessionBarPlan(session.parts, backingBand);
    if (barPlan.layout === "authored") {
      let activeRun:
        | {
            request: RhythmPlaybackRequest;
            scope: "bar" | "session";
            signature: string;
          }
        | undefined;

      barPlan.entries.forEach((entry) => {
        entry.segments.forEach((segment) => {
          authoredResolvedBands.set(segment.part.id, segment.resolvedBand);
        });
        const firstPartId = entry.segments[0]?.part.id;
        if (
          !entry.continuousRhythmSelection ||
          !entry.continuousRhythmScope ||
          !firstPartId
        ) {
          activeRun = undefined;
          return;
        }

        const signature = JSON.stringify(
          getRhythmSelectionRecipe(entry.continuousRhythmSelection),
        );
        const previousRun = activeRun;
        const continuesPreviousBar =
          entry.continuousRhythmScope === "session" &&
          previousRun?.scope === "session" &&
          previousRun.signature === signature;
        const request =
          continuesPreviousBar && previousRun
            ? previousRun.request
            : createContinuousBarRhythmRequest({
                firstPartId,
                selection: entry.continuousRhythmSelection,
                spansMultipleParts: entry.segments.length > 1,
                tempoBpm,
              });

        entry.segments.forEach((segment, index) => {
          continuousBarRhythms.set(segment.part.id, {
            continueRhythm: continuesPreviousBar || index > 0,
            request,
          });
        });
        activeRun = {
          request,
          scope: entry.continuousRhythmScope,
          signature,
        };
      });

      const firstPartId = session.parts[0]?.id;
      const firstRhythm = firstPartId
        ? continuousBarRhythms.get(firstPartId)
        : undefined;
      const isOneContinuousCycle =
        firstRhythm !== undefined &&
        session.parts.every(
          (part) =>
            continuousBarRhythms.get(part.id)?.request === firstRhythm.request,
        );

      if (firstPartId && firstRhythm && isOneContinuousCycle) {
        continuousBarRhythms.set(firstPartId, {
          ...firstRhythm,
          continueRhythm: true,
        });
      }
    }
  }

  const parts = selectedParts.map((part): PartSequenceStepPlan => {
    const index = session.parts.findIndex(
      (candidate) => candidate.id === part.id,
    );
    const resolvedBand =
      authoredResolvedBands.get(part.id) ??
      resolvePartBackingBand(part, backingBand);
    const durationBeats = resolvedBand.durationBeats;
    const exerciseRequests = createExerciseRequestsForPart(
      part,
      tempoBpm,
      resolvedBand,
    );
    const continuousBarRhythm = continuousBarRhythms.get(part.id);
    const rhythmRequests = continuousBarRhythm
      ? [continuousBarRhythm.request]
      : createRhythmRequestsForPart(part, tempoBpm, resolvedBand);
    const continueRhythm = continuousBarRhythm?.continueRhythm ?? false;
    const signatureInput = {
      continueRhythm,
      durationBeats,
      exerciseRequests,
      rhythmRequests,
      tempoBpm,
    };

    return {
      ...signatureInput,
      index,
      partId: part.id,
      sourcePartId: part.id,
      stepId: part.id,
      resetSignature: createPartSequenceStepResetSignature(signatureInput),
      updateSignature: createPartSequenceStepUpdateSignature(signatureInput),
    };
  });
  const contentSignature = createContentSignature(parts);
  const sourceSignature = createSourceSignature(session, mode, parts);
  const updateSignature = createUpdateSignature(parts);
  const tempoSignature = createPartSequenceTempoSignature(parts);

  return {
    completionPolicy: "loop",
    countIn: getPartCountIn(selectedParts[0], backingBand),
    contentSignature,
    mode,
    owner: { kind: "session", id: session.id },
    partResetSignatures: parts.map((part) => part.resetSignature),
    parts,
    steps: parts,
    sessionId: session.id,
    signature: `${tempoSignature}:${contentSignature}`,
    sourceSignature,
    tempoBpm,
    tempoSignature,
    updateSignature: `${tempoSignature}:${updateSignature}`,
  };
}

export function createSessionPlaybackRequestFromPart(
  session: SessionConfig,
  partId: string,
):
  | { plan: PartSequencePlaybackPlan; start: PartSequenceStartOptions }
  | undefined {
  const startIndex = session.parts.findIndex(({ id }) => id === partId);
  if (startIndex < 0) return undefined;

  const plan = createPartSequencePlaybackPlan(session, {
    mode: "session-from-part",
  });
  const countIn = getPartCountIn(
    session.parts[startIndex],
    getSessionBackingBandConfig(session.backingBand),
  );
  return {
    plan: { ...plan, countIn },
    start: { countIn, startIndex },
  };
}
