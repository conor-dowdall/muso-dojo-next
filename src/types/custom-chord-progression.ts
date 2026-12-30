import {
  type ChordProgressionDefinition,
  type ChordProgressionKey,
} from "@musodojo/music-theory-data";
import { type RhythmMeter } from "@/data/rhythmPresets";

/** The places in a bar where chords can start. */
export type ChordPlacement =
  "bar" | "beat" | "half-beat" | "third-beat" | "quarter-beat";

/**
 * A progression as its musician wrote it. Unlike a built-in one, which fits any
 * time signature, every bar has its own.
 */
export interface SavedChordProgressionInput extends Pick<
  ChordProgressionDefinition,
  "name" | "progression"
> {
  /** One time signature per bar. */
  barMeters: readonly RhythmMeter[];
  /** Where chords can start in each bar. */
  barPlacements: readonly ChordPlacement[];
}

export interface SavedChordProgression extends SavedChordProgressionInput {
  id: string;
}

export type ChordProgressionSelection =
  | { kind: "built-in"; progressionKey: ChordProgressionKey }
  | { kind: "custom"; progressionId: string };
