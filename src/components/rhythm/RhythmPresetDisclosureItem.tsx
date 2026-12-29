import { type ReactNode } from "react";
import {
  DisclosureList,
  DisclosureListChoice,
  DisclosureListItem,
} from "@/components/ui/disclosure-list/DisclosureList";
import { type RhythmRecipe } from "@/utils/rhythm/rhythmConfig";
import {
  getRhythmStarterChoiceForRecipe,
  getRhythmStarterRecipe,
  getRhythmStarterSummary,
  rhythmStarterChoices,
} from "./rhythmRecipeControls";

interface RhythmPresetDisclosureItemProps {
  icon?: ReactNode;
  isOpen: boolean;
  onChange: (recipe: RhythmRecipe) => void;
  onClose: () => void;
  onToggle: () => void;
  recipe: RhythmRecipe;
}

/** A shared recipe-template picker for Rhythm creation and local editing. */
export function RhythmPresetDisclosureItem({
  icon,
  isOpen,
  onChange,
  onClose,
  onToggle,
  recipe,
}: RhythmPresetDisclosureItemProps) {
  const selectedPreset = getRhythmStarterChoiceForRecipe(recipe);
  const presetLabel = selectedPreset?.label ?? "Custom";

  return (
    <DisclosureListItem
      ariaLabel={`Rhythm preset. Current: ${presetLabel}`}
      icon={icon}
      isOpen={isOpen}
      label="Preset"
      panelVariant="menu"
      preview={presetLabel}
      onToggle={onToggle}
    >
      <DisclosureList density="compact">
        {rhythmStarterChoices.map((choice) => (
          <DisclosureListChoice
            key={choice.id}
            aria-label={`Use ${choice.label} rhythm preset`}
            label={choice.label}
            selected={selectedPreset?.id === choice.id}
            subtitle={getRhythmStarterSummary(choice.id)}
            onClick={() => {
              onChange(getRhythmStarterRecipe(choice.id));
              onClose();
            }}
          />
        ))}
      </DisclosureList>
    </DisclosureListItem>
  );
}
