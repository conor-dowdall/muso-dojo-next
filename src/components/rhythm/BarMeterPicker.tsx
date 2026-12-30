import { OptionButton } from "@/components/ui/buttons/OptionButton";
import choiceGridStyles from "@/components/ui/choice-grid/ChoiceGrid.module.css";
import { type RhythmMeter } from "@/data/rhythmPresets";
import {
  barMeterOptions,
  barMetersAreEqual,
  formatBarMeter,
} from "@/utils/rhythm/barMeter";
import styles from "./BarMeterPicker.module.css";

export function BarMeterPicker({
  ariaLabel,
  isAvailable = () => true,
  value,
  onChange,
}: {
  ariaLabel: string;
  isAvailable?: (meter: RhythmMeter) => boolean;
  value: RhythmMeter | undefined;
  onChange: (meter: RhythmMeter) => void;
}) {
  return (
    <div aria-label={ariaLabel} className={styles.picker} role="group">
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
