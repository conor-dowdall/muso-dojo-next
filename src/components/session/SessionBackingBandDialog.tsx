"use client";

import { useState } from "react";
import {
  Disc3,
  Drum,
  Hourglass,
  Music2,
  SlidersHorizontal,
  Timer,
} from "lucide-react";
import {
  ExerciseOctaveDisclosure,
  ExercisePlaybackSoundDisclosure,
} from "@/components/exercise-looper/ExerciseVoiceDisclosureItems";
import { BarMeterPicker } from "@/components/rhythm/BarMeterPicker";
import { RhythmCreationPanel } from "@/components/rhythm/RhythmCreationPanel";
import {
  DisclosureList,
  DisclosureListGroup,
  DisclosureListItem,
  useDisclosureList,
} from "@/components/ui/disclosure-list/DisclosureList";
import { NumericStepper } from "@/components/ui/numeric-stepper/NumericStepper";
import { ObjectMenuDialog } from "@/components/ui/object-menu";
import { SelectableActionRow } from "@/components/ui/selectable-overflow-row";
import { useAppStore } from "@/stores/appStore";
import {
  getSessionBackingBandConfig,
  MAX_SESSION_BACKING_BAND_COUNT_IN_BARS,
} from "@/utils/session/sessionBackingBand";
import { formatBarMeter } from "@/utils/rhythm/barMeter";
import {
  getBackingNotesSummary,
  getBackingRhythmSummary,
  getBandChoosesRhythmSummary,
  getSessionBandCoverageSummary,
} from "./backingBandSummaries";

type MainChoice = "backing-notes" | "count-in" | "meter" | "rhythm";
type BackingNotesChoice = "octave" | "sound";

function formatCountIn(bars: number) {
  if (bars === 0) {
    return "Off";
  }

  return `${bars} ${bars === 1 ? "Bar" : "Bars"}`;
}

export function SessionBackingBandDialog({
  isOpen,
  onClose,
  sessionId,
}: {
  isOpen: boolean;
  onClose: () => void;
  sessionId: string;
}) {
  const session = useAppStore((state) => state.sessions[sessionId]);
  const setSessionBackingBand = useAppStore(
    (state) => state.setSessionBackingBand,
  );
  const mainDisclosure = useDisclosureList<MainChoice>(null);
  const backingNotesDisclosure = useDisclosureList<BackingNotesChoice>(null);
  const [isBackingNotesSettingsOpen, setIsBackingNotesSettingsOpen] =
    useState(false);
  const [isCustomRhythmSettingsOpen, setIsCustomRhythmSettingsOpen] =
    useState(false);
  const backingBand = getSessionBackingBandConfig(session?.backingBand);
  const backingNotesPreview = backingBand.looper.enabled ? "On" : "Off";
  const backingNotesSummary = getBackingNotesSummary(backingBand.looper);
  const parts = session?.parts ?? [];
  const backingNotesCoverage = getSessionBandCoverageSummary(
    parts,
    "backingNotes",
  );
  const rhythmCoverage = getSessionBandCoverageSummary(parts, "rhythm");
  const meterLabel = formatBarMeter(backingBand.meter);
  const bandChoosesSummary = getBandChoosesRhythmSummary(
    parts,
    backingBand.meter,
  );
  const customRhythmSummary = getBackingRhythmSummary(
    backingBand.rhythm.selection,
    backingBand.meter,
  );
  const rhythmPreview =
    backingBand.rhythm.mode === "custom"
      ? "Custom"
      : backingBand.rhythm.mode === "off"
        ? "Off"
        : "Band Chooses";

  const update = (next: typeof backingBand) =>
    setSessionBackingBand(sessionId, next);

  return (
    <ObjectMenuDialog
      icon={<Disc3 />}
      isOpen={isOpen}
      size="standard"
      title="Playback for Session"
      onClose={onClose}
    >
      <DisclosureListGroup>
        <DisclosureListItem
          ariaLabel={`Time Signature. Current: ${meterLabel}`}
          icon={<Timer />}
          isOpen={mainDisclosure.isOpen("meter")}
          label="Time Signature"
          panelVariant="menu"
          preview={meterLabel}
          onToggle={() => mainDisclosure.toggleChoice("meter")}
        >
          <BarMeterPicker
            ariaLabel="Time signature for this Session"
            forSession
            value={backingBand.meter}
            onChange={(meter) => {
              if (meter) update({ ...backingBand, meter });
              mainDisclosure.closeChoice("meter");
            }}
          />
        </DisclosureListItem>

        <DisclosureListItem
          ariaLabel={`Backing Notes. Current: ${backingNotesPreview}. ${backingNotesCoverage}`}
          icon={<Music2 />}
          isOpen={mainDisclosure.isOpen("backing-notes")}
          label="Backing Notes"
          panelVariant="menu"
          preview={backingNotesPreview}
          subtitle={backingNotesCoverage}
          onToggle={() => mainDisclosure.toggleChoice("backing-notes")}
        >
          <DisclosureList density="compact">
            <SelectableActionRow
              actionDisabled={!backingBand.looper.enabled}
              actionIcon={<SlidersHorizontal />}
              actionLabel="Backing Notes settings"
              isActionOpen={
                backingBand.looper.enabled ? isBackingNotesSettingsOpen : false
              }
              keepPanelMounted
              label="On"
              selected={backingBand.looper.enabled}
              selectedAriaLabel="Backing Notes on"
              selectedPreviewKind="current"
              selectAriaLabel="Turn Backing Notes on"
              subtitle={backingNotesSummary}
              onAction={() =>
                setIsBackingNotesSettingsOpen((current) => !current)
              }
              onSelect={() =>
                update({
                  ...backingBand,
                  looper: { ...backingBand.looper, enabled: true },
                })
              }
            >
              <DisclosureList density="compact">
                <ExercisePlaybackSoundDisclosure
                  audioPresetId={backingBand.looper.audioPresetId}
                  isOpen={backingNotesDisclosure.isOpen("sound")}
                  showIcon={false}
                  onChange={(audioPresetId) =>
                    update({
                      ...backingBand,
                      looper: { ...backingBand.looper, audioPresetId },
                    })
                  }
                  onToggle={() => backingNotesDisclosure.toggleChoice("sound")}
                />
                <ExerciseOctaveDisclosure
                  isOpen={backingNotesDisclosure.isOpen("octave")}
                  octaveOffset={backingBand.looper.octaveOffset}
                  showIcon={false}
                  onChange={(octaveOffset) =>
                    update({
                      ...backingBand,
                      looper: { ...backingBand.looper, octaveOffset },
                    })
                  }
                  onToggle={() => backingNotesDisclosure.toggleChoice("octave")}
                />
              </DisclosureList>
            </SelectableActionRow>
            <SelectableActionRow
              label="Off"
              selected={!backingBand.looper.enabled}
              selectedAriaLabel="Backing Notes off"
              selectedPreviewKind="current"
              selectAriaLabel="Turn Backing Notes off"
              onSelect={() => {
                setIsBackingNotesSettingsOpen(false);
                update({
                  ...backingBand,
                  looper: { ...backingBand.looper, enabled: false },
                });
              }}
            />
          </DisclosureList>
        </DisclosureListItem>

        <DisclosureListItem
          ariaLabel={`Rhythm. Current: ${rhythmPreview}. ${rhythmCoverage}`}
          icon={<Drum />}
          isOpen={mainDisclosure.isOpen("rhythm")}
          label="Rhythm"
          panelVariant="menu"
          preview={rhythmPreview}
          subtitle={rhythmCoverage}
          onToggle={() => mainDisclosure.toggleChoice("rhythm")}
        >
          <DisclosureList density="compact">
            <SelectableActionRow
              label="Band Chooses"
              selected={backingBand.rhythm.mode === "automatic"}
              selectedAriaLabel="Band Chooses Rhythm selected"
              selectedPreviewKind="current"
              selectAriaLabel="Let the Band choose the Rhythm"
              subtitle={bandChoosesSummary}
              onSelect={() => {
                setIsCustomRhythmSettingsOpen(false);
                update({
                  ...backingBand,
                  rhythm: { ...backingBand.rhythm, mode: "automatic" },
                });
              }}
            />
            <SelectableActionRow
              actionDisabled={backingBand.rhythm.mode !== "custom"}
              actionIcon={<SlidersHorizontal />}
              actionLabel="Custom Rhythm settings"
              isActionOpen={
                backingBand.rhythm.mode === "custom" &&
                isCustomRhythmSettingsOpen
              }
              keepPanelMounted
              label="Custom"
              selected={backingBand.rhythm.mode === "custom"}
              selectedAriaLabel="Custom Rhythm selected"
              selectedPreviewKind="current"
              selectAriaLabel="Use Custom Rhythm"
              subtitle={customRhythmSummary}
              onAction={() =>
                setIsCustomRhythmSettingsOpen((current) => !current)
              }
              onSelect={() =>
                update({
                  ...backingBand,
                  rhythm: { ...backingBand.rhythm, mode: "custom" },
                })
              }
            >
              <RhythmCreationPanel
                ariaLabel="Session Rhythm settings"
                meter={backingBand.meter}
                showWood={false}
                value={{ rhythm: backingBand.rhythm.selection }}
                onChange={(value) =>
                  update({
                    ...backingBand,
                    rhythm: {
                      mode: "custom",
                      selection: value.rhythm ?? backingBand.rhythm.selection,
                    },
                  })
                }
              />
            </SelectableActionRow>
            <SelectableActionRow
              label="Off"
              selected={backingBand.rhythm.mode === "off"}
              selectedAriaLabel="Rhythm off"
              selectedPreviewKind="current"
              selectAriaLabel="Turn Rhythm off"
              onSelect={() => {
                setIsCustomRhythmSettingsOpen(false);
                update({
                  ...backingBand,
                  rhythm: { ...backingBand.rhythm, mode: "off" },
                });
              }}
            />
          </DisclosureList>
        </DisclosureListItem>

        <DisclosureListItem
          ariaLabel={`Count-In. Current: ${formatCountIn(backingBand.countInBars)}`}
          icon={<Hourglass />}
          isOpen={mainDisclosure.isOpen("count-in")}
          label="Count-In"
          panelVariant="menu"
          preview={formatCountIn(backingBand.countInBars)}
          onToggle={() => mainDisclosure.toggleChoice("count-in")}
        >
          <NumericStepper
            aria-label="Count-in bars"
            formatValue={formatCountIn}
            max={MAX_SESSION_BACKING_BAND_COUNT_IN_BARS}
            min={0}
            value={backingBand.countInBars}
            onChange={(countInBars) => update({ ...backingBand, countInBars })}
          />
        </DisclosureListItem>
      </DisclosureListGroup>
    </ObjectMenuDialog>
  );
}
