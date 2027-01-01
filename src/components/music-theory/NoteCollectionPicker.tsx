"use client";

import { useState } from "react";
import {
  groupedNoteCollections,
  isChordCollectionKey,
  noteCollection,
  noteCollectionGroupKeys,
  noteCollectionGroupsMetadata,
  type NoteCollectionKey,
} from "@musodojo/music-theory-data";
import { OptionButton } from "@/components/ui/buttons/OptionButton";
import { Heading } from "@/components/ui/typography/Heading";
import { SettingGroup } from "@/components/ui/setting-group/SettingGroup";
import { ChoiceSwitch } from "@/components/ui/choice-switch/ChoiceSwitch";
import { MainChordTypes, MoreChordTypes } from "./ChordTypeGrid";
import styles from "./NoteCollectionPicker.module.css";

const views = [
  { label: "Chords", value: "chords" },
  { label: "Scales", value: "scales" },
] as const;

/** The package's groups, without the chords that some of them also have. */
const scaleGroups = noteCollectionGroupKeys
  .map((groupKey) => ({
    groupKey,
    scales: (
      Object.keys(groupedNoteCollections[groupKey]) as NoteCollectionKey[]
    ).filter((key) => !isChordCollectionKey(key)),
    title: noteCollectionGroupsMetadata[groupKey].displayName,
  }))
  .filter(({ scales }) => scales.length > 0);

/** Every chord and every scale, one kind at a time. */
export function NoteCollectionPicker({
  value,
  onChange,
}: {
  value: NoteCollectionKey;
  onChange: (noteCollectionKey: NoteCollectionKey) => void;
}) {
  const [view, setView] = useState<(typeof views)[number]["value"]>(
    isChordCollectionKey(value) ? "chords" : "scales",
  );

  return (
    <div className={styles.picker}>
      <ChoiceSwitch
        ariaLabel="Chords or scales"
        value={view}
        choices={views}
        onChange={setView}
      />
      {view === "chords" ? (
        <>
          <SettingGroup label="Common">
            <MainChordTypes showIntervals value={value} onChange={onChange} />
          </SettingGroup>
          <MoreChordTypes
            headingLevel="h3"
            showIntervals
            value={value}
            onChange={onChange}
          />
        </>
      ) : (
        scaleGroups.map(({ groupKey, scales, title }) => {
          const headingId = `scales-${groupKey}`;

          return (
            <section
              key={groupKey}
              aria-labelledby={headingId}
              className={styles.group}
            >
              <Heading as="h3" id={headingId} size="xs" variant="muted">
                {title}
              </Heading>
              <div className={styles.scales}>
                {scales.map((scale) => (
                  <OptionButton
                    key={scale}
                    className={styles.scale}
                    density="compact"
                    label={noteCollection.getDisplayName(scale)}
                    labelProps={{ titleSize: "sm" }}
                    presentation="tile"
                    selected={value === scale}
                    subtitle={noteCollection.getIntervals(scale).join(" ")}
                    onClick={() => onChange(scale)}
                  />
                ))}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}
