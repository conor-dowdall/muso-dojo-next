"use client";

import { useState } from "react";
import {
  chordProgressionDefinitions,
  type RootNote,
} from "@musodojo/music-theory-data";
import { LibraryBig } from "lucide-react";
import { ChordProgressionPicker } from "@/components/music-theory/ChordProgressionPicker";
import { CustomChordProgressionList } from "@/components/music-theory/CustomChordProgressionList";
import { DisclosureListItem } from "@/components/ui/disclosure-list/DisclosureList";
import { useAppStore } from "@/stores/appStore";
import { type ChordProgressionSelection } from "@/types/custom-chord-progression";
import { type AuthoredChordProgressionConfig } from "@/types/session";

/**
 * A new progression to write, the musician's own, then the built-in ones. They
 * are rows in the group that holds them.
 */
export function ArrangementProgressionPicker({
  current,
  rootNote,
  onChoose,
}: {
  /** What the Section plays now, when it is being changed. */
  current?: AuthoredChordProgressionConfig["source"];
  /** The key chords are shown in. */
  rootNote: RootNote;
  onChoose: (selection: ChordProgressionSelection) => void;
}) {
  const [isBuiltInOpen, setIsBuiltInOpen] = useState(false);
  const currentKey =
    current?.kind === "built-in" ? current.progressionKey : undefined;
  const currentCustom = useAppStore((state) =>
    current?.kind === "custom"
      ? state.dojoSettings.customChordProgressions?.find(
          ({ name }) => name === current.name,
        )
      : undefined,
  );

  return (
    <>
      <CustomChordProgressionList
        grouped={false}
        rootNote={rootNote}
        selectedId={currentCustom?.id}
        // Choosing it again brings in any changes made since.
        selectedSelectBehavior="enabled"
        onSelect={({ id }) => onChoose({ kind: "custom", progressionId: id })}
      />
      <DisclosureListItem
        ariaLabel="Built-In Progressions"
        icon={<LibraryBig />}
        isOpen={isBuiltInOpen}
        label="Built-In Progressions"
        panelVariant="menu"
        subtitle={
          currentKey ? chordProgressionDefinitions[currentKey].name : undefined
        }
        selected={isBuiltInOpen || currentKey !== undefined}
        onToggle={() => setIsBuiltInOpen((isOpen) => !isOpen)}
      >
        <ChordProgressionPicker
          rootNote={rootNote}
          value={currentKey}
          onChange={(progressionKey) =>
            onChoose({ kind: "built-in", progressionKey })
          }
        />
      </DisclosureListItem>
    </>
  );
}
