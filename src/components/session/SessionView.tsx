"use client";

import {
  type CSSProperties,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { useShallow } from "zustand/react/shallow";
import { Plus } from "lucide-react";
import { partSequenceCoordinator } from "@/audio";
import { NoteColorProvider } from "@/components/note-colors/NoteColorProvider";
import { ChartPlaybackContext } from "@/components/chart/ChartPlaybackContext";
import { Button } from "@/components/ui/buttons/Button";
import { WorkspaceEmptyState } from "@/components/workspace/WorkspaceEmptyState";
import { useAppStore } from "@/stores/appStore";
import { type MusicPartConfig } from "@/types/session";
import { getPartLeadSheetSummary } from "@/utils/music-part/partLeadSheet";
import { PART_DURATION_CHART_BAR_UNITS } from "@/utils/music-part/partDuration";
import { createSessionBarPlan } from "@/utils/music-part/sessionBarPlan";
import { getSessionBackingBandConfig } from "@/utils/session/sessionBackingBand";
import { MusicPartView } from "./MusicPartView";
import { SessionPartPlaybackDialog } from "./SessionPartPlaybackDialog";
import {
  showsOnlyLivePart,
  showsSessionChart,
  type SessionViewMode,
  usesReadOnlyPartChrome,
} from "./sessionViewMode";
import styles from "./SessionView.module.css";

const EMPTY_SESSION_PARTS: MusicPartConfig[] = [];
const EMPTY_PART_IDS: string[] = [];

interface SessionViewProps {
  sessionId: string;
  onOpenAddDialog?: () => void;
  onOpenSessionTempo?: (sessionId: string) => void;
  viewMode?: SessionViewMode;
}

interface SessionChartPart {
  accessibleLabel: string;
  chartSpanUnits: number;
  id: string;
  identityLabel: string;
  romanAnalysis?: string;
}

interface SessionChartBar {
  accessibleLabel: string;
  id: string;
  label: string;
  parts: SessionChartPart[];
  /** Shown when one box stands for several bars, as in "3/4 × 2". */
  repeatLabel?: string;
  timeSignature?: { beats: string; unit: string };
}

/** Splits "3/4 × 2" into the parts that notation writes separately. */
function parseMeterLabel(meterLabel = "") {
  const [signature = "", repeats] = meterLabel.split(" × ");
  const [beats, unit] = signature.split("/");

  return {
    ...(repeats ? { repeatLabel: `×${repeats}` } : {}),
    signature,
    ...(beats && unit ? { timeSignature: { beats, unit } } : {}),
  };
}

export function SessionView({
  sessionId,
  onOpenAddDialog,
  onOpenSessionTempo,
  viewMode = "session",
}: SessionViewProps) {
  const noteColorConfig = useAppStore(
    (state) => state.dojoSettings.noteColorConfig,
  );
  const partIds = useAppStore(
    useShallow(
      (state) =>
        state.sessions[sessionId]?.parts.map((part) => part.id) ??
        EMPTY_PART_IDS,
    ),
  );
  const partSequenceSnapshot = useSyncExternalStore(
    partSequenceCoordinator.subscribe,
    partSequenceCoordinator.getSnapshot,
    partSequenceCoordinator.getSnapshot,
  );
  const partSequenceIsActive =
    partSequenceSnapshot.playing &&
    partSequenceSnapshot.sessionId === sessionId;
  const activePartId = partSequenceIsActive
    ? partSequenceSnapshot.activePartId
    : undefined;
  const livePartId = activePartId ?? partIds[0];
  const readOnlyPartChrome = usesReadOnlyPartChrome(viewMode);
  const showChart = showsSessionChart(viewMode);
  const showPartsView = !showChart;
  const showOnlyLivePart = showsOnlyLivePart(viewMode);

  return (
    <NoteColorProvider config={noteColorConfig}>
      {partIds.length === 0 && onOpenAddDialog ? (
        <WorkspaceEmptyState
          action={
            <Button
              icon={<Plus />}
              label="Add to Session"
              size="sm"
              variant="outline"
              onClick={onOpenAddDialog}
            />
          }
        >
          Add individual Parts or a Chord Progression to start building this
          Session.
        </WorkspaceEmptyState>
      ) : showChart ? (
        <SessionChartView
          activePartId={activePartId}
          playbackActive={partSequenceIsActive}
          sessionId={sessionId}
        />
      ) : showPartsView ? (
        <div className={styles.partsView}>
          {partIds.map((partId) => {
            const isHiddenLivePart = showOnlyLivePart && partId !== livePartId;

            return (
              <div
                key={partId}
                className={styles.partHost}
                hidden={isHiddenLivePart}
              >
                <MusicPartView
                  sessionId={sessionId}
                  partId={partId}
                  isPartSequenceActive={
                    !showOnlyLivePart && activePartId === partId
                  }
                  isPerformanceMode={readOnlyPartChrome}
                  onOpenSessionTempo={onOpenSessionTempo}
                  showReadOnlyIdentity={readOnlyPartChrome}
                />
              </div>
            );
          })}
        </div>
      ) : null}
    </NoteColorProvider>
  );
}

function SessionChartView({
  activePartId,
  playbackActive,
  sessionId,
}: {
  activePartId?: string;
  playbackActive: boolean;
  sessionId: string;
}) {
  const sessionParts = useAppStore(
    (state) => state.sessions[sessionId]?.parts ?? EMPTY_SESSION_PARTS,
  );
  const storedBackingBand = useAppStore(
    (state) => state.sessions[sessionId]?.backingBand,
  );
  const backingBand = useMemo(
    () => getSessionBackingBandConfig(storedBackingBand),
    [storedBackingBand],
  );
  const [selectedPartId, setSelectedPartId] = useState(
    () => sessionParts[0]?.id,
  );
  const [playbackDialogPartId, setPlaybackDialogPartId] = useState<
    string | undefined
  >();
  const [playbackDialogOpen, setPlaybackDialogOpen] = useState(false);
  const resolvedSelectedPartId = sessionParts.some(
    ({ id }) => id === selectedPartId,
  )
    ? selectedPartId
    : sessionParts[0]?.id;
  const playbackTargetPartId = activePartId ?? resolvedSelectedPartId;
  const playbackTargetIndex = sessionParts.findIndex(
    ({ id }) => id === playbackTargetPartId,
  );
  const playbackTargetPart = sessionParts[playbackTargetIndex];
  const playbackTargetSummary = playbackTargetPart
    ? getPartLeadSheetSummary(playbackTargetPart, backingBand)
    : undefined;

  return (
    <div className={styles.chartView}>
      {playbackTargetPart && playbackTargetSummary ? (
        <ChartPlaybackContext
          accessibleTarget={`Part ${String(playbackTargetIndex + 1).padStart(2, "0")}, ${playbackTargetSummary.identityAccessibleLabel}`}
          actionLabel="Part Playback"
          label={playbackTargetSummary.identityLabel}
          showPlaybackIcon={false}
          onOpenPlayback={() => {
            setPlaybackDialogPartId(playbackTargetPartId);
            setPlaybackDialogOpen(true);
          }}
        />
      ) : null}
      <SessionChart
        activePartId={activePartId}
        ariaLabel="Chart View"
        backingBand={backingBand}
        parts={sessionParts}
        playbackActive={playbackActive}
        selectedPartId={resolvedSelectedPartId}
        onSelectPart={setSelectedPartId}
      />
      {playbackDialogPartId ? (
        <SessionPartPlaybackDialog
          isOpen={playbackDialogOpen}
          partId={playbackDialogPartId}
          sessionId={sessionId}
          onClose={() => setPlaybackDialogOpen(false)}
        />
      ) : null}
    </div>
  );
}

export function SessionChart({
  activePartId,
  ariaLabel,
  backingBand,
  parts,
  playbackActive = false,
  prominence = "standard",
  selectedPartId,
  onSelectPart,
}: {
  activePartId?: string;
  ariaLabel: string;
  backingBand: ReturnType<typeof getSessionBackingBandConfig>;
  parts: readonly MusicPartConfig[];
  playbackActive?: boolean;
  /** Large sizes chord names to fill their bars, for reading while playing. */
  prominence?: "large" | "standard";
  selectedPartId?: string;
  onSelectPart?: (partId: string) => void;
}) {
  const bars = useMemo((): SessionChartBar[] => {
    const barPlan = createSessionBarPlan(parts, backingBand);

    return barPlan.entries.map((bar, index) => {
      const { repeatLabel, signature, timeSignature } = parseMeterLabel(
        bar.meterLabel,
      );
      // As on a lead sheet, a bar repeats its time signature only when it
      // changes. A Part's also gives its length, so that is always shown.
      const showsTimeSignature =
        barPlan.positionLabel === "Part" ||
        signature !==
          parseMeterLabel(barPlan.entries[index - 1]?.meterLabel).signature;

      return {
        accessibleLabel: `${barPlan.positionLabel} ${bar.accessibleLabel} of ${barPlan.totalAccessibleLabel}${bar.meterLabel ? `. ${bar.meterLabel}` : ""}`,
        id: bar.segments[0]?.part.id ?? bar.label,
        label: bar.label,
        ...(repeatLabel ? { repeatLabel } : {}),
        ...(timeSignature && showsTimeSignature ? { timeSignature } : {}),
        parts: bar.segments.map((segment) => {
          const summary = getPartLeadSheetSummary(segment.part, backingBand);
          const segmentDescription = segment.segmentLabel
            ? `Segment ${segment.segmentLabel}. `
            : "";
          const romanAnalysisDescription = summary.romanAnalysis
            ? `. Roman numeral ${summary.romanAnalysis}`
            : "";

          return {
            accessibleLabel: `${segmentDescription}${summary.identityAccessibleLabel}${romanAnalysisDescription}. ${summary.meterDetail}`,
            chartSpanUnits: segment.chartSpanUnits,
            id: segment.part.id,
            identityLabel: summary.identityLabel,
            ...(summary.romanAnalysis
              ? { romanAnalysis: summary.romanAnalysis }
              : {}),
          };
        }),
      };
    });
  }, [backingBand, parts]);

  return (
    <BandSessionView
      activePartId={activePartId}
      ariaLabel={ariaLabel}
      bars={bars}
      playbackActive={playbackActive}
      prominence={prominence}
      selectedPartId={selectedPartId}
      onSelectPart={onSelectPart}
    />
  );
}

/** Generous semibold Inter advances, in em: "Dm7" is far wider than "G7". */
function estimateWordWidth(word: string) {
  return Array.from(word).reduce(
    (width, character) =>
      width +
      (/[mMW]/.test(character)
        ? 0.95
        : /[A-Z+♯]/.test(character)
          ? 0.78
          : 0.66),
    0,
  );
}

/**
 * The widest word in the chart's names, in em per whole bar. Scale names wrap
 * between words, so a word is the narrowest a name can become. One shared
 * value keeps every chord the same size and within its share of a bar.
 */
function getWidestIdentityWord(bars: readonly SessionChartBar[]) {
  return Math.max(
    0.66,
    ...bars.flatMap((bar) => {
      const barUnits = Math.max(
        PART_DURATION_CHART_BAR_UNITS,
        bar.parts.reduce((total, part) => total + part.chartSpanUnits, 0),
      );
      return bar.parts.map(
        ({ chartSpanUnits, identityLabel }) =>
          (Math.max(...identityLabel.split(" ").map(estimateWordWidth)) *
            barUnits) /
          chartSpanUnits,
      );
    }),
  );
}

function BandSessionView({
  activePartId,
  ariaLabel,
  bars,
  playbackActive,
  prominence,
  selectedPartId,
  onSelectPart,
}: {
  activePartId?: string;
  ariaLabel: string;
  bars: SessionChartBar[];
  playbackActive: boolean;
  prominence: "large" | "standard";
  selectedPartId?: string;
  onSelectPart?: (partId: string) => void;
}) {
  return (
    <section
      aria-label={ariaLabel}
      className={styles.bandView}
      data-prominence={prominence}
      style={
        {
          "--time-signature-digits": Math.max(
            1,
            ...bars.map(({ timeSignature }) =>
              timeSignature
                ? Math.max(
                    timeSignature.beats.length,
                    timeSignature.unit.length,
                  )
                : 1,
            ),
          ),
          ...(prominence === "large"
            ? {
                "--chart-widest-word": getWidestIdentityWord(bars),
                "--chart-widest-word-after-time-signature":
                  getWidestIdentityWord(
                    bars.filter(({ timeSignature }) => timeSignature),
                  ),
              }
            : {}),
        } as CSSProperties
      }
    >
      <ol className={styles.bandGrid}>
        {bars.map((bar) => (
          <li
            key={bar.id}
            aria-label={bar.accessibleLabel}
            className={styles.bandBar}
            data-time-signature={bar.timeSignature ? "" : undefined}
          >
            <div aria-hidden="true" className={styles.bandBarHeader}>
              <span className={styles.bandBarNumber}>{bar.label}</span>
              {bar.repeatLabel ? (
                <span className={styles.bandBarNumber}>{bar.repeatLabel}</span>
              ) : null}
            </div>
            {bar.timeSignature ? (
              <div aria-hidden="true" className={styles.bandBarTimeSignature}>
                <span>{bar.timeSignature.beats}</span>
                <span>{bar.timeSignature.unit}</span>
              </div>
            ) : null}
            <div
              className={styles.bandBarSegments}
              style={
                {
                  "--chart-unused-span": Math.max(
                    0,
                    PART_DURATION_CHART_BAR_UNITS -
                      bar.parts.reduce(
                        (total, part) => total + part.chartSpanUnits,
                        0,
                      ),
                  ),
                } as CSSProperties
              }
            >
              {bar.parts.map((part) => {
                const isActive = activePartId === part.id;
                const isSelected =
                  !playbackActive && selectedPartId === part.id;
                const content = (
                  <span className={styles.bandPartContent}>
                    <span className={styles.bandPartIdentity}>
                      {part.identityLabel}
                    </span>
                    {part.romanAnalysis ? (
                      <span className={styles.bandPartAnalysis}>
                        {part.romanAnalysis}
                      </span>
                    ) : null}
                  </span>
                );

                return onSelectPart ? (
                  <button
                    key={part.id}
                    aria-current={isActive ? "step" : undefined}
                    aria-disabled={playbackActive ? true : undefined}
                    aria-label={`${part.accessibleLabel}${isSelected ? ". Selected for playback options" : ""}${playbackActive ? ". Chart follows playback" : ""}`}
                    aria-pressed={isSelected}
                    className={styles.bandPart}
                    data-part-sequence-state={isActive ? "active" : undefined}
                    data-selected={isSelected || undefined}
                    style={
                      {
                        "--chart-span": part.chartSpanUnits,
                      } as CSSProperties
                    }
                    tabIndex={playbackActive ? -1 : undefined}
                    type="button"
                    onClick={() => {
                      if (!playbackActive) onSelectPart(part.id);
                    }}
                  >
                    {content}
                  </button>
                ) : (
                  <div
                    key={part.id}
                    aria-current={isActive ? "step" : undefined}
                    aria-label={part.accessibleLabel}
                    className={styles.bandPart}
                    data-part-sequence-state={isActive ? "active" : undefined}
                    role="group"
                    style={
                      {
                        "--chart-span": part.chartSpanUnits,
                      } as CSSProperties
                    }
                  >
                    {content}
                  </div>
                );
              })}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
