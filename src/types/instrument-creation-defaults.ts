import {
  type StringInstrumentKey,
  type StringInstrumentTuningKey,
} from "@musodojo/music-theory-data";
import { type CustomFretboardInlayPresetName } from "@/data/fretboard/inlayPresets";
import { type FretboardThemeName } from "@/data/fretboard/themes";
import { type KeyboardRangeName } from "@/data/keyboard/ranges";
import { type KeyboardThemeName } from "@/data/keyboard/themes";
import { type WoodSurfaceId } from "@/data/woodSurfaces";
import {
  type RhythmLength,
  type RhythmSelection,
} from "@/utils/rhythm/rhythmConfig";
import { type AudioPresetId } from "@/audio/types";

export type FretboardCreationAppearanceSource = "auto" | "custom";
export type ModuleCreationKind =
  "fretboard" | "keyboard" | "drone" | "exercise-looper" | "rhythm";
export type ModuleCreationContext = "session" | "part";
export type ModuleCreationKindDefaults = Partial<
  Record<ModuleCreationContext, ModuleCreationKind[]>
>;

export interface FretboardCreationDefault {
  instrument: StringInstrumentKey;
  tuningKey?: StringInstrumentTuningKey;
  tuning?: readonly number[];
  tuningName?: string;
  handedness: "right" | "left";
  appearanceSource: FretboardCreationAppearanceSource;
  theme: FretboardThemeName;
  inlayPreset: CustomFretboardInlayPresetName;
}

export interface KeyboardCreationDefault {
  theme: KeyboardThemeName;
}

export interface DroneModuleCreationDefault {
  octaveOffset?: number;
  wood?: WoodSurfaceId;
}

export interface ExerciseLooperModuleCreationDefault {
  audioPresetId?: AudioPresetId;
  octaveOffset?: number;
  /** Plays the whole exercise, for the module being added. Never remembered. */
  setsPartLength?: true;
  wood?: WoodSurfaceId;
}

export interface RhythmModuleCreationDefault {
  /** Beats of its own, for the module being added. Never remembered. */
  beatEighths?: RhythmLength["beatEighths"];
  beats?: number;
  rhythm?: RhythmSelection;
  wood?: WoodSurfaceId;
}

export interface FretboardCreationRangeDefault {
  source: "custom";
  fretRange: [number, number];
}

export type KeyboardCreationRangeDefault =
  | {
      source: "named";
      range: KeyboardRangeName;
    }
  | {
      source: "custom";
      midiRange: [number, number];
    };

export interface FretboardModuleCreationDefault extends FretboardCreationDefault {
  range?: FretboardCreationRangeDefault;
}

export interface KeyboardModuleCreationDefault extends KeyboardCreationDefault {
  range?: KeyboardCreationRangeDefault;
}

export interface ModuleCreationDefaults {
  moduleKindDefaults?: ModuleCreationKindDefaults;
  drone?: DroneModuleCreationDefault;
  exerciseLooper?: ExerciseLooperModuleCreationDefault;
  fretboard?: FretboardModuleCreationDefault;
  keyboard?: KeyboardModuleCreationDefault;
  rhythm?: RhythmModuleCreationDefault;
}

export interface RememberModuleCreationRequest {
  context: ModuleCreationContext;
  moduleKinds: ModuleCreationKind[];
  drone?: DroneModuleCreationDefault;
  exerciseLooper?: ExerciseLooperModuleCreationDefault;
  fretboard?: FretboardModuleCreationDefault;
  keyboard?: KeyboardModuleCreationDefault;
  rhythm?: RhythmModuleCreationDefault;
}
