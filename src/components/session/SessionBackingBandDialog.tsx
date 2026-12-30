"use client";

import { useState } from "react";
import {
  Disc3,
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
import { getBackingNotesPatternLabel } from "@/utils/music-part/backingNotesPattern";
import { formatBarMeter } from "@/utils/rhythm/barMeter";
import { BackingNotesPatternDisclosureItem } from "./BackingNotesPatternDisclosureItem";
import { BandRhythmDisclosureItem } from "./BandRhythmDisclosureItem";
import {
  getBackingNotesSummary,
  getSessionBandCoverageSummary,
} from "./backingBandSummaries";

type MainChoice = "backing-notes" | "count-in" | "meter" | "rhythm";
type BackingNotesChoice = "octave" | "pattern" | "sound";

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
  const backingBand = getSessionBackingBandConfig(session?.backingBand);
  const backingNotesPreview = backingBand.looper.enabled
    ? getBackingNotesPatternLabel(backingBand.looper.pattern)
    : "Off";
  const backingNotesSummary = getBackingNotesSummary(backingBand.looper);
  const parts = session?.parts ?? [];
  const backingNotesCoverage = getSessionBandCoverageSummary(
    parts,
    "backingNotes",
  );
  const rhythmCoverage = getSessionBandCoverageSummary(parts, "rhythm");
  const meterLabel = formatBarMeter(backingBand.meter);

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
                <BackingNotesPatternDisclosureItem
                  isOpen={backingNotesDisclosure.isOpen("pattern")}
                  label="Pattern"
                  pattern={backingBand.looper.pattern}
                  onChange={(pattern) =>
                    update({
                      ...backingBand,
                      looper: { ...backingBand.looper, pattern },
                    })
                  }
                  onToggle={() =>
                    backingNotesDisclosure.toggleChoice("pattern")
                  }
                />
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

        <BandRhythmDisclosureItem
          isOpen={mainDisclosure.isOpen("rhythm")}
          meter={backingBand.meter}
          parts={parts}
          rhythm={backingBand.rhythm}
          scope="Session"
          subtitle={rhythmCoverage}
          onChange={(rhythm) => update({ ...backingBand, rhythm })}
          onToggle={() => mainDisclosure.toggleChoice("rhythm")}
        />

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
