import { Square } from "lucide-react";
import { IconButton } from "@/components/ui/buttons/IconButton";
import styles from "./ArrangementUnifiedWorkspace.module.css";

/**
 * What a player needs at a glance: the Section on the chart, and which pass.
 * It replaces the editing controls during playback and stays in view. What
 * comes next is already told by the tiles above it.
 */
export function ArrangementPlayAlong({
  isUpcoming,
  pass,
  title,
  onStop,
}: {
  /** The chart has turned early to a Section that is about to start. */
  isUpcoming: boolean;
  pass?: { current: number; total: number };
  title: string;
  onStop: () => void;
}) {
  return (
    <div
      aria-label="Now playing"
      className={styles.playAlong}
      data-upcoming={isUpcoming || undefined}
      role="group"
    >
      <output
        aria-label={
          pass ? `${title}. Play ${pass.current} of ${pass.total}` : title
        }
        aria-live="polite"
        className={styles.nowPlaying}
      >
        <span aria-hidden="true" className={styles.nowTitle}>
          {title}
        </span>
        {pass ? (
          <span aria-hidden="true" className={styles.nowPass}>
            {pass.current}
            <span className={styles.nowPassOf}>of</span>
            {pass.total}
          </span>
        ) : null}
      </output>
      <IconButton
        aria-label="Stop"
        icon={<Square />}
        shouldYield={false}
        size="lg"
        onClick={onStop}
      />
    </div>
  );
}
