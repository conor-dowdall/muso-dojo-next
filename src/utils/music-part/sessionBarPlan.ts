import { fittedRhythmsAreEqual, type FittedRhythm } from "@/data/rhythmPresets";
import {
  type MusicPartConfig,
  type SessionBackingBandConfig,
} from "@/types/session";
import { barMetersAreEqual } from "@/utils/rhythm/barMeter";
import { getPartDurationChartUnits } from "./partDuration";
import {
  createPartBarTimeline,
  type PartBarTimelineEntry,
} from "./partBarTimeline";
import {
  resolvePartBackingBand,
  type ResolvedPartBackingBand,
} from "./resolvePartBackingBand";

const DURATION_EPSILON = 0.000_01;

export interface SessionBarPlanSegment {
  chartSpanUnits: number;
  part: MusicPartConfig;
  resolvedBand: ResolvedPartBackingBand;
  segmentLabel?: string;
  timelineEntry: PartBarTimelineEntry;
}

export interface SessionBarPlanEntry {
  accessibleLabel: string;
  /** The drums a full bar plays throughout, when all its chords share them. */
  barRhythm?: FittedRhythm;
  label: string;
  /** Says how long the bar is, where its time signature does not. */
  lengthLabel?: string;
  segments: readonly SessionBarPlanSegment[];
  timeSignature: string;
}

export interface SessionBarPlan {
  entries: readonly SessionBarPlanEntry[];
  layout: "authored" | "linear";
  positionLabel: "Bar" | "Part";
  totalAccessibleLabel: string;
  totalCountLabel: string;
  totalNumberLabel: string;
}

interface PendingBarEntry {
  accessibleLabel: string;
  label: string;
  segments: SessionBarPlanSegment[];
}

function valuesAreClose(left: number, right: number) {
  return Math.abs(left - right) <= DURATION_EPSILON;
}

function getAuthoredBarStart(entry: PendingBarEntry) {
  const first = entry.segments[0];

  return first ? first.timelineEntry.barNumber - 1 : undefined;
}

/**
 * The timeline is inferred from the current Part order, so reject entries that
 * only appear to share a bar because a Part crosses a boundary or the entry
 * begins part-way through a bar. Incomplete final bars remain valid for Chart
 * layout, but they are not complete parent bars.
 */
function segmentsStayWithinOneAuthoredBar(entry: PendingBarEntry) {
  const barStart = getAuthoredBarStart(entry);
  if (barStart === undefined) {
    return true;
  }

  let expectedStart = barStart;
  return entry.segments.every((segment) => {
    const { durationInBars, startInBars } = segment.timelineEntry;
    const endInBars = startInBars + durationInBars;
    const isValid =
      valuesAreClose(startInBars, expectedStart) &&
      endInBars <= barStart + 1 + DURATION_EPSILON;

    expectedStart = endInBars;
    return isValid;
  });
}

function segmentsFillOneAuthoredBar(entry: PendingBarEntry) {
  const barStart = getAuthoredBarStart(entry);
  const last = entry.segments.at(-1);

  return (
    barStart !== undefined &&
    last !== undefined &&
    segmentsStayWithinOneAuthoredBar(entry) &&
    valuesAreClose(
      last.timelineEntry.startInBars + last.timelineEntry.durationInBars,
      barStart + 1,
    )
  );
}

function segmentsShareOneMeter({ segments }: PendingBarEntry) {
  const barMeter = segments[0]?.resolvedBand.barMeter;

  return segments.every(({ resolvedBand }) =>
    barMetersAreEqual(resolvedBand.barMeter, barMeter),
  );
}

function getSharedBarRhythm(entry: PendingBarEntry) {
  const barRhythm = entry.segments[0]?.resolvedBand.barRhythm;

  return barRhythm &&
    segmentsFillOneAuthoredBar(entry) &&
    entry.segments.every(
      ({ resolvedBand }) =>
        resolvedBand.rhythm.enabled &&
        // An exercise can end partway through a bar, so the drums start again.
        resolvedBand.lengthLeader !== "looper" &&
        fittedRhythmsAreEqual(resolvedBand.barRhythm, barRhythm),
    )
    ? barRhythm
    : undefined;
}

function completeBarEntry(entry: PendingBarEntry): SessionBarPlanEntry {
  const barRhythm = getSharedBarRhythm(entry);
  const { lengthLabel, meterReadout } = entry.segments[0]!.resolvedBand;

  return {
    accessibleLabel: entry.accessibleLabel,
    ...(barRhythm ? { barRhythm } : {}),
    label: entry.label,
    ...(lengthLabel ? { lengthLabel } : {}),
    segments: entry.segments,
    timeSignature: meterReadout.title,
  };
}

function createAuthoredEntries(
  parts: readonly MusicPartConfig[],
  backingBand: SessionBackingBandConfig | undefined,
) {
  const timeline = createPartBarTimeline(parts);
  const entries: PendingBarEntry[] = [];

  parts.forEach((part, index) => {
    const timelineEntry = timeline.entries[index];
    if (!timelineEntry) {
      throw new Error("Missing authored bar timeline entry");
    }

    const previous = entries.at(-1);
    const entry =
      previous && previous.label === timelineEntry.barNumberLabel
        ? previous
        : undefined;
    const target =
      entry ??
      ({
        accessibleLabel: timelineEntry.barNumberAccessibleLabel,
        label: timelineEntry.barNumberLabel,
        segments: [],
      } satisfies PendingBarEntry);

    target.segments.push({
      chartSpanUnits: getPartDurationChartUnits(part.durationInBars),
      part,
      resolvedBand: resolvePartBackingBand(part, backingBand),
      ...(timelineEntry.segmentLabel
        ? { segmentLabel: timelineEntry.segmentLabel }
        : {}),
      timelineEntry,
    });

    if (!entry) {
      entries.push(target);
    }
  });

  return { entries, timeline };
}

function createLinearPlan(
  parts: readonly MusicPartConfig[],
  backingBand: SessionBackingBandConfig | undefined,
): SessionBarPlan {
  const timeline = createPartBarTimeline(
    parts.map((part) => ({ id: part.id })),
  );

  return {
    entries: parts.map((part, index) => {
      const timelineEntry = timeline.entries[index];
      if (!timelineEntry) {
        throw new Error("Missing linear Part timeline entry");
      }

      return completeBarEntry({
        accessibleLabel: timelineEntry.barNumberAccessibleLabel,
        label: timelineEntry.barNumberLabel,
        segments: [
          {
            chartSpanUnits: getPartDurationChartUnits(undefined),
            part,
            resolvedBand: resolvePartBackingBand(part, backingBand),
            timelineEntry,
          },
        ],
      });
    }),
    layout: "linear",
    positionLabel: "Part",
    totalAccessibleLabel: timeline.totalAccessibleLabel,
    totalCountLabel: `${parts.length} ${parts.length === 1 ? "Part" : "Parts"}`,
    totalNumberLabel: timeline.entries.at(-1)?.barTotalLabel ?? "0",
  };
}

export function createSessionBarPlan(
  parts: readonly MusicPartConfig[],
  backingBand?: SessionBackingBandConfig,
): SessionBarPlan {
  const authored = createAuthoredEntries(parts, backingBand);

  if (
    !authored.entries.every(
      (entry) =>
        segmentsStayWithinOneAuthoredBar(entry) && segmentsShareOneMeter(entry),
    )
  ) {
    return createLinearPlan(parts, backingBand);
  }

  return {
    entries: authored.entries.map(completeBarEntry),
    layout: "authored",
    positionLabel: "Bar",
    totalAccessibleLabel: authored.timeline.totalAccessibleLabel,
    totalCountLabel: authored.timeline.totalLabel,
    totalNumberLabel: authored.timeline.entries.at(-1)?.barTotalLabel ?? "0",
  };
}
