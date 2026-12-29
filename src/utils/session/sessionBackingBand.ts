import {
  audioPresets,
  isAudioPresetId,
  isAudioPresetAvailableOn,
} from "@/audio/presets";
import {
  DEFAULT_EXERCISE_OCTAVE_OFFSET,
  EXERCISE_MAX_OCTAVE_OFFSET,
  EXERCISE_MIN_OCTAVE_OFFSET,
} from "@/utils/exercise-looper/exerciseConfig";
import {
  DEFAULT_RHYTHM_SELECTION,
  normalizeRhythmSelection,
} from "@/utils/rhythm/rhythmConfig";
import { DEFAULT_BAR_METER, normalizeBarMeter } from "@/utils/rhythm/barMeter";
import { type AudioPresetId } from "@/audio/types";
import { type SessionBackingBandConfig } from "@/types/session";
import { isRecord } from "./normalizationPrimitives";

export const DEFAULT_SESSION_BACKING_BAND_COUNT_IN_BARS = 1;
export const DEFAULT_SESSION_BACKING_BAND_AUDIO_PRESET_ID =
  "acoustic-bass" satisfies AudioPresetId;
export const MAX_SESSION_BACKING_BAND_COUNT_IN_BARS = 4;

export function createDefaultSessionBackingBandConfig(): SessionBackingBandConfig {
  return {
    countInBars: DEFAULT_SESSION_BACKING_BAND_COUNT_IN_BARS,
    looper: {
      audioPresetId: DEFAULT_SESSION_BACKING_BAND_AUDIO_PRESET_ID,
      enabled: true,
      octaveOffset: DEFAULT_EXERCISE_OCTAVE_OFFSET,
    },
    meter: DEFAULT_BAR_METER,
    rhythm: {
      mode: "automatic",
      selection: DEFAULT_RHYTHM_SELECTION,
    },
  };
}

function normalizeCountInBars(value: unknown) {
  return typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= MAX_SESSION_BACKING_BAND_COUNT_IN_BARS
    ? value
    : DEFAULT_SESSION_BACKING_BAND_COUNT_IN_BARS;
}

export function normalizeSessionBackingBandConfig(
  value: unknown,
): SessionBackingBandConfig {
  const defaults = createDefaultSessionBackingBandConfig();
  const input = isRecord(value) ? value : {};
  const looper = isRecord(input.looper) ? input.looper : {};
  const rhythm = isRecord(input.rhythm) ? input.rhythm : {};
  const audioPresetId =
    isAudioPresetId(looper.audioPresetId) &&
    isAudioPresetAvailableOn(audioPresets[looper.audioPresetId], "exercise")
      ? looper.audioPresetId
      : defaults.looper.audioPresetId;
  const octaveOffset =
    typeof looper.octaveOffset === "number" &&
    Number.isInteger(looper.octaveOffset) &&
    looper.octaveOffset >= EXERCISE_MIN_OCTAVE_OFFSET &&
    looper.octaveOffset <= EXERCISE_MAX_OCTAVE_OFFSET
      ? looper.octaveOffset
      : defaults.looper.octaveOffset;
  const mode =
    rhythm.mode === "custom" || rhythm.mode === "off"
      ? rhythm.mode
      : "automatic";

  return {
    countInBars: normalizeCountInBars(input.countInBars),
    looper: {
      audioPresetId,
      enabled:
        typeof looper.enabled === "boolean"
          ? looper.enabled
          : defaults.looper.enabled,
      octaveOffset,
    },
    meter: normalizeBarMeter(input.meter) ?? defaults.meter,
    rhythm: {
      mode,
      selection: normalizeRhythmSelection(rhythm.selection),
    },
  };
}

export function getSessionBackingBandConfig(
  value: SessionBackingBandConfig | undefined,
) {
  return normalizeSessionBackingBandConfig(value);
}
