import { type ReactNode } from "react";
import { OptionButton } from "@/components/ui/buttons/OptionButton";
import { ChoiceGrid } from "@/components/ui/choice-grid/ChoiceGrid";
import choiceGridStyles from "@/components/ui/choice-grid/ChoiceGrid.module.css";
import { SettingGroup } from "@/components/ui/setting-group/SettingGroup";
import {
  backingNotesPatterns,
  type BackingNotesPattern,
} from "@/utils/music-part/backingNotesPattern";

/** When Backing Notes play. */
export function BackingNotesPatternPicker({
  actions,
  isInherited,
  pattern,
  onChange,
}: {
  actions?: ReactNode;
  /** Marked faintly while the pattern comes from somewhere else. */
  isInherited: boolean;
  pattern: BackingNotesPattern;
  onChange: (pattern: BackingNotesPattern) => void;
}) {
  return (
    <SettingGroup
      actions={actions}
      label="Backing Notes"
      note={backingNotesPatterns.find(({ id }) => id === pattern)?.description}
    >
      <ChoiceGrid ariaLabel="Backing Notes" columns={3}>
        {backingNotesPatterns.map(({ id, label }) => (
          <OptionButton
            key={id}
            className={`${choiceGridStyles.tokenChoice} ${choiceGridStyles.wrappingTokenChoice}`}
            data-inherited={isInherited && id === pattern ? true : undefined}
            density="compact"
            label={label}
            presentation="tile"
            selected={!isInherited && id === pattern}
            onClick={() => onChange(id)}
          />
        ))}
      </ChoiceGrid>
    </SettingGroup>
  );
}
