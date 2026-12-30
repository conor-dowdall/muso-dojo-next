import { createPartSequencePlaybackPlan } from "@/audio/partSequencePlanning";
import { type ArrangementSectionConfig } from "@/types/arrangement";
import { type MusicPartConfig, type SessionConfig } from "@/types/session";
import {
  DEFAULT_BAND_RHYTHM,
  normalizeSessionBackingBandConfig,
} from "@/utils/session/sessionBackingBand";
import { cloneMusicPartGraph } from "./cloneMusicPartGraph";

export type ArrangementSectionSourceStatus =
  "changed" | "current" | "empty" | "unavailable";

function canonicalizeParts(parts: readonly MusicPartConfig[]) {
  let moduleIndex = 0;
  let partIndex = 0;
  let progressionIndex = 0;

  return cloneMusicPartGraph(parts, {
    createModuleId: () => `module-${moduleIndex++}`,
    createPartId: () => `part-${partIndex++}`,
    createProgressionInstanceId: () => `progression-${progressionIndex++}`,
  });
}

function createArrangementRelevantSignature(
  session: Pick<SessionConfig, "backingBand" | "parts">,
) {
  const parts = canonicalizeParts(session.parts);
  const plan = createPartSequencePlaybackPlan({
    // The rhythm and tempo belong to the song, so neither counts as a change.
    backingBand: {
      ...normalizeSessionBackingBandConfig(session.backingBand),
      rhythm: DEFAULT_BAND_RHYTHM,
    },
    id: "arrangement-source",
    lastModified: "",
    name: "Arrangement Source",
    parts,
    tempoBpm: 80,
    workspaceViewMode: "session",
  });

  return JSON.stringify({
    chart: parts.map(
      ({
        authoredProgression,
        barMeter,
        durationInBars,
        noteCollectionKey,
        rootNote,
      }) => ({
        authoredProgression,
        barMeter,
        durationInBars,
        noteCollectionKey,
        rootNote,
      }),
    ),
    countIn: plan.countIn,
    playback: plan.parts.map(({ updateSignature }) => updateSignature),
  });
}

/** The Session a Section was copied from, while there still is one. */
export function getArrangementSectionSession(
  { source }: Pick<ArrangementSectionConfig, "source">,
  sessions: Readonly<Record<string, SessionConfig>>,
): SessionConfig | undefined {
  return source && sessions[source.sessionId];
}

export function getArrangementSectionSourceStatus(
  section: ArrangementSectionConfig,
  session: SessionConfig | undefined,
): ArrangementSectionSourceStatus {
  // Made in the song itself, so there is no Session for it to differ from.
  if (!section.source) return "current";

  if (!session) {
    return "unavailable";
  }

  if (session.parts.length === 0) {
    return "empty";
  }

  return createArrangementRelevantSignature(section) ===
    createArrangementRelevantSignature(session)
    ? "current"
    : "changed";
}

export function getUpdateableArrangementSections(
  sections: readonly ArrangementSectionConfig[],
  sessions: Readonly<Record<string, SessionConfig>>,
) {
  return sections.filter((section) => {
    const session = getArrangementSectionSession(section, sessions);
    return getArrangementSectionSourceStatus(section, session) === "changed";
  });
}
