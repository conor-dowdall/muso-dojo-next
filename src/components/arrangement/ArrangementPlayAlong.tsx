import { Infinity, Square } from "lucide-react";
import { IconButton } from "@/components/ui/buttons/IconButton";
import { formatTempo } from "@/utils/formatTempo";
import styles from "./ArrangementWorkspace.module.css";

/**
 * What a player needs at a glance: the Section on the chart, and which pass.
 * It replaces the editing controls during playback and stays in view. What
 * comes next is already told by the tiles above it.
 */
export function ArrangementPlayAlong({
  detail,
  isLooping,
  isUpcoming,
  pass,
  showStop,
  tempoOverrideBpm,
  title,
  onStop,
}: {
  /** A few characters worth reading with the title, such as a note. */
  detail?: string;
  /** Going round this Section until told otherwise. */
  isLooping: boolean;
  /** The chart has turned early to a Section that is about to start. */
  isUpcoming: boolean;
  pass?: { current: number; total: number };
  /** For when the top bar, and its Stop, have scrolled away. */
  showStop: boolean;
  /** Shown when this Section departs from the Arrangement's tempo. */
  tempoOverrideBpm?: number;
  title: string;
  onStop: () => void;
}) {
  const accessibleLabel = [
    title,
    detail,
    pass ? `Play ${pass.current} of ${pass.total}` : undefined,
    isLooping ? "Looping" : undefined,
    tempoOverrideBpm === undefined ? undefined : formatTempo(tempoOverrideBpm),
  ]
    .filter((value) => value !== undefined)
    .join(". ");

  return (
    <div
      aria-label="Now playing"
      className={styles.playAlong}
      data-upcoming={isUpcoming || undefined}
      role="group"
    >
      <output
        aria-label={accessibleLabel}
        aria-live="polite"
        className={styles.nowPlaying}
      >
        <span aria-hidden="true" className={styles.nowTitle}>
          {title}
        </span>
        {detail ? (
          <span aria-hidden="true" className={styles.nowPass}>
            {detail}
          </span>
        ) : null}
        {pass ? (
          <span aria-hidden="true" className={styles.nowPass}>
            {pass.current}
            <span className={styles.nowPassOf}>of</span>
            {pass.total}
          </span>
        ) : null}
        {isLooping ? (
          <Infinity aria-hidden="true" className={styles.nowLoop} />
        ) : null}
        {tempoOverrideBpm === undefined ? null : (
          <span aria-hidden="true" className={styles.nowTempo}>
            {formatTempo(tempoOverrideBpm)}
          </span>
        )}
      </output>
      {showStop ? (
        <IconButton
          aria-label="Stop"
          icon={<Square />}
          shouldYield={false}
          size="lg"
          onClick={onStop}
        />
      ) : null}
    </div>
  );
}
