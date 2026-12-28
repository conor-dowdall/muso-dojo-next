import { OptionButton } from "@/components/ui/buttons/OptionButton";
import {
  ChartBoxContent,
  ChartBoxTitle,
} from "@/components/ui/chart-box/ChartBox";
import { type ArrangementFinish } from "./arrangementSectionPresentation";
import styles from "./ArrangementWorkspace.module.css";

/** The end of the song, selected like any Section but not counted as one. */
export function ArrangementEndingTile({
  current,
  finish,
  playbackActive,
  selected,
  summary,
  onSelect,
}: {
  current: boolean;
  finish: ArrangementFinish;
  playbackActive: boolean;
  selected: boolean;
  summary?: { lengthSeconds: number; noteLabel: string };
  onSelect: () => void;
}) {
  const label = { ending: "Ending", none: "No Ending", repeat: "Repeat" }[
    finish
  ];

  return (
    <OptionButton
      aria-current={current ? "step" : undefined}
      aria-disabled={playbackActive || undefined}
      aria-label={`After the last Section: ${label}${summary ? `, ${summary.noteLabel}, rings for ${summary.lengthSeconds} seconds` : ""}`}
      className={styles.endingTile}
      data-active={current || undefined}
      data-finish={finish}
      label={
        <>
          {summary ? (
            <ChartBoxTitle
              details={[summary.noteLabel, `${summary.lengthSeconds}s`]}
            />
          ) : null}
          <ChartBoxContent name={label} />
        </>
      }
      presentation="tile"
      selected={playbackActive ? undefined : selected}
      onClick={() => {
        if (!playbackActive) onSelect();
      }}
    />
  );
}
