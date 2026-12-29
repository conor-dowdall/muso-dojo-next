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
  normalizeString,
} from "@/utils/session/normalizationPrimitives";
import { normalizeSessionBackingBandConfig } from "@/utils/session/sessionBackingBand";
import { FALLBACK_LAST_MODIFIED } from "@/utils/session/sessionDefaults";
import { DEFAULT_ARRANGEMENT_NAME } from "@/stores/app-store/entityIds";
import {
  normalizeArrangementEndingConfig,
  releaseCopiedArrangementEnding,
} from "./arrangementEnding";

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

function normalizeSection(
  value: unknown,
  index: number,
): ArrangementSectionConfig {
  const input = convertDrumLengths(isRecord(value) ? value : {});
  const source = isRecord(input.source) ? input.source : {};
  const parts = Array.isArray(input.parts)
    ? input.parts
        .map((part, partIndex) => normalizeMusicPartConfig(part, partIndex))
        .filter((part): part is MusicPartConfig => Boolean(part))
    : [];

  return {
    id: normalizeId(input.id, `section-${index + 1}`),
    source: {
      sessionId: normalizeString(source.sessionId) ?? "unavailable-session",
      sessionName: normalizeString(source.sessionName) ?? "Unavailable Session",
      sessionLastModified:
        normalizeString(source.sessionLastModified) ?? FALLBACK_LAST_MODIFIED,
      sessionTempoBpm: clampInteger(source.sessionTempoBpm, 80, 30, 300),
      capturedAt: normalizeString(source.capturedAt) ?? FALLBACK_LAST_MODIFIED,
    },
    backingBand: normalizeSessionBackingBandConfig(input.backingBand),
    parts,
  };
}

function ensureUniqueArrangementPartGraphIds(
  sections: ArrangementSectionConfig[],
) {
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
  return {
    id: normalizeId(input.id, `entry-${index + 1}`),
    sectionId: normalizeString(input.sectionId) ?? "",
    playCount: clampInteger(
      input.playCount,
      MIN_ARRANGEMENT_ENTRY_PLAY_COUNT,
      MIN_ARRANGEMENT_ENTRY_PLAY_COUNT,
      MAX_ARRANGEMENT_ENTRY_PLAY_COUNT,
    ),
    ...(typeof tempoOverrideBpm === "number" &&
    Number.isInteger(tempoOverrideBpm) &&
    tempoOverrideBpm >= 30 &&
    tempoOverrideBpm <= 300
      ? { tempoOverrideBpm }
      : {}),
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
  const entries = ensureUniqueIds(
    (Array.isArray(input.entries) ? input.entries : []).map(normalizeEntry),
  ).filter((entry) => sectionIds.has(entry.sectionId));
  const referencedSectionIds = new Set(entries.map((entry) => entry.sectionId));
  const ending = normalizeArrangementEndingConfig(input.ending);

  return {
    id: normalizeId(input.id, fallbackId),
    name: normalizeString(input.name) ?? DEFAULT_ARRANGEMENT_NAME,
    lastModified: normalizeString(input.lastModified) ?? FALLBACK_LAST_MODIFIED,
    tempoBpm: clampInteger(input.tempoBpm, 80, 30, 300),
    playbackMode: normalizePlaybackMode(input.playbackMode),
    ...(ending
      ? {
          ending: releaseCopiedArrangementEnding(ending, { entries, sections }),
        }
      : {}),
    sections: sections.filter((section) =>
      referencedSectionIds.has(section.id),
    ),
    entries,
  };
}
