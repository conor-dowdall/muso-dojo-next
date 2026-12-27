"use client";

import { partSequenceCoordinator } from "@/audio";
import { Button } from "@/components/ui/buttons/Button";
import { NumericStepper } from "@/components/ui/numeric-stepper/NumericStepper";
import { Heading } from "@/components/ui/typography/Heading";
import { TransportRow } from "@/components/transport/TransportRow";
import { useArrangementEntryLoopTransport } from "@/hooks/audio/useArrangementEntryLoopTransport";
import { useArrangementPlayFromEntryTransport } from "@/hooks/audio/useArrangementPlayFromEntryTransport";
import {
  MAX_ARRANGEMENT_ENTRY_PLAY_COUNT,
  MIN_ARRANGEMENT_ENTRY_PLAY_COUNT,
  type ArrangementConfig,
  type ArrangementEntryConfig,
} from "@/types/arrangement";
import { formatTempo } from "@/utils/formatTempo";
import { formatPass } from "./arrangementSectionPresentation";

/**
 * The selected Section, with the same controls as the Arrangement above it.
 * Play starts here and carries on; with Loop on, it stays in this Section.
 *
 * While the song plays, this names the Section on the chart. Every control
 * keeps its place: Play becomes Stop, the play count shows the current pass,
 * and edits, which would interrupt the music, are unavailable until it stops.
 */
export function ArrangementSectionBar({
  arrangement,
  entry,
  entryIndex,
  isLoopOn,
  isPlaying,
  isUpcoming,
  pass,
  statusLabel,
  title,
  onChangeSession,
  onLoopToggle,
  onOpenMenu,
  onOpenTempo,
  onPlayCountChange,
}: {
  arrangement: ArrangementConfig;
  entry: ArrangementEntryConfig;
  entryIndex: number;
  isLoopOn: boolean;
  /** Anything in this Arrangement is playing, wherever it was started. */
  isPlaying: boolean;
  /** The chart has turned early to a Section that is about to start. */
  isUpcoming: boolean;
  pass?: { current: number; total: number };
  statusLabel?: string;
  title: string;
  onChangeSession: () => void;
  onLoopToggle: () => void;
  onOpenMenu: () => void;
  onOpenTempo: () => void;
  onPlayCountChange: (playCount: number) => void;
}) {
  const playFromHere = useArrangementPlayFromEntryTransport(
    arrangement.id,
    entry.id,
  );
  const loopSection = useArrangementEntryLoopTransport(
    arrangement.id,
    entry.id,
  );
  const transport = isLoopOn ? loopSection : playFromHere;
  const sectionLabel = `Section ${entryIndex + 1}`;
  const isTempoInherited = entry.tempoOverrideBpm === undefined;
  const tempoBpm = entry.tempoOverrideBpm ?? arrangement.tempoBpm;
  const statusDescription =
    statusLabel === "Changed"
      ? " Session changed since it was added."
      : statusLabel === "Unavailable"
        ? " Session unavailable."
        : "";

  return (
    <TransportRow
      actionsLabel="Section actions"
      loop={{
        disabled: isPlaying,
        isOn: isLoopOn,
        label: "Loop Section",
        onToggle: onLoopToggle,
      }}
      menu={{
        disabled: isPlaying,
        label: `${sectionLabel} menu`,
        onOpen: onOpenMenu,
      }}
      play={{
        disabled: !isPlaying && !transport.canPlay,
        isPlaying,
        label: isPlaying
          ? "Stop"
          : isLoopOn
            ? `Play ${sectionLabel} in a loop`
            : `Play from ${sectionLabel}`,
        onToggle: isPlaying
          ? () => partSequenceCoordinator.stop()
          : transport.togglePlayback,
      }}
      tempo={{
        bpm: tempoBpm,
        disabled: isPlaying,
        isInherited: isTempoInherited,
        label: `Set tempo for ${sectionLabel}. Current tempo: ${formatTempo(tempoBpm)}, ${isTempoInherited ? "from the Arrangement" : "its own"}`,
        onOpen: onOpenTempo,
      }}
      title={
        <Heading
          aria-live={isPlaying ? "polite" : undefined}
          as="h2"
          data-upcoming={isUpcoming || undefined}
        >
          {title}
        </Heading>
      }
    >
      <Button
        aria-haspopup="dialog"
        aria-label={`Change Session for ${sectionLabel}. Current: ${title}.${statusDescription}`}
        density="compact"
        disabled={isPlaying}
        label="Change Session"
        size="lg"
        onClick={onChangeSession}
      />
      <NumericStepper
        aria-label={`Plays for ${sectionLabel}`}
        disabled={isPlaying}
        formatValue={(value) => (pass ? formatPass(pass) : `×${value}`)}
        max={MAX_ARRANGEMENT_ENTRY_PLAY_COUNT}
        min={MIN_ARRANGEMENT_ENTRY_PLAY_COUNT}
        value={entry.playCount}
        valueWidth="compact"
        onChange={onPlayCountChange}
      />
    </TransportRow>
  );
}
