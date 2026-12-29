import {
  type ChordProgressionDefinition,
  type ChordProgressionKey,
} from "@musodojo/music-theory-data";
import { type RhythmMeter } from "@/data/rhythmPresets";

type CustomChordProgressionDefinition = Pick<
  ChordProgressionDefinition,
  "name" | "progression"
>;

export interface SavedChordProgression extends CustomChordProgressionDefinition {
  /** One entry per bar; null is the same as the Session. Absent when every bar is. */
  barMeters?: readonly (RhythmMeter | null)[];
  editingGridPositionCount?: number;
  id: string;
}

export type SavedChordProgressionInput = CustomChordProgressionDefinition & {
  barMeters?: SavedChordProgression["barMeters"];
  editingGridPositionCount?: number;
};

export type ChordProgressionSelection =
  | { kind: "built-in"; progressionKey: ChordProgressionKey }
  | { kind: "custom"; progressionId: string };
