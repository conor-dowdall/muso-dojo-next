import { Button } from "@/components/ui/buttons/Button";
import {
  type ArrangementConfig,
  type ArrangementEntryConfig,
} from "@/types/arrangement";
import { getArrangementEntryPlayback } from "@/utils/arrangement/arrangementPlayback";
import { formatBarMeter } from "@/utils/rhythm/barMeter";
import styles from "./ArrangementSettingsButton.module.css";

/**
 * The key and time signature in force, as the chart shows them. As with a
 * Section's tempo, anything it takes from the song is faint.
 */
export function ArrangementSettingsButton({
  arrangement,
  disabled,
  section,
  onOpen,
}: {
  arrangement: ArrangementConfig;
  disabled?: boolean;
  section?: { entry: ArrangementEntryConfig; label: string };
  onOpen: () => void;
}) {
  const entry = section?.entry;
  const { key, meter } = entry
    ? getArrangementEntryPlayback(arrangement, entry)
    : arrangement;
  const values = [
    { isInherited: entry && !entry.keyOverride, name: "Key", value: key },
    {
      isInherited: entry && !entry.meterOverride,
      name: "Time signature",
      value: formatBarMeter(meter),
    },
  ];
  const description = values
    .map(
      ({ isInherited, name, value }) =>
        `${name}: ${value}${section ? (isInherited ? ", from the Arrangement" : ", its own") : ""}`,
    )
    .join(". ");

  return (
    <Button
      aria-haspopup="dialog"
      aria-label={`Settings for ${section?.label ?? "Arrangement"}. ${description}`}
      className={styles.button}
      density="compact"
      disabled={disabled}
      label={
        <span className={styles.values}>
          {values.map(({ isInherited, name, value }) => (
            <span key={name} data-inherited={isInherited || undefined}>
              {value}
            </span>
          ))}
        </span>
      }
      size="lg"
      onClick={onOpen}
    />
  );
}
