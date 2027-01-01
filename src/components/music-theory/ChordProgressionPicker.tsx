"use client";

import {
  chordProgressionCategoryGroups,
  chordProgressionDefinitions,
} from "@musodojo/music-theory-data";
import { Heading } from "@/components/ui/typography/Heading";
import {
  DisclosureList,
  DisclosureListChoice,
  DisclosureListGroup,
  DisclosureListItem,
  useDisclosureList,
} from "@/components/ui/disclosure-list/DisclosureList";
import { type SelectableOverflowRowProps } from "@/components/ui/selectable-overflow-row";
import { type ChordProgressionSelection } from "@/types/custom-chord-progression";
import { getBuiltInProgressionSubtitle } from "@/utils/music-theory/chordProgressions";
import { CustomChordProgressionList } from "./CustomChordProgressionList";
import styles from "./ChordProgressionPicker.module.css";

/**
 * A new progression to write, the musician's own, then the built-in ones, for
 * any dialog that asks for a progression. Their chords are Roman numerals, as a
 * progression has no key until it is used.
 */
export function ChordProgressionPicker({
  selectedPreviewKind = "selected",
  selectedSelectBehavior,
  value,
  onChange,
  onDeleteSelected,
}: {
  /** "Current" where it already plays, and "selected" until it is added. */
  selectedPreviewKind?: SelectableOverflowRowProps["selectedPreviewKind"];
  selectedSelectBehavior?: SelectableOverflowRowProps["selectedSelectBehavior"];
  value?: ChordProgressionSelection;
  onChange: (selection: ChordProgressionSelection) => void;
  onDeleteSelected?: () => void;
}) {
  const category = useDisclosureList<string>();
  const selectedKey =
    value?.kind === "built-in" ? value.progressionKey : undefined;

  return (
    <DisclosureList grouped>
      <DisclosureListGroup>
        <Heading as="h3" size="xs" variant="muted">
          My Progressions
        </Heading>
        <CustomChordProgressionList
          grouped={false}
          selectedId={
            value?.kind === "custom" ? value.progressionId : undefined
          }
          selectedPreviewKind={selectedPreviewKind}
          selectedSelectBehavior={selectedSelectBehavior}
          onDeleteSelected={onDeleteSelected}
          onSelect={({ id }) => onChange({ kind: "custom", progressionId: id })}
        />
      </DisclosureListGroup>
      <DisclosureListGroup>
        <Heading as="h3" size="xs" variant="muted">
          Built-In Progressions
        </Heading>
        {chordProgressionCategoryGroups.map((group) => {
          const selectedTitle =
            selectedKey && group.progressionKeys.includes(selectedKey)
              ? chordProgressionDefinitions[selectedKey].name
              : undefined;

          return (
            <DisclosureListItem
              key={group.category}
              ariaLabel={`${group.name}${selectedTitle ? `, ${selectedTitle} selected` : ""}`}
              isOpen={category.openChoice === group.category}
              keepMounted
              label={group.name}
              panelVariant="menu"
              selected={selectedTitle !== undefined}
              subtitle={selectedTitle}
              onToggle={() => category.toggleChoice(group.category)}
            >
              <DisclosureList>
                {group.progressionKeys.map((progressionKey) => {
                  const subtitle =
                    getBuiltInProgressionSubtitle(progressionKey);

                  return (
                    <DisclosureListChoice
                      key={progressionKey}
                      label={chordProgressionDefinitions[progressionKey].name}
                      selected={selectedKey === progressionKey}
                      selectedPreviewKind={selectedPreviewKind}
                      subtitle={
                        subtitle ? (
                          <span className={styles.chordSubtitle}>
                            {subtitle}
                          </span>
                        ) : undefined
                      }
                      onClick={() => {
                        category.closeAll();
                        onChange({ kind: "built-in", progressionKey });
                      }}
                    />
                  );
                })}
              </DisclosureList>
            </DisclosureListItem>
          );
        })}
      </DisclosureListGroup>
    </DisclosureList>
  );
}
