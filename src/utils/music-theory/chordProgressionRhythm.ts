import {
  chordProgressionDefinitions,
  type ChordProgression,
  type ChordProgressionKey,
} from "@musodojo/music-theory-data";

/** Jazz and blues progressions start out with swung drums. */
export function progressionPrefersSwing(
  progressionOrKey: ChordProgression | ChordProgressionKey,
) {
  if (typeof progressionOrKey !== "string") {
    return false;
  }

  const category = chordProgressionDefinitions[progressionOrKey]?.category;

  return category === "jazz" || category === "blues";
}
