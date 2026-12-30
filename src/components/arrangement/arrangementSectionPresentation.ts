import { formatNoteNameWithMidiOctave } from "@musodojo/music-theory-data";
import {
  type ArrangementConfig,
  type ArrangementSectionConfig,
} from "@/types/arrangement";
import { type SessionConfig } from "@/types/session";
import {
  getArrangementSectionSession,
  getArrangementSectionSourceStatus,
  type ArrangementSectionSourceStatus,
} from "@/utils/arrangement/arrangementSectionSource";
import {
  getArrangementEndingMidi,
  resolveArrangementEnding,
} from "@/utils/arrangement/arrangementEnding";
import { formatValueSummary } from "@/utils/valueSummary";

type SessionRecord = Readonly<Record<string, SessionConfig>>;

/** Its Session's name, kept when the Session is gone, or a name of its own. */
export function getArrangementSectionTitle(
  section: ArrangementSectionConfig,
  sessions: SessionRecord,
) {
  return (
    getArrangementSectionSession(section, sessions)?.name ??
    section.source?.sessionName ??
    section.name ??
    "Section"
  );
}

export function getSectionSourceStatusLabel(
  status: ArrangementSectionSourceStatus | undefined,
) {
  if (status === "changed" || status === "empty") return "Changed";
  if (status === "unavailable") return "Unavailable";
  return undefined;
}

/** Source state for every Section, with counts expressed in positions. */
export function summarizeArrangementSources(
  arrangement: Pick<ArrangementConfig, "entries" | "sections"> | undefined,
  sessions: SessionRecord,
) {
  const statusBySectionId = new Map(
    (arrangement?.sections ?? []).map((section) => [
      section.id,
      getArrangementSectionSourceStatus(
        section,
        getArrangementSectionSession(section, sessions),
      ),
    ]),
  );
  const changedSessionIds = new Set(
    (arrangement?.sections ?? [])
      .filter(({ id }) => statusBySectionId.get(id) === "changed")
      .map(({ source }) => source?.sessionId),
  );
  const entryStatuses = (arrangement?.entries ?? []).map(({ sectionId }) =>
    statusBySectionId.get(sectionId),
  );

  return {
    statusBySectionId,
    unavailablePositionCount: entryStatuses.filter(
      (status) => status === "empty" || status === "unavailable",
    ).length,
    updateablePositionCount: entryStatuses.filter(
      (status) => status === "changed",
    ).length,
    updateableSessionCount: changedSessionIds.size,
  };
}

export type ArrangementFinish = "ending" | "none" | "repeat";

/** Looping wins: an Arrangement that goes round never reaches its Ending. */
export function getArrangementFinish({
  ending,
  playbackMode,
}: Pick<ArrangementConfig, "ending" | "playbackMode">): ArrangementFinish {
  if (playbackMode === "loop") return "repeat";
  return ending ? "ending" : "none";
}

/** What the Ending plays, or nothing when the song will not reach one. */
export function getArrangementEndingSummary(
  arrangement: Pick<
    ArrangementConfig,
    "ending" | "entries" | "key" | "playbackMode" | "sections"
  >,
) {
  const ending = resolveArrangementEnding(arrangement);
  return ending && getArrangementFinish(arrangement) === "ending"
    ? {
        lengthSeconds: ending.lengthSeconds,
        noteLabel: formatNoteNameWithMidiOctave(
          ending.rootNote,
          getArrangementEndingMidi(ending),
        ),
      }
    : undefined;
}

/** The pass through a repeating Section; a single pass needs no count. */
export function getSectionPass(
  playIndex: number | undefined,
  playCount: number | undefined,
) {
  return playCount !== undefined && playCount > 1 && playIndex !== undefined
    ? { current: playIndex + 1, total: playCount }
    : undefined;
}

/** Takes the place of the play count, "×2", while the Section plays. */
export function formatPass({
  current,
  total,
}: NonNullable<ReturnType<typeof getSectionPass>>) {
  return `${current}/${total}`;
}

export function formatSourceNotice({
  unavailableCount,
  updateCount,
}: {
  unavailableCount: number;
  updateCount: number;
}) {
  return formatValueSummary([
    updateCount > 0
      ? `${updateCount} Section update${updateCount === 1 ? "" : "s"} available`
      : undefined,
    unavailableCount > 0
      ? `${unavailableCount} ${unavailableCount === 1 ? "Section" : "Sections"} cannot currently be updated`
      : undefined,
  ]);
}
