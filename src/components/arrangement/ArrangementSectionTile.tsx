import { OptionButton } from "@/components/ui/buttons/OptionButton";
import { formatTempo } from "@/utils/formatTempo";
import { formatValueSummary } from "@/utils/valueSummary";
import { formatPass } from "./arrangementSectionPresentation";
import styles from "./ArrangementWorkspace.module.css";

/**
 * One position in the Arrangement, named by its Session. Stopped, a tile
 * selects its Section. While playing, the chart follows playback, so a tile
 * opens that Section's playback options instead of moving the selection.
 */
export function ArrangementSectionTile({
  current,
  entryIndex,
  pass,
  playCount,
  playbackActive,
  selected,
  statusLabel,
  tempoOverrideBpm,
  title,
  upcoming,
  onOpenPlayback,
  onSelect,
}: {
  current: boolean;
  entryIndex: number;
  /** Which time through, while this Section is sounding. */
  pass?: { current: number; total: number };
  playCount: number;
  playbackActive: boolean;
  selected: boolean;
  statusLabel?: string;
  /** Only a Section's own tempo is worth space here. */
  tempoOverrideBpm?: number;
  title: string;
  upcoming: boolean;
  onOpenPlayback: () => void;
  onSelect: () => void;
}) {
  const accessibleLabel = [
    `Section ${entryIndex + 1}, ${title}`,
    `plays ${playCount} ${playCount === 1 ? "time" : "times"}`,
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

  const subtitle = formatValueSummary([
    tempoOverrideBpm === undefined ? undefined : formatTempo(tempoOverrideBpm),
    statusLabel,
  ]);

  return (
    <OptionButton
      aria-current={current ? "step" : undefined}
      aria-haspopup={playbackActive ? "dialog" : undefined}
      aria-label={accessibleLabel}
      className={styles.tile}
      data-active={current || undefined}
      data-repeats={playCount > 1 || undefined}
      data-upcoming={upcoming || undefined}
      label={
        <>
          <span className={styles.tileTitle}>{title}</span>
          {playCount > 1 ? (
            <span className={styles.tilePlayCount}>
              {pass ? formatPass(pass) : `×${playCount}`}
            </span>
          ) : null}
        </>
      }
      presentation="tile"
      selected={playbackActive ? undefined : selected}
      subtitle={subtitle || undefined}
      onClick={playbackActive ? onOpenPlayback : onSelect}
    />
  );
}
