import { getExerciseNoteLength } from "@/utils/exercise-looper/exerciseLength";
import { type ExerciseSequenceStep } from "@/utils/exercise-looper/exerciseSequence";
import {
  type ExerciseCountInBeats,
  type ExerciseSubdivision,
} from "@/types/session";
import { type AudioPresetId } from "./types";
import { getDefaultAudioPresetId } from "./presets";
import {
  type ExercisePlaybackEvent,
  type ExercisePlaybackRequest,
} from "./exercisePlaybackCoordinator";

export function createExercisePlaybackEvents(
  steps: readonly ExerciseSequenceStep[],
  subdivision: ExerciseSubdivision,
  {
    beatLength = 1,
    lengthBeats,
  }: {
    /** The beat the notes divide, in beats of the tempo. */
    beatLength?: number;
    /** Holds the last note until here, in beats of the tempo. */
    lengthBeats?: number;
  } = {},
) {
  const noteLength = getExerciseNoteLength(subdivision) * beatLength;
  let offsetBeats = 0;
  const events: ExercisePlaybackEvent[] = [];

  steps.forEach((step, stepIndex) => {
    const isHeld = lengthBeats !== undefined && stepIndex === steps.length - 1;
    const durationBeats = isHeld
      ? Math.max(noteLength, lengthBeats - offsetBeats)
      : step.durationUnits * noteLength;

    step.notes.forEach((note) => {
      events.push({
        durationBeats,
        midi: note.midi,
        offsetBeats,
        stepIndex,
      });
    });
    offsetBeats += durationBeats;
  });

  return events;
}

export function getExercisePlaybackCycleDurationBeats(
  events: readonly ExercisePlaybackEvent[],
) {
  return events.reduce(
    (duration, event) =>
      Math.max(duration, event.offsetBeats + event.durationBeats),
    0,
  );
}

export function createExercisePlaybackRequest({
  audioPresetId,
  beatLength = 1,
  countInBeats = 0,
  id,
  lengthBeats,
  metronomeEnabled,
  steps,
  subdivision,
  tempoBpm,
}: {
  audioPresetId?: AudioPresetId;
  /** The beat being divided and clicked, in beats of the tempo. */
  beatLength?: number;
  countInBeats?: ExerciseCountInBeats;
  id: string;
  /** How long the exercise lasts, when its last note is held. */
  lengthBeats?: number;
  metronomeEnabled: boolean;
  steps: readonly ExerciseSequenceStep[];
  subdivision: ExerciseSubdivision;
  tempoBpm: number;
}): ExercisePlaybackRequest {
  return {
    beatLength,
    countInBeats,
    events: createExercisePlaybackEvents(steps, subdivision, {
      beatLength,
      lengthBeats,
    }),
    id,
    metronomeEnabled,
    presetId: audioPresetId ?? getDefaultAudioPresetId("exercise"),
    tempoBpm,
  };
}
