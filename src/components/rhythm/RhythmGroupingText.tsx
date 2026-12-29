import styles from "./RhythmGroupingText.module.css";

/** Three groups fit on one line. Longer ones continue on a second. */
const GROUPS_PER_LINE = 3;

export function RhythmGroupingText({ label }: { label: string }) {
  const groups = label.split("+");
  if (groups.length <= GROUPS_PER_LINE) return label;

  const firstLine = Math.ceil(groups.length / 2);
  return (
    <span className={styles.lines}>
      <span>{groups.slice(0, firstLine).join("+")}</span>
      <span>+{groups.slice(firstLine).join("+")}</span>
    </span>
  );
}
