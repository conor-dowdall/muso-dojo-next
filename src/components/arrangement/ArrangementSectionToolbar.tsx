import { Copy, Disc3, ListEnd, ListStart, Trash2 } from "lucide-react";
import { IconButton } from "@/components/ui/buttons/IconButton";
import { OptionButton } from "@/components/ui/buttons/OptionButton";
import { ControlHeaderCluster } from "@/components/ui/control-header/ControlHeader";
import { NumericStepper } from "@/components/ui/numeric-stepper/NumericStepper";
import { SelectionPreviewLabel } from "@/components/ui/selection-preview";
import { Text } from "@/components/ui/typography/Text";
import {
  MAX_ARRANGEMENT_ENTRY_PLAY_COUNT,
  MIN_ARRANGEMENT_ENTRY_PLAY_COUNT,
} from "@/types/arrangement";
import { formatSectionPosition } from "./arrangementSectionPresentation";
import styles from "./ArrangementUnifiedWorkspace.module.css";

/** Every control for one Section: the selected one, or the one sounding. */
export function ArrangementSectionToolbar({
  effectiveTempoBpm,
  entryIndex,
  hasTempoOverride,
  loopActive,
  pickerId,
  pickerOpen,
  playCount,
  progressLabel,
  sectionCount,
  statusLabel,
  title,
  onDuplicate,
  onMove,
  onOpenPlayback,
  onPlayCountChange,
  onRemove,
  onTogglePicker,
}: {
  effectiveTempoBpm: number;
  entryIndex: number;
  hasTempoOverride: boolean;
  loopActive: boolean;
  pickerId: string;
  pickerOpen: boolean;
  playCount: number;
  progressLabel?: string;
  sectionCount: number;
  statusLabel?: string;
  title: string;
  onDuplicate: () => void;
  onMove: (direction: "earlier" | "later") => void;
  onOpenPlayback: () => void;
  onPlayCountChange: (playCount: number) => void;
  onRemove: () => void;
  onTogglePicker: () => void;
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
      <OptionButton
        aria-controls={pickerOpen ? pickerId : undefined}
        aria-expanded={pickerOpen}
        aria-label={`Session for ${sectionLabel}. Current: ${title}.${statusDescription}`}
        className={styles.sessionButton}
        density="compact"
        disclosureState={pickerOpen ? "open" : "closed"}
        label={title}
        presentation="list"
        preview={
          statusLabel ? (
            <span className={styles.sessionStatus}>
              <SelectionPreviewLabel>{statusLabel}</SelectionPreviewLabel>
            </span>
          ) : undefined
        }
        selected={pickerOpen}
        selectionSemantics="visual"
        onClick={onTogglePicker}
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
      <div className={styles.position}>
        <Text as="span" size="xs" variant="muted">
          {formatSectionPosition(entryIndex, sectionCount)}
        </Text>
        {progressLabel ? (
          <Text as="span" size="xs" weight="semibold">
            {progressLabel}
          </Text>
        ) : null}
      </div>
      <ControlHeaderCluster className={styles.toolbarActions} gap="cluster">
        <IconButton
          aria-label={`Playback options for ${sectionLabel}, ${title}. ${effectiveTempoBpm} BPM, ${hasTempoOverride ? "Section override" : "inherited from Arrangement Tempo"}. ${loopActive ? "This Section loop is active." : "This Section loop is inactive."}`}
          icon={<Disc3 />}
          selected={loopActive}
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
