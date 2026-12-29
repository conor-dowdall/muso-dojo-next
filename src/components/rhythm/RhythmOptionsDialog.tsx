"use client";

import { Drum, SwatchBook } from "lucide-react";
import { WoodSurfaceDisclosureItem } from "@/components/appearance/WoodSurfaceChoiceList";
import {
  DisclosureListGroup,
  useDisclosureList,
} from "@/components/ui/disclosure-list/DisclosureList";
import {
  ObjectManagementGroup,
  ObjectMenuDialog,
} from "@/components/ui/object-menu";
import {
  DEFAULT_WOOD_SURFACE_ID,
  type WoodSurfaceId,
} from "@/data/woodSurfaces";
import { type RhythmRecipe } from "@/utils/rhythm/rhythmConfig";
import { RhythmPresetDisclosureItem } from "./RhythmPresetDisclosureItem";
type MenuChoice = "preset" | "wood";

export function RhythmOptionsDialog({
  beats,
  canSetBeats,
  hasPresets,
  isOpen,
  onClone,
  onClose,
  onRemove,
  onRhythmRecipeChange,
  onWoodChange,
  recipe,
  wood = DEFAULT_WOOD_SURFACE_ID,
}: {
  beats?: number;
  canSetBeats: boolean;
  /** Presets are written for quarter-note beats. */
  hasPresets: boolean;
  isOpen: boolean;
  onClone?: () => void;
  onClose: () => void;
  onRemove?: () => void;
  onRhythmRecipeChange: (value: RhythmRecipe, beats?: number) => void;
  onWoodChange?: (value: WoodSurfaceId) => void;
  recipe: RhythmRecipe;
  wood?: WoodSurfaceId;
}) {
  const {
    closeChoice,
    isOpen: isChoiceOpen,
    toggleChoice,
  } = useDisclosureList<MenuChoice>(null);

  return (
    <ObjectMenuDialog
      icon={<Drum />}
      isOpen={isOpen}
      title="Rhythm Options"
      onClose={onClose}
    >
      <DisclosureListGroup>
        {hasPresets ? (
          <RhythmPresetDisclosureItem
            beats={beats}
            canSetBeats={canSetBeats}
            icon={<Drum />}
            isOpen={isChoiceOpen("preset")}
            recipe={recipe}
            onChange={onRhythmRecipeChange}
            onClose={() => closeChoice("preset")}
            onToggle={() => toggleChoice("preset")}
          />
        ) : null}

        <WoodSurfaceDisclosureItem
          icon={<SwatchBook />}
          isOpen={isChoiceOpen("wood")}
          surfaceId={wood}
          onChange={(value) => onWoodChange?.(value)}
          onToggle={() => toggleChoice("wood")}
        />
      </DisclosureListGroup>

      <ObjectManagementGroup
        kind="rhythm"
        onDanger={
          onRemove
            ? () => {
                onRemove();
                onClose();
              }
            : undefined
        }
        onDuplicate={
          onClone
            ? () => {
                onClone();
                onClose();
              }
            : undefined
        }
      />
    </ObjectMenuDialog>
  );
}
