"use client";

import { type ReactNode, useState } from "react";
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

/** How the drums feel, for a Session, an Arrangement or one of its Sections. */
export function BandRhythmDisclosureItem({
  follow,
  isOpen,
  meter,
  parts,
  rhythm,
  scope,
  subtitle,
  onChange,
  onToggle,
}: {
  /** For a Section, which can take the Arrangement's rhythm instead. */
  follow?: { choice: ReactNode; isOn: boolean; mode: BandRhythmConfig["mode"] };
  isOpen: boolean;
  meter: RhythmMeter;
  parts: readonly MusicPartConfig[];
  /** While following, the one it would start from. */
  rhythm: BandRhythmConfig;
  scope: "Arrangement" | "Section" | "Session";
  subtitle?: string;
  onChange: (rhythm: BandRhythmConfig) => void;
  onToggle: () => void;
}) {
  const [isCustomOpen, setIsCustomOpen] = useState(false);
  const mode = follow?.isOn ? undefined : rhythm.mode;
  const preview = getBandRhythmModeLabel(
    follow?.isOn ? follow.mode : rhythm.mode,
  );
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
        {follow?.choice}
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
            ariaLabel={`${scope} Rhythm settings`}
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
