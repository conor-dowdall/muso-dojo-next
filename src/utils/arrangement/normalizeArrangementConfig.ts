import {
  MAX_ARRANGEMENT_ENTRY_PLAY_COUNT,
  MIN_ARRANGEMENT_ENTRY_PLAY_COUNT,
  type ArrangementConfig,
  type ArrangementEntryConfig,
  type ArrangementPlaybackMode,
  type ArrangementSectionConfig,
} from "@/types/arrangement";
import { type MusicPartConfig } from "@/types/session";
import { convertDrumLengths } from "@/utils/session/convertDrumLengths";
import { normalizeMusicPartConfig } from "@/utils/session/normalizeMusicPartConfig";
import { ensureUniqueMusicPartModuleIds } from "@/utils/session/ensureUniqueMusicPartModuleIds";
import {
  ensureUniqueIds,
  isRecord,
  normalizeId,
  normalizeOptionalRootNote,
  normalizeString,
} from "@/utils/session/normalizationPrimitives";
import {
  DEFAULT_BAR_METER,
  barMetersAreEqual,
  normalizeBarMeter,
} from "@/utils/rhythm/barMeter";
import {
  bandRhythmsAreEqual,
  normalizeBandRhythm,
  normalizeSessionBackingBandConfig,
} from "@/utils/session/sessionBackingBand";
import {
  DEFAULT_BACKING_NOTES_PATTERN,
  normalizeBackingNotesPattern,
} from "@/utils/music-part/backingNotesPattern";
import { FALLBACK_LAST_MODIFIED } from "@/utils/session/sessionDefaults";
import { DEFAULT_ARRANGEMENT_NAME } from "@/stores/app-store/entityIds";
import {
  normalizeArrangementEndingConfig,
  releaseCopiedArrangementEnding,
} from "./arrangementEnding";
import {
  DEFAULT_SONG_PLAYBACK,
  getOpeningKey,
  getProgressionKey,
  type SongPlayback,
} from "./arrangementPlayback";

function clampInteger(
  value: unknown,
  fallback: number,
  min: number,
  max: number,
) {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.min(max, Math.max(min, Math.round(value)))
    : fallback;
}

function normalizePlaybackMode(value: unknown): ArrangementPlaybackMode {
  return value === "loop" ? "loop" : "once";
}

type SectionWithoutKey = Omit<ArrangementSectionConfig, "key"> &
  Partial<Pick<ArrangementSectionConfig, "key">>;

function normalizeSection(value: unknown, index: number): SectionWithoutKey {
  const input = convertDrumLengths(isRecord(value) ? value : {});
  const source = isRecord(input.source) ? input.source : {};
  const parts = Array.isArray(input.parts)
    ? input.parts
        .map((part, partIndex) => normalizeMusicPartConfig(part, partIndex))
        .filter((part): part is MusicPartConfig => Boolean(part))
    : [];
  const key = normalizeOptionalRootNote(input.key);
  // Sections with no key are from when a name was only a copy of the Session's.
  const name =
    key || !isRecord(input.source) ? normalizeString(input.name) : undefined;

  return {
    id: normalizeId(input.id, `section-${index + 1}`),
    ...(name ? { name } : {}),
    ...(name && !isRecord(input.source)
      ? {}
      : {
          source: {
            sessionId:
              normalizeString(source.sessionId) ?? "unavailable-session",
            sessionName:
              normalizeString(source.sessionName) ?? "Unavailable Session",
            sessionLastModified:
              normalizeString(source.sessionLastModified) ??
              FALLBACK_LAST_MODIFIED,
            sessionTempoBpm: clampInteger(source.sessionTempoBpm, 80, 30, 300),
            capturedAt:
              normalizeString(source.capturedAt) ?? FALLBACK_LAST_MODIFIED,
          },
        }),
    backingBand: normalizeSessionBackingBandConfig(input.backingBand),
    ...(key ? { key } : {}),
    parts,
  };
}

function ensureUniqueArrangementPartGraphIds(sections: SectionWithoutKey[]) {
  const parts = sections.flatMap((section) => section.parts);
  const uniqueParts = ensureUniqueMusicPartModuleIds(ensureUniqueIds(parts));

  if (uniqueParts.every((part, index) => part === parts[index])) {
    return sections;
  }

  let partIndex = 0;
  return sections.map((section) => {
    const sectionParts = uniqueParts.slice(
      partIndex,
      partIndex + section.parts.length,
    );
    partIndex += section.parts.length;
    return { ...section, parts: sectionParts };
  });
}

function normalizeEntry(value: unknown, index: number): ArrangementEntryConfig {
  const input = isRecord(value) ? value : {};
  const tempoOverrideBpm = input.tempoOverrideBpm;
  const keyOverride = normalizeOptionalRootNote(input.keyOverride);
  const meterOverride = normalizeBarMeter(input.meterOverride);
  const backingNotesPatternOverride = normalizeBackingNotesPattern(
    input.backingNotesPatternOverride,
  );
  return {
    id: normalizeId(input.id, `entry-${index + 1}`),
    sectionId: normalizeString(input.sectionId) ?? "",
    playCount: clampInteger(
      input.playCount,
      MIN_ARRANGEMENT_ENTRY_PLAY_COUNT,
      MIN_ARRANGEMENT_ENTRY_PLAY_COUNT,
      MAX_ARRANGEMENT_ENTRY_PLAY_COUNT,
    ),
    ...(backingNotesPatternOverride ? { backingNotesPatternOverride } : {}),
    ...(keyOverride ? { keyOverride } : {}),
    ...(meterOverride ? { meterOverride } : {}),
    ...(isRecord(input.rhythmOverride)
      ? { rhythmOverride: normalizeBandRhythm(input.rhythmOverride) }
      : {}),
    ...(typeof tempoOverrideBpm === "number" &&
    Number.isInteger(tempoOverrideBpm) &&
    tempoOverrideBpm >= 30 &&
    tempoOverrideBpm <= 300
      ? { tempoOverrideBpm }
      : {}),
  };
}

/**
 * Songs used to repeat their key, time signature and rhythm in every Section.
 * The song now takes them from its first Section, and any Section that differs
 * keeps its own, so it sounds the same.
 */
function adoptSongPlayback(
  sections: readonly SectionWithoutKey[],
  entries: readonly ArrangementEntryConfig[],
): { entries: ArrangementEntryConfig[]; song: SongPlayback } {
  const sectionById = new Map(sections.map((section) => [section.id, section]));
  const first = sectionById.get(entries[0]?.sectionId ?? "");
  if (!first) return { entries: [], song: DEFAULT_SONG_PLAYBACK };

  const { meter, rhythm } = first.backingBand;
  const song = {
    // These songs were made before Backing Notes had any other pattern.
    backingNotesPattern: DEFAULT_BACKING_NOTES_PATTERN,
    key: getOpeningKey(first.parts),
    meter,
    rhythm,
  };

  return {
    entries: entries.map((entry) => {
      const { backingBand, parts } = sectionById.get(entry.sectionId)!;
      const key = getProgressionKey(parts);
      return {
        ...entry,
        ...(key && key !== song.key ? { keyOverride: key } : {}),
        ...(barMetersAreEqual(backingBand.meter, meter)
          ? {}
          : { meterOverride: backingBand.meter }),
        ...(bandRhythmsAreEqual(backingBand.rhythm, rhythm)
          ? {}
          : { rhythmOverride: backingBand.rhythm }),
      };
    }),
    song,
  };
}

export function normalizeArrangementConfig(
  value: unknown,
  fallbackId = "arrangement",
): ArrangementConfig {
  const input = isRecord(value) ? value : {};
  const sections = ensureUniqueArrangementPartGraphIds(
    ensureUniqueIds(
      (Array.isArray(input.sections) ? input.sections : []).map(
        normalizeSection,
      ),
    ),
  );
  const sectionIds = new Set(sections.map((section) => section.id));
  const savedEntries = ensureUniqueIds(
    (Array.isArray(input.entries) ? input.entries : []).map(normalizeEntry),
  ).filter((entry) => sectionIds.has(entry.sectionId));
  const savedKey = normalizeOptionalRootNote(input.key);
  const { entries, song } = savedKey
    ? {
        entries: savedEntries,
        song: {
          backingNotesPattern:
            normalizeBackingNotesPattern(input.backingNotesPattern) ??
            DEFAULT_BACKING_NOTES_PATTERN,
          key: savedKey,
          meter: normalizeBarMeter(input.meter) ?? DEFAULT_BAR_METER,
          rhythm: normalizeBandRhythm(input.rhythm),
        },
      }
    : adoptSongPlayback(sections, savedEntries);
  const keyedSections = sections.map((section) => ({
    ...section,
    key: section.key ?? getProgressionKey(section.parts) ?? song.key,
  }));
  const referencedSectionIds = new Set(entries.map((entry) => entry.sectionId));
  const ending = normalizeArrangementEndingConfig(input.ending);

  return {
    id: normalizeId(input.id, fallbackId),
    name: normalizeString(input.name) ?? DEFAULT_ARRANGEMENT_NAME,
    lastModified: normalizeString(input.lastModified) ?? FALLBACK_LAST_MODIFIED,
    ...song,
    tempoBpm: clampInteger(input.tempoBpm, 80, 30, 300),
    playbackMode: normalizePlaybackMode(input.playbackMode),
    ...(ending
      ? {
          ending: releaseCopiedArrangementEnding(ending, {
            entries,
            key: song.key,
            sections: keyedSections,
          }),
        }
      : {}),
    sections: keyedSections.filter((section) =>
      referencedSectionIds.has(section.id),
    ),
    entries,
  };
}
