import { FlagTriangleRight, Infinity } from "lucide-react";
import { OptionButton } from "@/components/ui/buttons/OptionButton";
import { type ArrangementFinish } from "./arrangementSectionPresentation";
import styles from "./ArrangementWorkspace.module.css";

/** The end of the song, selected like any Section. */
export function ArrangementEndingTile({
  current,
  finish,
  noteLabel,
  playbackActive,
  selected,
  onSelect,
}: {
  current: boolean;
  finish: ArrangementFinish;
  noteLabel?: string;
  playbackActive: boolean;
  selected: boolean;
  onSelect: () => void;
}) {
  const label = { ending: "Ending", none: "No Ending", repeat: "Repeat" }[
    finish
  ];

  return (
    <OptionButton
      aria-current={current ? "step" : undefined}
      aria-disabled={playbackActive || undefined}
      aria-label={`After the last Section: ${label}${noteLabel ? `, ${noteLabel}` : ""}`}
      className={styles.endingTile}
      data-active={current || undefined}
      label={
        <span className={styles.endingLabel}>
          {finish === "repeat" ? <Infinity /> : null}
          {finish === "ending" ? <FlagTriangleRight /> : null}
          {label}
          {noteLabel ? (
            <span className={styles.endingNote}>{noteLabel}</span>
          ) : null}
        </span>
      }
      presentation="tile"
      selected={playbackActive ? undefined : selected}
      onClick={() => {
        if (!playbackActive) onSelect();
      }}
    />
  );
}
