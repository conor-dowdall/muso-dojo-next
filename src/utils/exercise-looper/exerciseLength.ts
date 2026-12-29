import { getBeatSubdivisionCount } from "@musodojo/music-theory-data";
import { type ExerciseSubdivision } from "@/types/session";
import { type ExerciseSequenceStep } from "./exerciseSequence";

/** One note of an exercise, as a share of the beat. */
export function getExerciseNoteLength(subdivision: ExerciseSubdivision) {
  return 1 / getBeatSubdivisionCount(subdivision);
}

/**
 * How many beats a whole exercise needs. One that ends partway through a beat
 * holds its last note until the next, so the beat never stumbles.
 */
export function getExerciseBeats(
  steps: readonly Pick<ExerciseSequenceStep, "durationUnits">[],
  subdivision: ExerciseSubdivision,
) {
  const notes = steps.reduce(
    (total, { durationUnits }) => total + durationUnits,
    0,
  );

  return Math.ceil(notes / getBeatSubdivisionCount(subdivision));
}
