import {
  type PartLengthLeader,
  type ResolvedPartBackingBand,
} from "./resolvePartBackingBand";

const leaderNames = {
  looper: "Looper",
  part: "Part",
  rhythm: "Rhythm",
  session: "Session",
} as const satisfies Record<PartLengthLeader, string>;

/** How a module relates to its Part's length, in words its display can show. */
export function getModuleLengthStatus(
  band: ResolvedPartBackingBand,
  kind: "looper" | "rhythm",
  moduleId: string,
) {
  const lane = kind === "looper" ? band.backingNotes : band.rhythm;
  const isBandSource = lane.module?.id === moduleId;
  const leadsPart = isBandSource && band.lengthLeader === kind;

  return {
    // Chords sharing a bar follow it, so no module can change its length.
    canLeadPart: isBandSource && band.fillsBar,
    isBandSource,
    leadsPart,
    lengthStatus: !isBandSource
      ? "Plays on Its Own"
      : leadsPart
        ? "Sets Part Length"
        : `Follows ${band.fillsBar ? leaderNames[band.lengthLeader] : "Bar"}`,
  };
}
