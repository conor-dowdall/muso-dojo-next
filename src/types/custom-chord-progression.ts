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
  /** One entry per bar; null follows the drums. Absent when every bar does. */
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
