"use client";

import { useState } from "react";
import { type RootNote } from "@musodojo/music-theory-data";
import { ChordProgressionPicker } from "@/components/music-theory/ChordProgressionPicker";
import { CustomChordProgressionsDialog } from "@/components/music-theory/CustomChordProgressionsDialog";
import { useAppStore } from "@/stores/appStore";
import { type ChordProgressionSelection } from "@/types/custom-chord-progression";
import { type AuthoredChordProgressionConfig } from "@/types/session";

/**
 * Picks a built-in progression, one of the musician's own, or a new one written
 * on the spot. Whichever it is goes straight into the song.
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
  const [isCustomOpen, setIsCustomOpen] = useState(false);
  const selectedCustomId = useAppStore((state) =>
    current?.kind === "custom"
      ? state.dojoSettings.customChordProgressions?.find(
          ({ name }) => name === current.name,
        )?.id
      : undefined,
  );

  return (
    <>
      <ChordProgressionPicker
        customSelected={current?.kind === "custom"}
        rootNote={rootNote}
        value={
          current?.kind === "built-in" ? current.progressionKey : undefined
        }
        onChange={(progressionKey) =>
          onChoose({ kind: "built-in", progressionKey })
        }
        onManageCustom={() => setIsCustomOpen(true)}
      />
      <CustomChordProgressionsDialog
        isOpen={isCustomOpen}
        mode="choose"
        selectedId={selectedCustomId}
        onClose={() => setIsCustomOpen(false)}
        // The Section keeps the chords it was given.
        onDeleteSelected={() => undefined}
        onSelect={({ id }) => onChoose({ kind: "custom", progressionId: id })}
      />
    </>
  );
}
