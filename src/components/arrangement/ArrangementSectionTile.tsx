import { OptionButton } from "@/components/ui/buttons/OptionButton";
import styles from "./ArrangementUnifiedWorkspace.module.css";

/**
 * One position in the Arrangement, named by its Session. Stopped, a tile
 * selects its Section. While playing, the chart follows playback, so a tile
 * opens that Section's playback options instead of moving the selection.
 */
export function ArrangementSectionTile({
  current,
  entryIndex,
  playCount,
  playbackActive,
  selected,
  statusLabel,
  title,
  upcoming,
  onOpenPlayback,
  onSelect,
}: {
  current: boolean;
  entryIndex: number;
  playCount: number;
  playbackActive: boolean;
  selected: boolean;
  statusLabel?: string;
  title: string;
  upcoming: boolean;
  onOpenPlayback: () => void;
  onSelect: () => void;
}) {
  const accessibleLabel = [
    `Section ${entryIndex + 1}, ${title}`,
    `plays ${playCount} ${playCount === 1 ? "time" : "times"}`,
    statusLabel ? `Session ${statusLabel.toLowerCase()}` : undefined,
    current ? "currently playing" : undefined,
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
      data-repeats={playCount > 1 || undefined}
      data-upcoming={upcoming || undefined}
      label={
        <>
          <span className={styles.tileTitle}>{title}</span>
          {playCount > 1 ? (
            <span className={styles.tilePlayCount}>×{playCount}</span>
          ) : null}
        </>
      }
      presentation="tile"
      selected={playbackActive ? undefined : selected}
      subtitle={statusLabel}
      onClick={playbackActive ? onOpenPlayback : onSelect}
    />
  );
}
