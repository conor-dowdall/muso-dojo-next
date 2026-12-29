"use client";

import { useEffect } from "react";
import { WoodSurfaceDisclosureItem } from "@/components/appearance/WoodSurfaceChoiceList";
import {
  DisclosureList,
  DisclosureListChoice,
  DisclosureListItem,
  useDisclosureList,
} from "@/components/ui/disclosure-list/DisclosureList";
import {
  DEFAULT_WOOD_SURFACE_ID,
  type WoodSurfaceId,
} from "@/data/woodSurfaces";
import { type ExerciseLooperModuleCreationDefault } from "@/types/instrument-creation-defaults";
import { DEFAULT_EXERCISE_OCTAVE_OFFSET } from "@/utils/exercise-looper/exerciseConfig";
import { getDefaultAudioPresetId } from "@/audio";
import {
  ExerciseOctaveDisclosure,
  ExercisePlaybackSoundDisclosure,
} from "./ExerciseVoiceDisclosureItems";
import styles from "@/components/part-module-creation/PartModuleCreationDialog.module.css";

type ExerciseLooperCreationChoice = "length" | "octave" | "sound" | "wood";

interface ExerciseLooperCreationPanelProps {
  ariaLabel?: string;
  /** For a Part whose length a module can set. */
  canSetPartLength?: boolean;
  closeSignal?: number;
  onChange: (value: ExerciseLooperModuleCreationDefault) => void;
  value: ExerciseLooperModuleCreationDefault;
}

export function ExerciseLooperCreationPanel({
  ariaLabel = "Looper settings",
  canSetPartLength = false,
  closeSignal,
  onChange,
  value,
}: ExerciseLooperCreationPanelProps) {
  const { closeAll, openChoice, toggleChoice } =
    useDisclosureList<ExerciseLooperCreationChoice>();
  const octaveOffset = value.octaveOffset ?? DEFAULT_EXERCISE_OCTAVE_OFFSET;
  const audioPresetId =
    value.audioPresetId ?? getDefaultAudioPresetId("exercise");
  const wood = value.wood ?? DEFAULT_WOOD_SURFACE_ID;

  const lengthLabel = value.setsPartLength ? "Whole Exercise" : "Same as Part";

  useEffect(() => {
    closeAll();
  }, [closeAll, closeSignal]);

  const handleOctaveOffsetChange = (nextOctaveOffset: number) => {
    onChange({ ...value, octaveOffset: nextOctaveOffset });
  };

  const handleWoodChange = (nextWood: WoodSurfaceId) => {
    onChange({ ...value, wood: nextWood });
  };

  return (
    <section className={styles.section} aria-label={ariaLabel}>
      <DisclosureList>
        <ExercisePlaybackSoundDisclosure
          audioPresetId={audioPresetId}
          isOpen={openChoice === "sound"}
          keepMounted
          showIcon={false}
          onChange={(nextAudioPresetId) =>
            onChange({ ...value, audioPresetId: nextAudioPresetId })
          }
          onToggle={() => toggleChoice("sound")}
        />

        <ExerciseOctaveDisclosure
          isOpen={openChoice === "octave"}
          keepMounted
          octaveOffset={octaveOffset}
          showIcon={false}
          onChange={handleOctaveOffsetChange}
          onToggle={() => toggleChoice("octave")}
        />

        {canSetPartLength ? (
          <DisclosureListItem
            ariaLabel={`Length. Current: ${lengthLabel}`}
            isOpen={openChoice === "length"}
            label="Length"
            panelVariant="menu"
            preview={lengthLabel}
            onToggle={() => toggleChoice("length")}
          >
            <DisclosureList density="compact">
              <DisclosureListChoice
                label="Same as Part"
                selected={!value.setsPartLength}
                subtitle="Cuts the Exercise to Fit"
                onClick={() =>
                  onChange({ ...value, setsPartLength: undefined })
                }
              />
              <DisclosureListChoice
                label="Whole Exercise"
                selected={value.setsPartLength === true}
                subtitle="Sets Part Length"
                onClick={() => onChange({ ...value, setsPartLength: true })}
              />
            </DisclosureList>
          </DisclosureListItem>
        ) : null}

        <WoodSurfaceDisclosureItem
          isOpen={openChoice === "wood"}
          keepMounted
          surfaceId={wood}
          onChange={handleWoodChange}
          onToggle={() => toggleChoice("wood")}
        />
      </DisclosureList>
    </section>
  );
}
