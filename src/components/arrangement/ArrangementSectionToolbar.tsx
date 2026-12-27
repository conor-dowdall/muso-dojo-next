"use client";

import { Infinity, Play } from "lucide-react";
import { Button } from "@/components/ui/buttons/Button";
import { NumericStepper } from "@/components/ui/numeric-stepper/NumericStepper";
import { OverflowMenuButton } from "@/components/ui/object-menu";
import { useArrangementEntryLoopTransport } from "@/hooks/audio/useArrangementEntryLoopTransport";
import { useArrangementPlayFromEntryTransport } from "@/hooks/audio/useArrangementPlayFromEntryTransport";
import {
  MAX_ARRANGEMENT_ENTRY_PLAY_COUNT,
  MIN_ARRANGEMENT_ENTRY_PLAY_COUNT,
} from "@/types/arrangement";
import styles from "./ArrangementUnifiedWorkspace.module.css";

/**
 * The selected Section: what it is, and how to practise it. The highlighted
 * tile already names it. Rarer edits, and removal, sit in its menu.
 */
export function ArrangementSectionToolbar({
  arrangementId,
  entryId,
  entryIndex,
  playCount,
  statusLabel,
  tempoOverrideBpm,
  title,
  onChangeSession,
  onOpenMenu,
  onPlayCountChange,
}: {
  arrangementId: string;
  entryId: string;
  entryIndex: number;
  playCount: number;
  statusLabel?: string;
  tempoOverrideBpm?: number;
  title: string;
  onChangeSession: () => void;
  onOpenMenu: () => void;
  onPlayCountChange: (playCount: number) => void;
}) {
  const playFromHere = useArrangementPlayFromEntryTransport(
    arrangementId,
    entryId,
  );
  const loop = useArrangementEntryLoopTransport(arrangementId, entryId);
  const sectionLabel = `Section ${entryIndex + 1}`;
  const statusDescription =
    statusLabel === "Changed"
      ? " Session changed since it was added."
      : statusLabel === "Unavailable"
        ? " Session unavailable."
        : "";

  return (
    <div
      aria-label={`${sectionLabel}, ${title}`}
      className={styles.toolbar}
      role="group"
    >
      <div className={styles.toolbarGroup}>
        <Button
          aria-haspopup="dialog"
          aria-label={`Change Session for ${sectionLabel}. Current: ${title}.${statusDescription}`}
          className={styles.toolbarButton}
          label="Change Session"
          size="lg"
          onClick={onChangeSession}
        />
        <NumericStepper
          aria-label={`Plays for ${sectionLabel}`}
          formatValue={(value) => `×${value}`}
          max={MAX_ARRANGEMENT_ENTRY_PLAY_COUNT}
          min={MIN_ARRANGEMENT_ENTRY_PLAY_COUNT}
          value={playCount}
          valueWidth="compact"
          onChange={onPlayCountChange}
        />
      </div>
      <div className={styles.toolbarGroup}>
        <Button
          aria-label={`Play Arrangement from ${sectionLabel}`}
          className={styles.toolbarButton}
          disabled={!playFromHere.canPlay}
          icon={<Play />}
          label="From Here"
          size="lg"
          onClick={playFromHere.togglePlayback}
        />
        <Button
          aria-label={`Loop ${sectionLabel}`}
          className={styles.toolbarButton}
          disabled={!loop.canPlay}
          icon={<Infinity />}
          label="Loop"
          size="lg"
          onClick={loop.togglePlayback}
        />
        <OverflowMenuButton
          aria-label={`Menu for ${sectionLabel}, ${title}.${tempoOverrideBpm === undefined ? "" : ` Tempo override, ${tempoOverrideBpm} BPM.`}`}
          size="lg"
          onClick={onOpenMenu}
        />
      </div>
    </div>
  );
}
