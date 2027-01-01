import { type CSSProperties, type ReactNode } from "react";
import styles from "./ChoiceGrid.module.css";

/** Equal columns across the whole width, so stacked grids share their edges. */
export function ChoiceGrid({
  ariaLabel,
  children,
  columns,
}: {
  ariaLabel: string;
  children: ReactNode;
  columns: number;
}) {
  return (
    <div
      aria-label={ariaLabel}
      className={styles.columnGrid}
      role="group"
      style={
        {
          "--choice-columns": columns,
        } as CSSProperties
      }
    >
      {children}
    </div>
  );
}
