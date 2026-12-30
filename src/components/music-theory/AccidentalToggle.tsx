import { Button } from "@/components/ui/buttons/Button";
import styles from "./AccidentalToggle.module.css";

export type Accidental = "flat" | "sharp";

const accidentals = [
  { ariaLabel: "Use flats", symbol: "♭", value: "flat" },
  { ariaLabel: "Use sharps", symbol: "♯", value: "sharp" },
] as const satisfies readonly {
  ariaLabel: string;
  symbol: string;
  value: Accidental;
}[];

/** Two halves of one small control, since only the spelling changes. */
export function AccidentalToggle({
  value,
  onChange,
}: {
  value: Accidental;
  onChange: (value: Accidental) => void;
}) {
  return (
    <span
      aria-label="Flats or sharps"
      className={styles.toggle}
      data-value={value}
      role="group"
    >
      {accidentals.map((accidental) => (
        <Button
          key={accidental.value}
          aria-label={accidental.ariaLabel}
          className={styles.half}
          label={accidental.symbol}
          labelProps={{ titleSize: "xl" }}
          selected={value === accidental.value}
          size="sm"
          variant="ghost"
          onClick={() => onChange(accidental.value)}
        />
      ))}
    </span>
  );
}
