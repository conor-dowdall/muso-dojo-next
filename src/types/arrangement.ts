import { type RhythmMeter } from "@/data/rhythmPresets";
import {
  type BandRhythmConfig,
  type MusicPartConfig,
  type SessionBackingBandConfig,
} from "@/types/session";
import { type AudioPresetId } from "@/audio/types";
import { type BackingNotesPattern } from "@/utils/music-part/backingNotesPattern";
import { type RootNote } from "@musodojo/music-theory-data";

export type ArrangementPlaybackMode = "once" | "loop";

export const MIN_ARRANGEMENT_ENTRY_PLAY_COUNT = 1;
export const MAX_ARRANGEMENT_ENTRY_PLAY_COUNT = 16;

export interface ArrangementSectionSource {
  sessionId: string;
  sessionName: string;
  sessionLastModified: string;
  sessionTempoBpm: number;
  capturedAt: string;
}

export interface ArrangementSectionConfig {
  id: string;
  /**
   * What the Section is called. One copied from a Session only has a name once
   * it is renamed, and is called what its Session is until then.
   */
  name?: string;
  /** The Session it was copied from. Without one, it was made in the song. */
  source?: ArrangementSectionSource;
  backingBand: SessionBackingBandConfig;
  /** The key its Parts are written in, to move them into another. */
  key: RootNote;
  parts: MusicPartConfig[];
}

/** An override is there only when chosen. Without one, the song decides. */
export interface ArrangementEntryConfig {
  id: string;
  sectionId: string;
  playCount: number;
  backingNotesPatternOverride?: BackingNotesPattern;
  keyOverride?: RootNote;
  meterOverride?: RhythmMeter;
  rhythmOverride?: BandRhythmConfig;
  tempoOverrideBpm?: number;
}

export const MIN_ARRANGEMENT_ENDING_SECONDS = 2;
export const MAX_ARRANGEMENT_ENDING_SECONDS = 20;

/** Only what was chosen for the Ending. Anything left out follows the song. */
export interface ArrangementEndingConfig {
  audioPresetId?: AudioPresetId;
  /** From the final hit to silence. In seconds, so tempo never shortens it. */
  lengthSeconds?: number;
  octaveOffset?: number;
  rootNote?: RootNote;
}

export interface ArrangementConfig {
  id: string;
  name: string;
  lastModified: string;
  backingNotesPattern: BackingNotesPattern;
  key: RootNote;
  meter: RhythmMeter;
  rhythm: BandRhythmConfig;
  tempoBpm: number;
  playbackMode: ArrangementPlaybackMode;
  ending?: ArrangementEndingConfig;
  sections: ArrangementSectionConfig[];
  entries: ArrangementEntryConfig[];
}

export type ActiveWorkspaceRef =
  { kind: "session"; id: string } | { kind: "arrangement"; id: string } | null;
