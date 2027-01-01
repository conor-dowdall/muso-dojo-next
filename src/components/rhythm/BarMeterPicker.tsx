import { OptionButton } from "@/components/ui/buttons/OptionButton";
import { ChoiceGrid } from "@/components/ui/choice-grid/ChoiceGrid";
import choiceGridStyles from "@/components/ui/choice-grid/ChoiceGrid.module.css";
import { type RhythmMeter } from "@/data/rhythmPresets";
import {
  barMeterOptions,
  barMetersAreEqual,
  formatBarMeter,
} from "@/utils/rhythm/barMeter";

/** Quarter-note time signatures sit above their eighth-note partners. */
export function BarMeterPicker({
  ariaLabel,
  inheritedValue,
  isAvailable = () => true,
  value,
  onChange,
}: {
  ariaLabel: string;
  /** Marked faintly while the time signature comes from somewhere else. */
  inheritedValue?: RhythmMeter;
  isAvailable?: (meter: RhythmMeter) => boolean;
  value: RhythmMeter | undefined;
  onChange: (meter: RhythmMeter) => void;
}) {
  return (
    <ChoiceGrid ariaLabel={ariaLabel} columns={barMeterOptions.length / 2}>
      {barMeterOptions.map((meter) => (
        <OptionButton
          key={formatBarMeter(meter)}
          className={`${choiceGridStyles.tokenChoice} ${choiceGridStyles.narrowTokenChoice}`}
          data-inherited={
            barMetersAreEqual(inheritedValue, meter) ? true : undefined
          }
          disabled={!isAvailable(meter)}
          density="compact"
          label={formatBarMeter(meter)}
          presentation="tile"
          selected={barMetersAreEqual(value, meter)}
          onClick={() => onChange(meter)}
        />
      ))}
    </ChoiceGrid>
  );
}
