"use client";

import { FlagTriangleRight, SlidersHorizontal } from "lucide-react";
import { audioPresets } from "@/audio";
import {
  ExerciseOctaveDisclosure,
  ExercisePlaybackSoundDisclosure,
} from "@/components/exercise-looper/ExerciseVoiceDisclosureItems";
import { AddToSessionRootNoteItem } from "@/components/session/AddToSessionRootNoteItem";
import {
  DisclosureList,
  DisclosureListGroup,
  useDisclosureList,
} from "@/components/ui/disclosure-list/DisclosureList";
import { ObjectMenuDialog } from "@/components/ui/object-menu";
import { SelectableActionRow } from "@/components/ui/selectable-overflow-row";
import { Text } from "@/components/ui/typography/Text";
import { useAppStore } from "@/stores/appStore";
import { type ArrangementEndingConfig } from "@/types/arrangement";
import {
  createArrangementEndingSeed,
  getArrangementEndingMidi,
} from "@/utils/arrangement/arrangementEnding";
import { formatValueSummary } from "@/utils/valueSummary";
import { formatNoteNameWithMidiOctave } from "@musodojo/music-theory-data";

type EndingSetting = "octave" | "root" | "sound";

export function ArrangementEndingDialog({
  arrangementId,
  isOpen,
  isPlaybackActive,
  onClose,
}: {
  arrangementId: string;
  isOpen: boolean;
  isPlaybackActive: boolean;
  onClose: () => void;
}) {
  const arrangement = useAppStore((state) => state.arrangements[arrangementId]);
  const setArrangementEnding = useAppStore(
    (state) => state.setArrangementEnding,
  );
  const settings = useDisclosureList<"settings">();
  const voice = useDisclosureList<EndingSetting>();
  if (!arrangement) return null;

  const { ending } = arrangement;
  const midi = ending ? getArrangementEndingMidi(ending) : undefined;
  const areSettingsOpen = Boolean(ending) && settings.isOpen("settings");
  const update = (patch: Partial<ArrangementEndingConfig>) => {
    if (ending) setArrangementEnding(arrangementId, { ...ending, ...patch });
  };
  const closeSettings = () => {
    settings.closeAll();
    voice.closeAll();
  };

  return (
    <ObjectMenuDialog
      icon={<FlagTriangleRight />}
      isOpen={isOpen}
      title="Ending"
      onClose={() => {
        closeSettings();
        onClose();
      }}
    >
      {arrangement.playbackMode === "loop" ? (
        <Text as="p" size="sm" variant="muted">
          The Arrangement is looping, so its Ending is not played.
        </Text>
      ) : null}
      <DisclosureListGroup>
        <SelectableActionRow
          actionDisabled={!ending}
          actionIcon={<SlidersHorizontal />}
          actionLabel="Band Ending settings"
          isActionOpen={areSettingsOpen}
          keepPanelMounted
          label="Band Ending"
          selected={Boolean(ending)}
          selectedAriaLabel="Band Ending selected"
          selectAriaLabel="Use Band Ending"
          subtitle={
            ending && midi !== undefined
              ? formatValueSummary([
                  "Kick and crash with a sustained note",
                  formatNoteNameWithMidiOctave(ending.rootNote, midi),
                  audioPresets[ending.audioPresetId].label,
                ])
              : "Kick and crash with a sustained note"
          }
          onAction={() => {
            voice.closeAll();
            settings.toggleChoice("settings");
          }}
          onSelect={() =>
            setArrangementEnding(
              arrangementId,
              ending ?? createArrangementEndingSeed(arrangement),
            )
          }
        >
          {ending ? (
            <DisclosureList density="compact">
              <AddToSessionRootNoteItem
                isOpen={voice.isOpen("root")}
                label="Ending Note"
                selectedRootNote={ending.rootNote}
                value={ending.rootNote}
                onChange={(rootNote) => update({ rootNote })}
                onToggle={() => voice.toggleChoice("root")}
              />
              <ExercisePlaybackSoundDisclosure
                audioPresetId={ending.audioPresetId}
                isOpen={voice.isOpen("sound")}
                isPlaybackActive={isPlaybackActive}
                keepMounted
                previewMidiNote={midi}
                showIcon={false}
                onChange={(audioPresetId) => update({ audioPresetId })}
                onToggle={() => voice.toggleChoice("sound")}
              />
              <ExerciseOctaveDisclosure
                isOpen={voice.isOpen("octave")}
                keepMounted
                octaveOffset={ending.octaveOffset}
                showIcon={false}
                onChange={(octaveOffset) => update({ octaveOffset })}
                onToggle={() => voice.toggleChoice("octave")}
              />
            </DisclosureList>
          ) : null}
        </SelectableActionRow>
        <SelectableActionRow
          label="Off"
          selected={!ending}
          selectedAriaLabel="Ending off"
          selectAriaLabel="Turn Ending off"
          onSelect={() => {
            closeSettings();
            setArrangementEnding(arrangementId, undefined);
          }}
        />
      </DisclosureListGroup>
    </ObjectMenuDialog>
  );
}
