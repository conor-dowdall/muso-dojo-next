import {
  type ChordProgressionAnalysisRomanSymbol,
  type ChordProgressionKey,
  type BeatSubdivisionKey,
  type NoteName,
  type NoteCollectionKey,
  type RootNote,
} from "@musodojo/music-theory-data";
import { type AudioPresetId } from "@/audio/types";
import { type FretboardThemeName } from "@/data/fretboard/themes";
import { type FretboardInlayPresetName } from "@/data/fretboard/inlayPresets";
import { type KeyboardRangeName } from "@/data/keyboard/ranges";
import { type KeyboardThemeName } from "@/data/keyboard/themes";
import {
  type ActiveNotes,
  type ActiveNotesSourceKey,
} from "@/types/instrument-active-note";
import { type InstrumentLayoutConfig } from "@/types/instrument-layout";
import { type InstrumentNoteEmphasis } from "@/types/instrument-note-emphasis";
import { type ModuleCreationDefaults } from "@/types/instrument-creation-defaults";
import { type NoteColorConfig } from "@/types/note-colors";
import { type FretboardConfig } from "@/types/fretboard";
import { type KeyboardConfig } from "@/types/keyboard";
import { type DisplayFormatId } from "@/data/displayFormats";
import { type AppThemeName } from "@/data/appThemes";
import { type SavedFretboardTuning } from "@/types/custom-fretboard-tuning";
import {
  type ChordProgressionSelection,
  type SavedChordProgression,
} from "@/types/custom-chord-progression";
import { type WoodSurfaceId } from "@/data/woodSurfaces";
import {
  type CollectionRangeBoundary,
  type ExercisePattern,
} from "@/utils/exercise-looper/exerciseSequence";
import { type RhythmMeter } from "@/data/rhythmPresets";
import {
  type RhythmLength,
  type RhythmSelection,
} from "@/utils/rhythm/rhythmConfig";
import { type SessionWorkspaceViewMode } from "@/types/session-view";
import { type BackingNotesPattern } from "@/utils/music-part/backingNotesPattern";
import {
  type ActiveWorkspaceRef,
  type ArrangementConfig,
} from "@/types/arrangement";

export type ChordProgressionChordListMode =
  "each-chord-once" | "full-song-order";

export type SessionMaterialCreationKind = "part" | "chord-progression";

export type AutomaticRhythmStyle = "standard" | "swing";

export interface AutomaticRhythmConfig {
  style: AutomaticRhythmStyle;
}

/** Authored harmonic identity retained while a generated progression Part is edited. */
export interface AuthoredChordProgressionConfig {
  kind: "chord-progression";
  noteCollectionKey: NoteCollectionKey;
  progressionInstanceId: string;
  source:
    | { kind: "built-in"; progressionKey: ChordProgressionKey }
    | { kind: "custom"; name: string };
  romanSymbol: ChordProgressionAnalysisRomanSymbol;
  /** The theoretically spelled root, which may contain a double accidental. */
  rootNote: NoteName;
  tonalCenter: RootNote;
}

export type PartBandSourceConfig =
  { mode: "session" } | { mode: "off" } | { mode: "module"; moduleId: string };

export interface PartBandConfig {
  backingNotes: PartBandSourceConfig;
  rhythm: PartBandSourceConfig;
}

export type SessionBackingBandRhythmMode = "automatic" | "custom" | "off";

/** How the drums feel. They never change how long a bar is. */
export interface BandRhythmConfig {
  mode: SessionBackingBandRhythmMode;
  selection: RhythmSelection;
}

export interface SessionBackingBandConfig {
  countInBars: number;
  looper: {
    audioPresetId: AudioPresetId;
    enabled: boolean;
    octaveOffset: number;
    pattern: BackingNotesPattern;
  };
  /** How long a bar is, unless a bar has its own time signature. */
  meter: RhythmMeter;
  rhythm: BandRhythmConfig;
}

export type PartBandRole = keyof PartBandConfig;

export interface SessionMaterialCreationDefaults {
  chordListMode?: ChordProgressionChordListMode;
  materialKind?: SessionMaterialCreationKind;
  noteCollectionKey?: NoteCollectionKey;
  progression?: ChordProgressionSelection;
  rootNote?: RootNote;
}

export type RememberSessionMaterialCreationRequest =
  SessionMaterialCreationDefaults;

export interface InstrumentInstanceBaseConfig {
  audioPresetId?: AudioPresetId;
  displayFormatId?: DisplayFormatId;
  noteEmphasis?: InstrumentNoteEmphasis;
  activeNotes?: ActiveNotes;
  activeNotesLocked?: boolean;
  activeNotesLockSourceKey?: ActiveNotesSourceKey;
  layout?: InstrumentLayoutConfig;
  showHeader?: boolean;
}

export interface FretboardInstrumentInstanceConfig extends InstrumentInstanceBaseConfig {
  inlayPreset?: FretboardInlayPresetName;
  type: "fretboard";
  theme?: FretboardThemeName;
  config?: FretboardConfig;
}

export interface KeyboardInstrumentInstanceConfig extends InstrumentInstanceBaseConfig {
  type: "keyboard";
  range?: KeyboardRangeName;
  theme?: KeyboardThemeName;
  config?: KeyboardConfig;
}

export interface InstrumentInstanceConfigByType {
  fretboard: FretboardInstrumentInstanceConfig;
  keyboard: KeyboardInstrumentInstanceConfig;
}

export type InstrumentType = keyof InstrumentInstanceConfigByType;
export type InstrumentInstanceConfig =
  InstrumentInstanceConfigByType[InstrumentType];

export type InstrumentCreationConfig<
  T extends InstrumentType = InstrumentType,
> = T extends InstrumentType
  ? Partial<Omit<InstrumentInstanceConfigByType[T], "type">>
  : never;

export interface PartModuleBaseConfig<TType extends string = string> {
  id: string;
  type: TType;
}

export interface InstrumentPartModuleConfig extends PartModuleBaseConfig<"instrument"> {
  type: "instrument";
  instrument: InstrumentInstanceConfig;
}

export interface DronePartModuleConfig extends PartModuleBaseConfig<"drone"> {
  audioPresetId?: AudioPresetId;
  noteCount?: number;
  octaveOffset?: number;
  type: "drone";
  wood?: WoodSurfaceId;
}

export type ExerciseSubdivision = BeatSubdivisionKey;

export type ExerciseCountInBeats = 0 | 2 | 3 | 4;

export interface ExerciseLooperPartModuleConfig extends PartModuleBaseConfig<"exercise-looper"> {
  audioPresetId?: AudioPresetId;
  countInBeats?: ExerciseCountInBeats;
  end?: CollectionRangeBoundary;
  metronomeEnabled?: boolean;
  octaveOffset?: number;
  pattern?: ExercisePattern;
  /**
   * Makes its Part last for the whole exercise, while the module is the Part's
   * Backing Notes Source. Without it, the exercise is cut to fit the Part.
   */
  setsPartLength?: true;
  start?: CollectionRangeBoundary;
  subdivision?: ExerciseSubdivision;
  type: "exercise-looper";
  wood?: WoodSurfaceId;
}

export interface RhythmPartModuleConfig extends PartModuleBaseConfig<"rhythm"> {
  /** What each of those beats is, when it is not simply the bar's own beat. */
  beatEighths?: RhythmLength["beatEighths"];
  /**
   * The module's own number of beats. While it is its Part's Rhythm Source, they
   * set how long the Part lasts. Without them, it follows the Part's bar.
   */
  beats?: number;
  rhythm: RhythmSelection;
  type: "rhythm";
  wood?: WoodSurfaceId;
}

export interface PartModuleConfigByType {
  drone: DronePartModuleConfig;
  "exercise-looper": ExerciseLooperPartModuleConfig;
  instrument: InstrumentPartModuleConfig;
  rhythm: RhythmPartModuleConfig;
}

export type PartModuleType = keyof PartModuleConfigByType;
export type PartModuleConfig = PartModuleConfigByType[PartModuleType];

export interface InstrumentPartModuleCreationConfig<
  T extends InstrumentType = InstrumentType,
> {
  instrumentType: T;
  instrumentSettings?: InstrumentCreationConfig<T>;
}

export interface PartModuleCreationConfigByType {
  drone: {
    octaveOffset?: number;
    wood?: WoodSurfaceId;
  };
  "exercise-looper": {
    audioPresetId?: AudioPresetId;
    octaveOffset?: number;
    setsPartLength?: true;
    wood?: WoodSurfaceId;
  };
  instrument: InstrumentPartModuleCreationConfig;
  rhythm: {
    beatEighths?: RhythmLength["beatEighths"];
    beats?: number;
    rhythm?: RhythmSelection;
    wood?: WoodSurfaceId;
  };
}

export type PartModuleCreationConfig<
  T extends PartModuleType = PartModuleType,
> = T extends PartModuleType ? PartModuleCreationConfigByType[T] : never;

/**
 * Keep the module type and its creation settings in the same object at
 * boundary APIs. This prevents an instrument request being paired with Drone
 * or Looper settings as PartModuleType grows.
 */
export type PartModuleCreationRequest<
  T extends PartModuleType = PartModuleType,
> = T extends PartModuleType
  ? {
      type: T;
      settings?: PartModuleCreationConfig<T>;
    }
  : never;

export interface MusicPartCreationRequest {
  rootNote?: string;
  noteCollectionKey?: NoteCollectionKey;
  durationInBars?: number;
  band?: PartBandConfig;
  automaticRhythm?: AutomaticRhythmConfig;
  moduleRequests?: PartModuleCreationRequest[];
}

export type AddPartModuleHandler = <T extends PartModuleType>(
  request: PartModuleCreationRequest<T>,
) => string | undefined | void;

export type AddPartModulesHandler = (
  requests: PartModuleCreationRequest[],
) => string[] | undefined | void;

export interface MusicPartConfig {
  id: string;
  rootNote: string;
  noteCollectionKey: NoteCollectionKey;
  /** Optional source analysis for a Part generated in full progression order. */
  authoredProgression?: AuthoredChordProgressionConfig;
  /** Explicit source selection for each Practice Band role. */
  band?: PartBandConfig;
  /**
   * When the band's Backing Notes play in this Part. Without one, it is the same
   * as the Session.
   */
  backingNotesPattern?: BackingNotesPattern;
  /** Fallback feel used when no Rhythm module owns the band. */
  automaticRhythm?: AutomaticRhythmConfig;
  /**
   * The bar's own time signature, shared by every Part in it. Without one, it
   * is the same as the Session.
   */
  barMeter?: RhythmMeter;
  /** The share of a bar this Part fills. Without one, it fills a whole bar. */
  durationInBars?: number;
  showHeader?: boolean;
  /**
   * Part modules consume the shared part context. Practice modules such as
   * Drone should follow rootNote unless they explicitly introduce an override.
   */
  modules: PartModuleConfig[];
}

export interface SessionConfig {
  backingBand?: SessionBackingBandConfig;
  id: string;
  name: string;
  lastModified: string;
  parts: MusicPartConfig[];
  tempoBpm?: number;
  workspaceViewMode: SessionWorkspaceViewMode;
}

/**
 * Dojo-level settings apply across sessions. Keep musical workspace data in
 * SessionConfig, content structure in MusicPartConfig/PartModuleConfig, and
 * instrument behavior in InstrumentInstanceConfig.
 */
export interface DojoSettings {
  appTheme?: AppThemeName;
  customChordProgressions?: SavedChordProgression[];
  customFretboardTunings?: SavedFretboardTuning[];
  noteColorConfig?: NoteColorConfig;
  moduleCreationDefaults?: ModuleCreationDefaults;
  sessionMaterialCreationDefaults?: SessionMaterialCreationDefaults;
}

export interface AppStoreSnapshot {
  activeWorkspace: ActiveWorkspaceRef;
  arrangements: Record<string, ArrangementConfig>;
  /**
   * Compatibility mirror for Session-oriented selectors. New workspace code
   * should use activeWorkspace.
   */
  activeSessionId: string | null;
  dojoSettings: DojoSettings;
  sessions: Record<string, SessionConfig>;
}
