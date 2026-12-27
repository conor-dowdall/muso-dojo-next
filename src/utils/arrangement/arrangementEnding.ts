import {
  audioPresets,
  getDefaultAudioPresetId,
  isAudioPresetAvailableOn,
  isAudioPresetId,
} from "@/audio/presets";
import {
  MAX_ARRANGEMENT_ENDING_SECONDS,
  MIN_ARRANGEMENT_ENDING_SECONDS,
  type ArrangementConfig,
  type ArrangementEndingConfig,
} from "@/types/arrangement";
import {
  DEFAULT_EXERCISE_OCTAVE_OFFSET,
  EXERCISE_MAX_OCTAVE_OFFSET,
  EXERCISE_MIN_OCTAVE_OFFSET,
} from "@/utils/exercise-looper/exerciseConfig";
import { getMidiForCollectionPosition } from "@/utils/exercise-looper/exerciseSequenceRange";
import { resolvePartBackingBand } from "@/utils/music-part/resolvePartBackingBand";
import {
  isRecord,
  normalizeOptionalRootNote,
} from "@/utils/session/normalizationPrimitives";
import { DEFAULT_PART_ROOT_NOTE } from "@/utils/session/sessionDefaults";
import { DEFAULT_SESSION_BACKING_BAND_AUDIO_PRESET_ID } from "@/utils/session/sessionBackingBand";

type ArrangementEndingVoice = Required<
  Pick<ArrangementEndingConfig, "audioPresetId" | "octaveOffset" | "rootNote">
>;
export type ResolvedArrangementEnding = Required<ArrangementEndingConfig>;

export const DEFAULT_ARRANGEMENT_ENDING_SECONDS = 5;

const DEFAULT_ARRANGEMENT_ENDING_VOICE: ArrangementEndingVoice = {
  audioPresetId: DEFAULT_SESSION_BACKING_BAND_AUDIO_PRESET_ID,
  octaveOffset: DEFAULT_EXERCISE_OCTAVE_OFFSET,
  rootNote: DEFAULT_PART_ROOT_NOTE,
};

/** Keeps the valid choices. An invalid one is dropped, so it follows the song. */
export function normalizeArrangementEndingConfig(
  value: unknown,
): ArrangementEndingConfig | undefined {
  if (!isRecord(value)) return undefined;

  const { audioPresetId, lengthSeconds, octaveOffset } = value;
  const rootNote = normalizeOptionalRootNote(value.rootNote);

  return {
    ...(isAudioPresetId(audioPresetId) &&
    isAudioPresetAvailableOn(audioPresets[audioPresetId], "exercise")
      ? { audioPresetId }
      : {}),
    ...(typeof lengthSeconds === "number" &&
    Number.isInteger(lengthSeconds) &&
    lengthSeconds >= MIN_ARRANGEMENT_ENDING_SECONDS &&
    lengthSeconds <= MAX_ARRANGEMENT_ENDING_SECONDS
      ? { lengthSeconds }
      : {}),
    ...(typeof octaveOffset === "number" &&
    Number.isInteger(octaveOffset) &&
    octaveOffset >= EXERCISE_MIN_OCTAVE_OFFSET &&
    octaveOffset <= EXERCISE_MAX_OCTAVE_OFFSET
      ? { octaveOffset }
      : {}),
    ...(rootNote ? { rootNote } : {}),
  };
}

/**
 * Endings used to be saved as a full copy of the song's opening voice, which
 * then went stale. Values that still match the song are released to follow it;
 * the rest may have been chosen, so they stay.
 */
export function releaseCopiedArrangementEnding(
  ending: ArrangementEndingConfig,
  arrangement: Pick<ArrangementConfig, "entries" | "sections">,
): ArrangementEndingConfig {
  const isFullCopy =
    ending.lengthSeconds === undefined &&
    ending.audioPresetId !== undefined &&
    ending.octaveOffset !== undefined &&
    ending.rootNote !== undefined;
  if (!isFullCopy) return ending;

  const voice = getArrangementOpeningVoice(arrangement);
  return {
    ...(ending.audioPresetId === voice.audioPresetId
      ? {}
      : { audioPresetId: ending.audioPresetId }),
    ...(ending.octaveOffset === voice.octaveOffset
      ? {}
      : { octaveOffset: ending.octaveOffset }),
    ...(ending.rootNote === voice.rootNote
      ? {}
      : { rootNote: ending.rootNote }),
  };
}

/** The Ending as it will sound: its own choices over the song's voice. */
export function resolveArrangementEnding(
  arrangement: Pick<ArrangementConfig, "ending" | "entries" | "sections">,
): ResolvedArrangementEnding | undefined {
  if (!arrangement.ending) return undefined;
  return {
    lengthSeconds: DEFAULT_ARRANGEMENT_ENDING_SECONDS,
    ...getArrangementOpeningVoice(arrangement),
    ...arrangement.ending,
  };
}

/** The first Section's home note, played by its bass. */
export function getArrangementOpeningVoice(
  arrangement: Pick<ArrangementConfig, "entries" | "sections">,
): ArrangementEndingVoice {
  const firstEntry = arrangement.entries[0];
  const firstSection = arrangement.sections.find(
    ({ id }) => id === firstEntry?.sectionId,
  );
  const firstPart = firstSection?.parts[0];

  if (!firstPart || !firstSection) {
    return { ...DEFAULT_ARRANGEMENT_ENDING_VOICE };
  }

  const resolvedBand = resolvePartBackingBand(
    firstPart,
    firstSection.backingBand,
  );
  const selectedModule = resolvedBand.backingNotes.module;
  const rootNote =
    firstPart.authoredProgression?.tonalCenter ??
    normalizeOptionalRootNote(firstPart.rootNote) ??
    DEFAULT_ARRANGEMENT_ENDING_VOICE.rootNote;

  return {
    audioPresetId: selectedModule
      ? (selectedModule.audioPresetId ?? getDefaultAudioPresetId("exercise"))
      : (resolvedBand.session.looper.audioPresetId ??
        DEFAULT_ARRANGEMENT_ENDING_VOICE.audioPresetId),
    octaveOffset: selectedModule
      ? (selectedModule.octaveOffset ?? DEFAULT_EXERCISE_OCTAVE_OFFSET)
      : (resolvedBand.session.looper.octaveOffset ??
        DEFAULT_ARRANGEMENT_ENDING_VOICE.octaveOffset),
    rootNote,
  };
}

export function getArrangementEndingMidi({
  octaveOffset,
  rootNote,
}: Pick<ArrangementEndingVoice, "octaveOffset" | "rootNote">) {
  return (
    getMidiForCollectionPosition({
      collectionKey: "major",
      octaveOffset,
      position: 0,
      rootNote,
    }) ??
    getMidiForCollectionPosition({
      collectionKey: "major",
      octaveOffset: DEFAULT_ARRANGEMENT_ENDING_VOICE.octaveOffset,
      position: 0,
      rootNote: DEFAULT_ARRANGEMENT_ENDING_VOICE.rootNote,
    })!
  );
}
