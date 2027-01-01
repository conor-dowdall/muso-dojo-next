"use client";

import { useState } from "react";
import { Drum, SlidersHorizontal } from "lucide-react";
import { RhythmCreationPanel } from "@/components/rhythm/RhythmCreationPanel";
import {
  DisclosureList,
  DisclosureListItem,
} from "@/components/ui/disclosure-list/DisclosureList";
import { SelectableActionRow } from "@/components/ui/selectable-overflow-row";
import { type RhythmMeter } from "@/data/rhythmPresets";
import { type BandRhythmConfig, type MusicPartConfig } from "@/types/session";
import {
  getBackingRhythmSummary,
  getBandChoosesRhythmSummary,
  getBandRhythmModeLabel,
} from "./backingBandSummaries";

/** How a Session's drums feel. */
export function BandRhythmDisclosureItem({
  isOpen,
  meter,
  parts,
  rhythm,
  subtitle,
  onChange,
  onToggle,
}: {
  isOpen: boolean;
  meter: RhythmMeter;
  parts: readonly MusicPartConfig[];
  rhythm: BandRhythmConfig;
  subtitle?: string;
  onChange: (rhythm: BandRhythmConfig) => void;
  onToggle: () => void;
}) {
  const [isCustomOpen, setIsCustomOpen] = useState(false);
  const { mode } = rhythm;
  const preview = getBandRhythmModeLabel(mode);
  const bandChoosesSummary = getBandChoosesRhythmSummary(parts, meter);
  const choose = (nextMode: BandRhythmConfig["mode"]) => {
    if (nextMode !== "custom") setIsCustomOpen(false);
    onChange({ ...rhythm, mode: nextMode });
  };

  return (
    <DisclosureListItem
      ariaLabel={`Rhythm. Current: ${preview}.${subtitle ? ` ${subtitle}` : ""}`}
      icon={<Drum />}
      isOpen={isOpen}
      label="Rhythm"
      panelVariant="menu"
      preview={preview}
      subtitle={subtitle}
      onToggle={onToggle}
    >
      <DisclosureList density="compact">
        <SelectableActionRow
          label="Band Chooses"
          selected={mode === "automatic"}
          selectedAriaLabel="Band Chooses Rhythm selected"
          selectedPreviewKind="current"
          selectAriaLabel="Let the Band choose the Rhythm"
          subtitle={bandChoosesSummary}
          onSelect={() => choose("automatic")}
        />
        <SelectableActionRow
          actionDisabled={mode !== "custom"}
          actionIcon={<SlidersHorizontal />}
          actionLabel="Custom Rhythm settings"
          isActionOpen={mode === "custom" && isCustomOpen}
          keepPanelMounted
          label="Custom"
          selected={mode === "custom"}
          selectedAriaLabel="Custom Rhythm selected"
          selectedPreviewKind="current"
          selectAriaLabel="Use Custom Rhythm"
          subtitle={getBackingRhythmSummary(rhythm.selection, meter)}
          onAction={() => setIsCustomOpen((current) => !current)}
          onSelect={() => choose("custom")}
        >
          <RhythmCreationPanel
            ariaLabel="Session Rhythm settings"
            meter={meter}
            showWood={false}
            value={{ rhythm: rhythm.selection }}
            onChange={(value) =>
              onChange({
                mode: "custom",
                selection: value.rhythm ?? rhythm.selection,
              })
            }
          />
        </SelectableActionRow>
        <SelectableActionRow
          label="Off"
          selected={mode === "off"}
          selectedAriaLabel="Rhythm off"
          selectedPreviewKind="current"
          selectAriaLabel="Turn Rhythm off"
          onSelect={() => choose("off")}
        />
      </DisclosureList>
    </DisclosureListItem>
  );
}
