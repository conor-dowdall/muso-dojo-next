import { type ReactNode } from "react";
import {
  DisclosureList,
  DisclosureListChoice,
  DisclosureListItem,
} from "@/components/ui/disclosure-list/DisclosureList";
import {
  backingNotesPatterns,
  getBackingNotesPatternLabel,
  type BackingNotesPattern,
} from "@/utils/music-part/backingNotesPattern";

/** When Backing Notes play: in a Session, a Part, a Section or a whole song. */
export function BackingNotesPatternDisclosureItem({
  disabled,
  follow,
  icon,
  isOpen,
  label = "Backing Notes Pattern",
  pattern,
  subtitle,
  onChange,
  onToggle,
}: {
  disabled?: boolean;
  /** Where the pattern can come from somewhere else instead. */
  follow?: { choice: ReactNode; isOn: boolean };
  icon?: ReactNode;
  isOpen: boolean;
  label?: string;
  /** The one in force, whether or not it was chosen here. */
  pattern: BackingNotesPattern;
  subtitle?: string;
  onChange: (pattern: BackingNotesPattern) => void;
  onToggle: () => void;
}) {
  const preview = getBackingNotesPatternLabel(pattern);

  return (
    <DisclosureListItem
      ariaLabel={`${label}. Current: ${preview}.${subtitle ? ` ${subtitle}` : ""}`}
      disabled={disabled}
      icon={icon}
      isOpen={disabled ? false : isOpen}
      label={label}
      panelVariant="menu"
      preview={preview}
      subtitle={subtitle}
      onToggle={onToggle}
    >
      <DisclosureList density="compact">
        {follow?.choice}
        {backingNotesPatterns.map(({ description, id, label: name }) => (
          <DisclosureListChoice
            key={id}
            label={name}
            selected={!follow?.isOn && id === pattern}
            selectedPreviewKind="current"
            subtitle={description}
            onClick={() => onChange(id)}
          />
        ))}
      </DisclosureList>
    </DisclosureListItem>
  );
}
