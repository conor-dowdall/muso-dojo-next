import { Button } from "@/components/ui/buttons/Button";
import styles from "./ChoiceSwitch.module.css";

/**
 * One of two: joined halves, both always in view. For an either-or that will
 * only ever have two short answers. Longer lists, and rows among other rows,
 * belong in a DisclosureList.
 */
export function ChoiceSwitch<Value extends string>({
  ariaLabel,
  choices,
  value,
  onChange,
}: {
  ariaLabel: string;
  choices: readonly [
    { label: string; value: Value },
    { label: string; value: Value },
  ];
  value: Value;
  onChange: (value: Value) => void;
}) {
  return (
    <div aria-label={ariaLabel} className={styles.switch} role="group">
      {choices.map((choice) => (
        <Button
          key={choice.value}
          className={styles.half}
          label={choice.label}
          selected={choice.value === value}
          size="sm"
          variant="ghost"
          onClick={() => onChange(choice.value)}
        />
      ))}
    </div>
  );
}
