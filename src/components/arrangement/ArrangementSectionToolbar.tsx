import { Copy, Disc3, ListEnd, ListStart, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/buttons/Button";
import { IconButton } from "@/components/ui/buttons/IconButton";
import { ControlHeaderCluster } from "@/components/ui/control-header/ControlHeader";
import { NumericStepper } from "@/components/ui/numeric-stepper/NumericStepper";
import {
  MAX_ARRANGEMENT_ENTRY_PLAY_COUNT,
  MIN_ARRANGEMENT_ENTRY_PLAY_COUNT,
} from "@/types/arrangement";
import styles from "./ArrangementUnifiedWorkspace.module.css";

/**
 * Editing controls for the selected Section. The highlighted tile already
 * names it, so nothing here repeats the title.
 */
export function ArrangementSectionToolbar({
  effectiveTempoBpm,
  entryIndex,
  hasTempoOverride,
  playCount,
  sectionCount,
  statusLabel,
  title,
  onChangeSession,
  onDuplicate,
  onMove,
  onOpenPlayback,
  onPlayCountChange,
  onRemove,
}: {
  effectiveTempoBpm: number;
  entryIndex: number;
  hasTempoOverride: boolean;
  playCount: number;
  sectionCount: number;
  statusLabel?: string;
  title: string;
  onChangeSession: () => void;
  onDuplicate: () => void;
  onMove: (direction: "earlier" | "later") => void;
  onOpenPlayback: () => void;
  onPlayCountChange: (playCount: number) => void;
  onRemove: () => void;
}) {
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
      <Button
        aria-haspopup="dialog"
        aria-label={`Change Session for ${sectionLabel}. Current: ${title}.${statusDescription}`}
        className={styles.changeSession}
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
      <ControlHeaderCluster className={styles.toolbarActions} gap="cluster">
        <IconButton
          aria-label={`Playback options for ${sectionLabel}, ${title}. ${effectiveTempoBpm} BPM, ${hasTempoOverride ? "Section override" : "inherited from Arrangement Tempo"}.`}
          icon={<Disc3 />}
          size="sm"
          onClick={onOpenPlayback}
        />
        <ControlHeaderCluster
          aria-label={`Reorder ${sectionLabel}`}
          role="group"
        >
          <IconButton
            aria-label={`Move ${sectionLabel} earlier`}
            disabled={entryIndex === 0}
            icon={<ListStart />}
            size="sm"
            onClick={() => onMove("earlier")}
          />
          <IconButton
            aria-label={`Move ${sectionLabel} later`}
            disabled={entryIndex === sectionCount - 1}
            icon={<ListEnd />}
            size="sm"
            onClick={() => onMove("later")}
          />
        </ControlHeaderCluster>
        <ControlHeaderCluster
          aria-label={`Manage ${sectionLabel}`}
          role="group"
        >
          <IconButton
            aria-label={`Duplicate ${sectionLabel}`}
            icon={<Copy />}
            size="sm"
            onClick={onDuplicate}
          />
          <IconButton
            aria-label={`Remove ${sectionLabel} from Arrangement`}
            icon={<Trash2 />}
            size="sm"
            tone="danger"
            onClick={(event) => {
              // The toolbar stays in place while the next Section becomes its
              // target, so a double-click must not remove two Sections.
              if (event.detail > 1) return;
              onRemove();
            }}
          />
        </ControlHeaderCluster>
      </ControlHeaderCluster>
    </div>
  );
}
