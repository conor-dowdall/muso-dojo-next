"use client";

import { Disc3, Infinity, Play, Square } from "lucide-react";
import {
  DisclosureListAction,
  DisclosureListGroup,
} from "@/components/ui/disclosure-list/DisclosureList";
import { ObjectMenuDialog } from "@/components/ui/object-menu";
import { useArrangementEntryLoopTransport } from "@/hooks/audio/useArrangementEntryLoopTransport";
import { useArrangementPlayFromEntryTransport } from "@/hooks/audio/useArrangementPlayFromEntryTransport";

/** Reached from a tile while the music plays, to jump to another Section. */
export function ArrangementSectionPlaybackDialog({
  arrangementId,
  entryId,
  isOpen,
  sectionLabel,
  title,
  onClose,
}: {
  arrangementId: string;
  entryId: string;
  isOpen: boolean;
  sectionLabel: string;
  title: string;
  onClose: () => void;
}) {
  const loop = useArrangementEntryLoopTransport(arrangementId, entryId);
  const playFromHere = useArrangementPlayFromEntryTransport(
    arrangementId,
    entryId,
  );

  return (
    <ObjectMenuDialog
      icon={<Disc3 />}
      isOpen={isOpen}
      title={`Playback for ${title}`}
      onClose={onClose}
    >
      <DisclosureListGroup>
        <DisclosureListAction
          aria-label={
            playFromHere.isActive
              ? "Stop Arrangement"
              : `Play from ${sectionLabel}`
          }
          disabled={!playFromHere.canPlay}
          icon={playFromHere.isActive ? <Square /> : <Play />}
          label={playFromHere.isActive ? "Stop Arrangement" : "Play From Here"}
          selected={playFromHere.isActive}
          onClick={playFromHere.togglePlayback}
        />
        <DisclosureListAction
          aria-label={
            loop.isActive ? "Stop Section Loop" : `Loop ${sectionLabel}`
          }
          disabled={!loop.canPlay}
          icon={loop.isActive ? <Square /> : <Infinity />}
          label={loop.isActive ? "Stop Section Loop" : "Loop This Section"}
          selected={loop.isActive}
          onClick={loop.togglePlayback}
        />
      </DisclosureListGroup>
    </ObjectMenuDialog>
  );
}
