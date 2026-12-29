import { type ReactNode } from "react";
import {
  DisclosureList,
  DisclosureListChoice,
  DisclosureListItem,
} from "@/components/ui/disclosure-list/DisclosureList";
import { type RhythmRecipe } from "@/utils/rhythm/rhythmConfig";
import { formatValueSummary } from "@/utils/valueSummary";
import {
  getRhythmBeatsLabel,
  getRhythmStarterChoiceForRecipe,
  getRhythmStarterRecipe,
  getRhythmStarterSummary,
  rhythmMeterStarterChoices,
  rhythmStarterChoices,
} from "./rhythmRecipeControls";

interface RhythmPresetDisclosureItemProps {
  disabled?: boolean;
  icon?: ReactNode;
  isOpen: boolean;
  /** A drum module's own number of beats. */
  beats?: number;
  /** Offers presets that set the number of beats too. */
  canSetBeats?: boolean;
  /** Beats are given only by a preset that sets them. */
  onChange: (recipe: RhythmRecipe, beats?: number) => void;
  onClose: () => void;
  onToggle: () => void;
  recipe: RhythmRecipe;
}

/** A shared recipe-template picker for Rhythm creation and local editing. */
export function RhythmPresetDisclosureItem({
  beats,
  canSetBeats = false,
  disabled,
  icon,
  isOpen,
  onChange,
  onClose,
  onToggle,
  recipe,
}: RhythmPresetDisclosureItemProps) {
  const feelPreset = getRhythmStarterChoiceForRecipe(recipe);
  const presets = [
    ...rhythmStarterChoices,
    ...(canSetBeats ? rhythmMeterStarterChoices : []),
  ];
  const selectedPreset =
    presets.find(
      (preset) =>
        "beats" in preset &&
        preset.beats === beats &&
        preset.id === feelPreset?.id,
    ) ?? feelPreset;
  const presetLabel = selectedPreset?.label ?? "Custom";

  return (
    <DisclosureListItem
      ariaLabel={`Rhythm preset. Current: ${presetLabel}`}
      disabled={disabled}
      icon={icon}
      isOpen={isOpen}
      label="Preset"
      panelVariant="menu"
      preview={presetLabel}
      onToggle={onToggle}
    >
      <DisclosureList density="compact">
        {presets.map((preset) => {
          const presetBeats = "beats" in preset ? preset.beats : undefined;

          return (
            <DisclosureListChoice
              key={preset.label}
              aria-label={`Use ${preset.label} rhythm preset`}
              label={preset.label}
              selected={selectedPreset?.label === preset.label}
              subtitle={formatValueSummary([
                presetBeats === undefined
                  ? undefined
                  : getRhythmBeatsLabel(presetBeats),
                getRhythmStarterSummary(preset.id),
              ])}
              onClick={() => {
                onChange(getRhythmStarterRecipe(preset.id), presetBeats);
                onClose();
              }}
            />
          );
        })}
      </DisclosureList>
    </DisclosureListItem>
  );
}
