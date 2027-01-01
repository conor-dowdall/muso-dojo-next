import {
  Copy,
  CopyCheck,
  Ellipsis,
  ListEnd,
  ListStart,
  Trash2,
} from "lucide-react";
import { BarMeterPicker } from "@/components/rhythm/BarMeterPicker";
import { OptionButton } from "@/components/ui/buttons/OptionButton";
import { ChoiceGrid } from "@/components/ui/choice-grid/ChoiceGrid";
import choiceGridStyles from "@/components/ui/choice-grid/ChoiceGrid.module.css";
import {
  DisclosureListAction,
  DisclosureListGroup,
} from "@/components/ui/disclosure-list/DisclosureList";
import { ObjectMenuDialog } from "@/components/ui/object-menu";
import { SettingGroup } from "@/components/ui/setting-group/SettingGroup";
import { type ChordPlacement } from "@/types/custom-chord-progression";
import {
  chordPlacements,
  meterHasPlacement,
  setCustomProgressionBarMeter,
  type CustomChordProgressionDraftBar,
} from "@/utils/music-theory/customChordProgressions";

const placementLabels: Record<ChordPlacement, string> = {
  bar: "Bars",
  beat: "Beats",
  "half-beat": "½ Beats",
  "third-beat": "⅓ Beats",
  "quarter-beat": "¼ Beats",
};

/** What a bar is set to, and the edits that are only needed now and then. */
export function ChordProgressionBarMenu({
  bar,
  barCount,
  barIndex,
  canDuplicate,
  canUseForAllBars,
  isOpen,
  onChange,
  onClose,
  onDuplicate,
  onMove,
  onRemove,
  onUseForAllBars,
}: {
  bar: CustomChordProgressionDraftBar;
  barCount: number;
  barIndex: number;
  canDuplicate: boolean;
  /** Whether some other bar can take on this one's settings. */
  canUseForAllBars: boolean;
  isOpen: boolean;
  onChange: (bar: CustomChordProgressionDraftBar) => void;
  onClose: () => void;
  onDuplicate: () => void;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
  onUseForAllBars: () => void;
}) {
  const barLabel = `Bar ${barIndex + 1}`;
  const name = barLabel.toLowerCase();
  const position = `${barIndex + 1} of ${barCount}`;

  return (
    <ObjectMenuDialog
      icon={<Ellipsis />}
      isOpen={isOpen}
      title={barLabel}
      onClose={onClose}
    >
      <SettingGroup label="Time Signature">
        <BarMeterPicker
          ariaLabel={`Time signature for ${name}`}
          isAvailable={(meter) =>
            setCustomProgressionBarMeter(bar, meter) !== undefined
          }
          value={bar.meter}
          onChange={(meter) => {
            const next = setCustomProgressionBarMeter(bar, meter);
            if (next) onChange(next);
          }}
        />
      </SettingGroup>
      <SettingGroup label="Chords Fall On">
        <ChoiceGrid
          ariaLabel={`Where chords fall in ${name}`}
          columns={chordPlacements.length}
        >
          {chordPlacements.map((placement) => {
            const next = meterHasPlacement(bar.meter, placement)
              ? setCustomProgressionBarMeter(bar, bar.meter, placement)
              : undefined;

            return (
              <OptionButton
                key={placement}
                className={`${choiceGridStyles.tokenChoice} ${choiceGridStyles.wrappingTokenChoice}`}
                density="compact"
                disabled={!next}
                label={placementLabels[placement]}
                labelProps={{ titleSize: "sm" }}
                presentation="tile"
                selected={bar.placement === placement}
                onClick={() => {
                  if (next) onChange(next);
                }}
              />
            );
          })}
        </ChoiceGrid>
      </SettingGroup>
      {barCount > 1 ? (
        <>
          <DisclosureListGroup>
            <DisclosureListAction
              disabled={!canUseForAllBars}
              icon={<CopyCheck />}
              label="Use for All Bars"
              subtitle="Time Signature and Where Chords Fall"
              onClick={onUseForAllBars}
            />
          </DisclosureListGroup>
          <DisclosureListGroup>
            <DisclosureListAction
              aria-label={`Move ${name} earlier`}
              disabled={barIndex === 0}
              icon={<ListStart />}
              label="Move Earlier"
              preview={position}
              onClick={() => onMove(-1)}
            />
            <DisclosureListAction
              aria-label={`Move ${name} later`}
              disabled={barIndex === barCount - 1}
              icon={<ListEnd />}
              label="Move Later"
              preview={position}
              onClick={() => onMove(1)}
            />
          </DisclosureListGroup>
        </>
      ) : null}
      <DisclosureListGroup>
        <DisclosureListAction
          aria-label={`Duplicate ${name}`}
          disabled={!canDuplicate}
          icon={<Copy />}
          label="Duplicate"
          preventConcurrentClicks
          onClick={onDuplicate}
        />
        {barCount > 1 ? (
          <DisclosureListAction
            aria-label={`Remove ${name}`}
            icon={<Trash2 />}
            label="Remove"
            preventConcurrentClicks
            tone="danger"
            onClick={onRemove}
          />
        ) : null}
      </DisclosureListGroup>
    </ObjectMenuDialog>
  );
}
