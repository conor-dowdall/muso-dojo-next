import { OptionButton } from "@/components/ui/buttons/OptionButton";
import choiceGridStyles from "@/components/ui/choice-grid/ChoiceGrid.module.css";
import { type RhythmMeter } from "@/data/rhythmPresets";
import {
  SAME_BAR_METER_LABEL,
  barMeterOptions,
  barMetersAreEqual,
  formatBarMeter,
} from "@/utils/rhythm/barMeter";
import styles from "./BarMeterPicker.module.css";

/** Chooses a time signature, or for one bar, the same one as its Session. */
export function BarMeterPicker({
  ariaLabel,
  offersSame = true,
  isAvailable = () => true,
  value,
  onChange,
}: {
  ariaLabel: string;
  /** Offers the Session's time signature, for a bar that can follow it. */
  offersSame?: boolean;
  isAvailable?: (meter: RhythmMeter | undefined) => boolean;
  value: RhythmMeter | undefined;
  onChange: (meter: RhythmMeter | undefined) => void;
}) {
  return (
    <div aria-label={ariaLabel} className={styles.picker} role="group">
      {offersSame ? (
        <OptionButton
          className={`${choiceGridStyles.tokenChoice} ${styles.choice} ${styles.sameChoice}`}
          disabled={!isAvailable(undefined)}
          density="compact"
          label={SAME_BAR_METER_LABEL}
          presentation="tile"
          selected={value === undefined}
          onClick={() => onChange(undefined)}
        />
      ) : null}
      {barMeterOptions.map((meter) => (
        <OptionButton
          key={formatBarMeter(meter)}
          className={`${choiceGridStyles.tokenChoice} ${styles.choice}`}
          disabled={!isAvailable(meter)}
          density="compact"
          label={formatBarMeter(meter)}
          presentation="tile"
          selected={barMetersAreEqual(value, meter)}
          onClick={() => onChange(meter)}
        />
      ))}
    </div>
  );
}
