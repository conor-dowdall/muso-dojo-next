import { getRhythmBeatGroups, type FittedRhythm } from "@/data/rhythmPresets";

/** When the band's Backing Notes play. The chord decides which notes they are. */
export const backingNotesPatterns = [
  {
    id: "every-beat",
    label: "Every Beat",
    description: "Up and Down the Chord",
  },
  {
    id: "strong-beats",
    label: "Strong Beats",
    description: "Such as 1 and 3 in 4/4",
  },
  {
    id: "once-per-chord",
    label: "Once per Chord",
    description: "The Root, Held",
  },
] as const;

export type BackingNotesPattern = (typeof backingNotesPatterns)[number]["id"];

export const DEFAULT_BACKING_NOTES_PATTERN: BackingNotesPattern = "every-beat";

export function normalizeBackingNotesPattern(
  value: unknown,
): BackingNotesPattern | undefined {
  return backingNotesPatterns.find(({ id }) => id === value)?.id;
}

export function getBackingNotesPatternLabel(pattern: BackingNotesPattern) {
  return backingNotesPatterns.find(({ id }) => id === pattern)!.label;
}

/** Shares of a bar such as thirds are rounded when they are stored. */
const BEAT_TOLERANCE = 0.001;

/**
 * Where a chord's notes start, in beats of the tempo from the chord itself.
 * Every chord is heard as it arrives, wherever in the bar that is.
 */
export function getBackingNoteOffsets(
  pattern: Exclude<BackingNotesPattern, "every-beat">,
  {
    barRhythm,
    durationBeats,
    startInBar,
  }: {
    barRhythm: FittedRhythm;
    durationBeats: number;
    /** The share of the bar that has gone before the chord starts. */
    startInBar: number;
  },
): number[] {
  if (pattern === "once-per-chord") return [0];

  const { beatLength, beats, grouping } = barRhythm;
  const chordStart = startInBar * beats * beatLength;
  const strongBeats: number[] = [];
  getRhythmBeatGroups(beats, grouping).reduce((beat, group) => {
    strongBeats.push(beat * beatLength - chordStart);
    return beat + group;
  }, 0);

  return [
    0,
    ...strongBeats.filter(
      (offset) =>
        offset > BEAT_TOLERANCE && offset < durationBeats - BEAT_TOLERANCE,
    ),
  ];
}
