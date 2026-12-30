import {
  chordProgression,
  normalizeRootNoteString,
  type ChordProgression,
  type ChordProgressionChordReference,
  type ChordProgressionKey,
  type RootNote,
} from "@musodojo/music-theory-data";
import {
  createDefaultPartModuleConfigs,
  createEntityId,
} from "@/utils/session/createSessionEntities";
import { normalizeMusicPartConfig } from "@/utils/session/normalizeMusicPartConfig";
import {
  type ChordProgressionChordListMode,
  type AuthoredChordProgressionConfig,
  type AutomaticRhythmStyle,
  type MusicPartConfig,
  type PartModuleCreationRequest,
  type PartModuleType,
} from "@/types/session";
import { type SavedChordProgression } from "@/types/custom-chord-progression";
import { type RhythmMeter } from "@/data/rhythmPresets";
import { DEFAULT_BAR_METER, barMetersAreEqual } from "@/utils/rhythm/barMeter";
import { progressionPrefersSwing } from "@/utils/music-theory/chordProgressionRhythm";
import { DEFAULT_PART_ROOT_NOTE } from "@/utils/session/sessionDefaults";

const BAR_DURATION_IN_BARS = 1;
const DURATION_EPSILON = 0.000_001;

type ChordProgressionCreationSelection =
  | {
      progression?: never;
      progressionKey: ChordProgressionKey;
      progressionName?: never;
    }
  | {
      progression: ChordProgression;
      progressionKey?: never;
      progressionName: string;
    };

type CreateChordProgressionPartsOptions<
  T extends PartModuleType = PartModuleType,
> = ChordProgressionCreationSelection & {
  rootNote: string;
  /** Each bar's time signature. Used in full song order only. */
  barMeters?: SavedChordProgression["barMeters"];
  /** Bars in the Session's time signature follow it. */
  sessionMeter?: RhythmMeter;
  chordListMode?: ChordProgressionChordListMode;
  moduleRequests: PartModuleCreationRequest<T>[];
};

function createProgressionPartId(progressionIdentity: string, index: number) {
  return createEntityId(`part-${progressionIdentity}-${index + 1}`);
}

interface ProgressionPartReference {
  authoredProgression?: AuthoredChordProgressionConfig;
  barMeter?: MusicPartConfig["barMeter"];
  durationInBars?: number;
  reference: ChordProgressionChordReference;
}

function createFullProgressionPartReferences(
  rootNote: RootNote,
  progression: ChordProgression | ChordProgressionKey,
  progressionSource: AuthoredChordProgressionConfig["source"],
  progressionInstanceId: string,
  barMeters: SavedChordProgression["barMeters"],
  sessionMeter: RhythmMeter,
): ProgressionPartReference[] {
  const resolved = chordProgression.resolve(rootNote, progression);

  return resolved.bars.flatMap((bar, barIndex) => {
    const barMeter = barMeters[barIndex];
    const differs = barMeter && !barMetersAreEqual(barMeter, sessionMeter);

    return bar.segments.map((segment) => {
      const event = resolved.events[segment.eventIndex];

      if (!event) {
        throw new Error(
          `Missing resolved chord progression event ${segment.eventIndex}`,
        );
      }

      const durationInBars = segment.durationInBars;
      return {
        authoredProgression: {
          kind: "chord-progression" as const,
          noteCollectionKey: event.reference.chordCollectionKey,
          progressionInstanceId,
          source: progressionSource,
          romanSymbol: event.romanSymbol,
          rootNote: event.reference.rootNote,
          tonalCenter: rootNote,
        },
        ...(differs ? { barMeter } : {}),
        reference: event.reference,
        ...(Math.abs(durationInBars - BAR_DURATION_IN_BARS) > DURATION_EPSILON
          ? { durationInBars }
          : {}),
      };
    });
  });
}

function createUniqueProgressionPartReferences(
  rootNote: RootNote,
  progression: ChordProgression | ChordProgressionKey,
): ProgressionPartReference[] {
  return chordProgression
    .getUniqueChordReferences(rootNote, progression)
    .map((reference) => ({ reference }));
}

function createPartFromReference<T extends PartModuleType>({
  moduleRequests,
  partId,
  partReference,
  automaticRhythm,
}: {
  moduleRequests: PartModuleCreationRequest<T>[];
  partId: string;
  partReference: ProgressionPartReference;
  automaticRhythm: AutomaticRhythmStyle;
}): MusicPartConfig {
  const part = normalizeMusicPartConfig({
    id: partId,
    rootNote: partReference.reference.practicalRootNote,
    noteCollectionKey: partReference.reference.chordCollectionKey,
    authoredProgression: partReference.authoredProgression,
    barMeter: partReference.barMeter,
    durationInBars: partReference.durationInBars,
    automaticRhythm: {
      style: automaticRhythm,
    },
    modules: createDefaultPartModuleConfigs(moduleRequests),
  });

  if (!part) {
    throw new Error("Unable to create chord progression part");
  }

  return part;
}

export function createChordProgressionParts<
  T extends PartModuleType = PartModuleType,
>({
  rootNote,
  progression,
  progressionKey,
  progressionName,
  barMeters = [],
  sessionMeter = DEFAULT_BAR_METER,
  chordListMode = "each-chord-once",
  moduleRequests,
}: CreateChordProgressionPartsOptions<T>): MusicPartConfig[] {
  const normalizedRootNote =
    normalizeRootNoteString(rootNote) ?? DEFAULT_PART_ROOT_NOTE;
  const progressionInput = progression ?? progressionKey;
  const progressionIdentity = progressionKey ?? progressionName;
  const progressionSource: AuthoredChordProgressionConfig["source"] =
    progressionKey
      ? { kind: "built-in", progressionKey }
      : { kind: "custom", name: progressionName };
  const automaticRhythm = progressionPrefersSwing(progressionInput)
    ? "swing"
    : "standard";
  const references: readonly ProgressionPartReference[] =
    chordListMode === "full-song-order"
      ? createFullProgressionPartReferences(
          normalizedRootNote,
          progressionInput,
          progressionSource,
          createEntityId(`progression-${progressionIdentity}`),
          barMeters,
          sessionMeter,
        )
      : createUniqueProgressionPartReferences(
          normalizedRootNote,
          progressionInput,
        );

  return references.map((partReference, index) =>
    createPartFromReference({
      moduleRequests,
      partId: createProgressionPartId(progressionIdentity, index),
      partReference,
      automaticRhythm,
    }),
  );
}
