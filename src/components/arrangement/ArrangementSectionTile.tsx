import { OptionButton } from "@/components/ui/buttons/OptionButton";
import {
  ChartBoxContent,
  ChartBoxTitle,
} from "@/components/ui/chart-box/ChartBox";
import { type ArrangementEntryConfig } from "@/types/arrangement";
import { formatBarMeter } from "@/utils/rhythm/barMeter";
import { formatTempo } from "@/utils/formatTempo";
import styles from "./ArrangementWorkspace.module.css";

/**
 * One position in the Arrangement, named by its Session. Stopped, a tile
 * selects its Section. While playing, the chart follows playback, so a tile
 * opens that Section's playback options instead of moving the selection.
 */
export function ArrangementSectionTile({
  current,
  entry,
  entryIndex,
  pass,
  playbackActive,
  selected,
  statusLabel,
  title,
  upcoming,
  onOpenPlayback,
  onSelect,
}: {
  current: boolean;
  entry: ArrangementEntryConfig;
  entryIndex: number;
  /** Which time through, while this Section is sounding. */
  pass?: { current: number; total: number };
  playbackActive: boolean;
  selected: boolean;
  statusLabel?: string;
  title: string;
  upcoming: boolean;
  onOpenPlayback: () => void;
  onSelect: () => void;
}) {
  const { keyOverride, meterOverride, playCount, rhythmOverride } = entry;
  const { backingNotesPatternOverride, tempoOverrideBpm } = entry;
  const accessibleLabel = [
    `Section ${entryIndex + 1}, ${title}`,
    `plays ${playCount} ${playCount === 1 ? "time" : "times"}`,
    keyOverride ? `in ${keyOverride}` : undefined,
    meterOverride ? `in ${formatBarMeter(meterOverride)}` : undefined,
    rhythmOverride ? "with its own rhythm" : undefined,
    backingNotesPatternOverride
      ? "with its own Backing Notes pattern"
      : undefined,
    tempoOverrideBpm === undefined
      ? undefined
      : `at ${formatTempo(tempoOverrideBpm)}`,
    statusLabel ? `Session ${statusLabel.toLowerCase()}` : undefined,
    current ? "currently playing" : undefined,
    pass ? `play ${pass.current} of ${pass.total}` : undefined,
    upcoming ? "up next chart displayed" : undefined,
    playbackActive ? "opens playback options" : undefined,
  ]
    .filter((value) => value !== undefined)
    .join(", ");

  return (
    <OptionButton
      aria-current={current ? "step" : undefined}
      aria-haspopup={playbackActive ? "dialog" : undefined}
      aria-label={accessibleLabel}
      className={styles.tile}
      data-active={current || undefined}
      data-upcoming={upcoming || undefined}
      label={
        <>
          <ChartBoxTitle
            details={[
              keyOverride,
              meterOverride && formatBarMeter(meterOverride),
              rhythmOverride && "Rhythm",
              backingNotesPatternOverride && "Backing Notes",
              tempoOverrideBpm === undefined
                ? undefined
                : formatTempo(tempoOverrideBpm),
              playCount > 1 ? `×${playCount}` : undefined,
            ]}
            number={String(entryIndex + 1)}
          />
          <ChartBoxContent
            name={<span className={styles.tileTitle}>{title}</span>}
            subtitle={statusLabel}
          />
        </>
      }
      presentation="tile"
      selected={playbackActive ? undefined : selected}
      onClick={playbackActive ? onOpenPlayback : onSelect}
    />
  );
}
