import {
  type ArrangementConfig,
  type ArrangementSectionConfig,
} from "@/types/arrangement";
import { type SessionConfig } from "@/types/session";
import {
  getArrangementSectionSourceStatus,
  type ArrangementSectionSourceStatus,
} from "@/utils/arrangement/arrangementSectionSource";
import { formatValueSummary } from "@/utils/valueSummary";

type SessionRecord = Readonly<Record<string, SessionConfig>>;

/** The live Session name, or the captured one when the Session is gone. */
export function getArrangementSectionTitle(
  section: ArrangementSectionConfig,
  sessions: SessionRecord,
) {
  return sessions[section.source.sessionId]?.name ?? section.source.sessionName;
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
        sessions[section.source.sessionId],
      ),
    ]),
  );
  const changedSessionIds = new Set(
    (arrangement?.sections ?? [])
      .filter(({ id }) => statusBySectionId.get(id) === "changed")
      .map(({ source }) => source.sessionId),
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

export function formatSectionPosition(
  entryIndex: number,
  sectionCount: number,
) {
  return `Section ${entryIndex + 1} of ${sectionCount}`;
}

/** Progress is only worth showing while a Section repeats. */
export function formatSectionPlayProgress({
  isEnding,
  playCount,
  playIndex,
}: {
  isEnding: boolean;
  playCount?: number;
  playIndex?: number;
}) {
  if (
    isEnding ||
    playCount === undefined ||
    playIndex === undefined ||
    playCount <= 1 ||
    playIndex < 0 ||
    playIndex >= playCount
  ) {
    return undefined;
  }
  return `Play ${playIndex + 1} of ${playCount}`;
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
