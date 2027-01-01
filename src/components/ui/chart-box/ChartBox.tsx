import { type ReactNode } from "react";
import styles from "./ChartBox.module.css";

/**
 * The box that charts a song, whether it holds a Section or a single bar.
 *
 * Its title, in the top left, counts the box in faint text, then notes in
 * darker text only what changes there: how it goes, then how often. The name
 * sits at the exact centre, with an optional faint subtitle beneath it.
 *
 * The box around them needs `position: relative`.
 */
export function ChartBoxTitle({
  details,
  number,
}: {
  details: readonly (string | undefined)[];
  /** Left out for a box that is not one of the counted ones. */
  number?: string;
}) {
  return (
    <span aria-hidden="true" className={styles.title}>
      {number === undefined ? null : <span>{number}</span>}
      {details
        .filter((detail) => detail !== undefined)
        .map((detail) => (
          <span key={detail} className={styles.detail}>
            {detail}
          </span>
        ))}
    </span>
  );
}

export function ChartBoxContent({
  name,
  subtitle,
}: {
  name: ReactNode;
  subtitle?: ReactNode;
}) {
  return (
    <span className={styles.content}>
      <span className={styles.name}>{name}</span>
      {subtitle ? <span className={styles.subtitle}>{subtitle}</span> : null}
    </span>
  );
}

export { styles as chartBoxStyles };
