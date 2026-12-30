import {
  resolvePracticalRootNote,
  type RootNote,
} from "@musodojo/music-theory-data";
import {
  type ArrangementConfig,
  type ArrangementEntryConfig,
  type ArrangementSectionConfig,
} from "@/types/arrangement";
import { type MusicPartConfig } from "@/types/session";
import { transposeNote } from "@/utils/music-theory/transposeNote";
import { normalizeOptionalRootNote } from "@/utils/session/normalizationPrimitives";
import { DEFAULT_BACKING_NOTES_PATTERN } from "@/utils/music-part/backingNotesPattern";
import { DEFAULT_BAR_METER } from "@/utils/rhythm/barMeter";
import { DEFAULT_BAND_RHYTHM } from "@/utils/session/sessionBackingBand";
import { DEFAULT_PART_ROOT_NOTE } from "@/utils/session/sessionDefaults";

export type SongPlayback = Pick<
  ArrangementConfig,
  "backingNotesPattern" | "key" | "meter" | "rhythm"
>;

/** Until the first Section brings its own. */
export const DEFAULT_SONG_PLAYBACK: SongPlayback = {
  backingNotesPattern: DEFAULT_BACKING_NOTES_PATTERN,
  key: DEFAULT_PART_ROOT_NOTE,
  meter: DEFAULT_BAR_METER,
  rhythm: DEFAULT_BAND_RHYTHM,
};

/** The key a chord progression was written in. Loose chords have none. */
export function getProgressionKey(
  parts: readonly MusicPartConfig[],
): RootNote | undefined {
  return parts.find(({ authoredProgression }) => authoredProgression)
    ?.authoredProgression?.tonalCenter;
}

/** The key a song takes from its first Section. */
export function getOpeningKey(parts: readonly MusicPartConfig[]): RootNote {
  return (
    getProgressionKey(parts) ??
    normalizeOptionalRootNote(parts[0]?.rootNote) ??
    DEFAULT_PART_ROOT_NOTE
  );
}

function transposePart(
  part: MusicPartConfig,
  fromKey: RootNote,
  toKey: RootNote,
): MusicPartConfig {
  const partRootNote = normalizeOptionalRootNote(part.rootNote);
  const { authoredProgression } = part;

  return {
    ...part,
    ...(partRootNote
      ? {
          rootNote: resolvePracticalRootNote(
            transposeNote(partRootNote, fromKey, toKey),
          ),
        }
      : {}),
    ...(authoredProgression
      ? {
          authoredProgression: {
            ...authoredProgression,
            rootNote: transposeNote(
              authoredProgression.rootNote,
              fromKey,
              toKey,
            ),
            tonalCenter: transposeRootNote(
              authoredProgression.tonalCenter,
              fromKey,
              toKey,
            ),
          },
        }
      : {}),
  };
}

export function transposeRootNote(
  note: RootNote,
  fromKey: RootNote,
  toKey: RootNote,
): RootNote {
  return resolvePracticalRootNote(transposeNote(note, fromKey, toKey));
}

/** Major keys with a simpler name than the one a move arrives at. */
const SIMPLER_MAJOR_KEYS: Partial<Record<RootNote, RootNote>> = {
  "A♯": "B♭",
  "B♯": "C",
  "C♭": "B",
  "C♯": "D♭",
  "D♯": "E♭",
  "E♯": "F",
  "F♭": "E",
  "G♯": "A♭",
};

/** Moves a key itself: a tone above B is written D♭ major, but C♯ minor. */
export function transposeKey(
  key: RootNote,
  fromKey: RootNote,
  toKey: RootNote,
  parts: readonly MusicPartConfig[],
): RootNote {
  const moved = transposeRootNote(key, fromKey, toKey);
  const isMinor = parts.some(({ authoredProgression }) =>
    /^i(?![iv])/.test(authoredProgression?.romanSymbol ?? ""),
  );
  return isMinor ? moved : (SIMPLER_MAJOR_KEYS[moved] ?? moved);
}

/** What a Section plays with: its own choices over the song's. */
export function getArrangementEntryPlayback(
  arrangement: SongPlayback & Pick<ArrangementConfig, "tempoBpm">,
  entry: ArrangementEntryConfig,
) {
  return {
    backingNotesPattern:
      entry.backingNotesPatternOverride ?? arrangement.backingNotesPattern,
    key: entry.keyOverride ?? arrangement.key,
    meter: entry.meterOverride ?? arrangement.meter,
    rhythm: entry.rhythmOverride ?? arrangement.rhythm,
    tempoBpm: entry.tempoOverrideBpm ?? arrangement.tempoBpm,
  };
}

/** A Section as it is charted and played, with its own choices or the song's. */
export function resolveArrangementEntrySection(
  arrangement: ArrangementConfig,
  entry: ArrangementEntryConfig,
): ArrangementSectionConfig | undefined {
  const section = arrangement.sections.find(({ id }) => id === entry.sectionId);
  if (!section) return undefined;

  const { backingNotesPattern, key, meter, rhythm } =
    getArrangementEntryPlayback(arrangement, entry);
  const { backingBand } = section;
  return {
    ...section,
    backingBand: {
      ...backingBand,
      looper: { ...backingBand.looper, pattern: backingNotesPattern },
      meter,
      rhythm,
    },
    key,
    parts:
      key === section.key
        ? section.parts
        : section.parts.map((part) => transposePart(part, section.key, key)),
  };
}
