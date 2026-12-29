import { getBandRhythmName } from "@/components/session/backingBandSummaries";
import { Button } from "@/components/ui/buttons/Button";
import {
  type ArrangementConfig,
  type ArrangementEntryConfig,
} from "@/types/arrangement";
import { getArrangementEntryPlayback } from "@/utils/arrangement/arrangementPlayback";
import { formatBarMeter } from "@/utils/rhythm/barMeter";
import styles from "./ArrangementSettingsButton.module.css";

/**
 * The key and time signature in force, and the rhythm where there is room for
 * it. As with a Section's tempo, anything it takes from the song is faint.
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
  const { key, meter, rhythm } = entry
    ? getArrangementEntryPlayback(arrangement, entry)
    : arrangement;
  const values = [
    { isInherited: entry && !entry.keyOverride, name: "Key", value: key },
    {
      isInherited: entry && !entry.meterOverride,
      name: "Time signature",
      value: formatBarMeter(meter),
    },
    {
      isInherited: entry && !entry.rhythmOverride,
      name: "Rhythm",
      value: getBandRhythmName(rhythm),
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
          {values
            .filter(
              ({ isInherited, name }) => name !== "Rhythm" || !isInherited,
            )
            .map(({ isInherited, name, value }) => (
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
