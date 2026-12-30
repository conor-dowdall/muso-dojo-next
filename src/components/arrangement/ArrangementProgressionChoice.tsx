"use client";

import { useState } from "react";
import { type RootNote } from "@musodojo/music-theory-data";
import { ListMusic, Music3 } from "lucide-react";
import { AddToSessionRootNoteItem } from "@/components/session/AddToSessionRootNoteItem";
import {
  DisclosureListGroup,
  DisclosureListItem,
  useDisclosureList,
} from "@/components/ui/disclosure-list/DisclosureList";
import { Heading } from "@/components/ui/typography/Heading";
import { useAppStore } from "@/stores/appStore";
import { type ArrangementConfig } from "@/types/arrangement";
import { type ChordProgressionSelection } from "@/types/custom-chord-progression";
import { ArrangementProgressionPicker } from "./ArrangementProgressionPicker";

/** Adds a Section from a progression. The first one also chooses the key. */
export function ArrangementProgressionChoice({
  arrangement,
  onChoose,
}: {
  arrangement: ArrangementConfig;
  onChoose: (selection: ChordProgressionSelection, key: RootNote) => void;
}) {
  const isFirst = arrangement.entries.length === 0;
  const lastUsedKey = useAppStore(
    (state) => state.dojoSettings.sessionMaterialCreationDefaults?.rootNote,
  );
  const [chosenKey, setChosenKey] = useState<RootNote>();
  const disclosure = useDisclosureList<"key" | "progression">(null);
  const key = isFirst
    ? (chosenKey ?? lastUsedKey ?? arrangement.key)
    : arrangement.key;

  return (
    <DisclosureListGroup>
      <Heading as="h3" size="xs" variant="muted">
        From a Chord Progression
      </Heading>
      {isFirst ? (
        <AddToSessionRootNoteItem
          icon={<Music3 />}
          isOpen={disclosure.isOpen("key")}
          label="Key"
          selectedRootNote={key}
          value={key}
          onChange={(nextKey) => {
            setChosenKey(nextKey);
            disclosure.closeChoice("key");
          }}
          onToggle={() => disclosure.toggleChoice("key")}
        />
      ) : null}
      <DisclosureListItem
        ariaLabel={`Add a chord progression in ${key}`}
        icon={<ListMusic />}
        isOpen={disclosure.isOpen("progression")}
        label="Chord Progression"
        panelVariant="menu"
        preview={isFirst ? undefined : `In ${key}`}
        onToggle={() => disclosure.toggleChoice("progression")}
      >
        <ArrangementProgressionPicker
          rootNote={key}
          onChoose={(selection) => onChoose(selection, key)}
        />
      </DisclosureListItem>
    </DisclosureListGroup>
  );
}
