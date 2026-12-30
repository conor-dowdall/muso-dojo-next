import {
  DEFAULT_EXERCISE_METRONOME_ENABLED,
  DEFAULT_EXERCISE_SUBDIVISION,
} from "@/utils/exercise-looper/exerciseConfig";
import { createPlayableExercise } from "@/utils/exercise-looper/exerciseSequence";
import {
  resolvePartBackingBand,
  type ResolvedPartBackingBand,
} from "@/utils/music-part/resolvePartBackingBand";
import { getBackingNoteOffsets } from "@/utils/music-part/backingNotesPattern";
import { createSessionBarPlan } from "@/utils/music-part/sessionBarPlan";
import {
  createRhythmPattern,
  fittedRhythmsAreEqual,
  type FittedRhythm,
} from "@/data/rhythmPresets";
import { getBarMeterCountIn } from "@/utils/rhythm/barMeter";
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
import {
  type ExercisePlaybackEvent,
  type ExercisePlaybackRequest,
} from "./exercisePlaybackCoordinator";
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

/** Holds each of the chord's notes in turn until the next one is due. */
function createPatternEvents(
  offsets: readonly number[],
  steps: Parameters<typeof createExercisePlaybackRequest>[0]["steps"],
  durationBeats: number,
): ExercisePlaybackEvent[] {
  return offsets.flatMap((offsetBeats, index) => {
    const stepIndex = index % steps.length;
    return (steps[stepIndex]?.notes ?? []).map(({ midi }) => ({
      durationBeats: (offsets[index + 1] ?? durationBeats) - offsetBeats,
      midi,
      offsetBeats,
      stepIndex,
    }));
  });
}

function createExerciseRequest({
  automaticLooper,
  module,
  part,
  resolvedBand,
  startInBar,
  tempoBpm,
}: {
  automaticLooper?: SessionBackingBandConfig["looper"];
  module: ExerciseLooperPartModuleConfig | undefined;
  part: MusicPartConfig;
  resolvedBand: ResolvedPartBackingBand;
  startInBar: number;
  tempoBpm: number;
}) {
  const { barRhythm, beatLength, durationBeats, lengthLeader } = resolvedBand;
  const pattern =
    automaticLooper && (part.backingNotesPattern ?? automaticLooper.pattern);
  const { sequence } = createPlayableExercise({
    end: module?.end,
    noteCollectionKey: part.noteCollectionKey,
    octaveOffset: module?.octaveOffset ?? automaticLooper?.octaveOffset,
    pattern: module?.pattern,
    rootNote: part.rootNote,
    start: module?.start,
  });
  const beatRequest = createExercisePlaybackRequest({
    audioPresetId: module?.audioPresetId ?? automaticLooper?.audioPresetId,
    beatLength,
    countInBeats: 0,
    id: module?.id ?? `${PART_SEQUENCE_DEFAULT_EXERCISE_ID_PREFIX}:${part.id}`,
    ...(lengthLeader === "looper" ? { lengthBeats: durationBeats } : {}),
    metronomeEnabled:
      module?.metronomeEnabled ?? DEFAULT_EXERCISE_METRONOME_ENABLED,
    steps: sequence.steps,
    subdivision: module?.subdivision ?? DEFAULT_EXERCISE_SUBDIVISION,
    tempoBpm,
  });
  const request =
    !pattern || pattern === "every-beat"
      ? beatRequest
      : {
          ...beatRequest,
          events: createPatternEvents(
            getBackingNoteOffsets(pattern, {
              barRhythm,
              durationBeats,
              startInBar,
            }),
            sequence.steps,
            durationBeats,
          ),
        };

  return getExercisePlaybackCycleDurationBeats(request.events) > 0
    ? request
    : undefined;
}

function createExerciseRequestsForPart(
  part: MusicPartConfig,
  tempoBpm: number,
  resolvedBand: ResolvedPartBackingBand,
  startInBar: number,
) {
  if (!resolvedBand.backingNotes.enabled) {
    return [];
  }

  const { module } = resolvedBand.backingNotes;
  const request = createExerciseRequest({
    ...(module ? {} : { automaticLooper: resolvedBand.session.looper }),
    module,
    part,
    resolvedBand,
    startInBar,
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
    pattern: createRhythmPattern(resolvedBand.rhythm.fitted),
    tempoBpm,
  };
}

function createContinuousBarRhythmRequest({
  firstPartId,
  rhythm,
  spansMultipleParts,
  tempoBpm,
}: {
  firstPartId: string;
  rhythm: FittedRhythm;
  spansMultipleParts: boolean;
  tempoBpm: number;
}): RhythmPlaybackRequest {
  return {
    id: `${PART_SEQUENCE_DEFAULT_RHYTHM_ID_PREFIX}:${spansMultipleParts ? "bar:" : ""}${firstPartId}`,
    pattern: createRhythmPattern(rhythm),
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

  const barPlan = createSessionBarPlan(session.parts, backingBand);
  const barStarts = new Map(
    barPlan.layout === "authored"
      ? barPlan.entries.flatMap(({ segments }) =>
          segments.map(
            ({ part, timelineEntry: { barNumber, startInBars } }) =>
              [part.id, startInBars - (barNumber - 1)] as const,
          ),
        )
      : [],
  );

  if (mode === "session" || mode === "session-from-part") {
    if (barPlan.layout === "authored") {
      let activeRun:
        { request: RhythmPlaybackRequest; rhythm: FittedRhythm } | undefined;

      barPlan.entries.forEach(({ barRhythm, segments }) => {
        segments.forEach((segment) => {
          authoredResolvedBands.set(segment.part.id, segment.resolvedBand);
        });
        const firstPartId = segments[0]?.part.id;
        // A drum module with a bar of its own plays as itself, so it can show
        // that it is playing.
        const isModuleBar =
          segments.length === 1 && segments[0]?.resolvedBand.rhythm.module;
        if (!barRhythm || !firstPartId || isModuleBar) {
          activeRun = undefined;
          return;
        }

        const previousRun =
          activeRun && fittedRhythmsAreEqual(activeRun.rhythm, barRhythm)
            ? activeRun
            : undefined;
        const request =
          previousRun?.request ??
          createContinuousBarRhythmRequest({
            firstPartId,
            rhythm: barRhythm,
            spansMultipleParts: segments.length > 1,
            tempoBpm,
          });

        segments.forEach((segment, index) => {
          continuousBarRhythms.set(segment.part.id, {
            continueRhythm: previousRun !== undefined || index > 0,
            request,
          });
        });
        activeRun = { request, rhythm: barRhythm };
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
      barStarts.get(part.id) ?? 0,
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
    countIn: getBarMeterCountIn(backingBand.meter, backingBand.countInBars),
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
  const { countIn } = plan;
  return {
    plan,
    start: { countIn, startIndex },
  };
}
