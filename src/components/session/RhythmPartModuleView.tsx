"use client";

import { useShallow } from "zustand/react/shallow";
import { RhythmModule } from "@/components/rhythm/RhythmModule";
import { useAppStore } from "@/stores/appStore";
import { selectPart, selectRhythmPartModule } from "./sessionSelectors";
import {
  resolvePartBackingBand,
  type ResolvedPartBackingBand,
} from "@/utils/music-part/resolvePartBackingBand";

/** How a module relates to its Part's length, in words its display can show. */
function getRhythmModuleLength(
  { fillsBar, lengthLeader, rhythm }: ResolvedPartBackingBand,
  moduleId: string,
) {
  const isBandSource = rhythm.module?.id === moduleId;
  const leadsPart = isBandSource && lengthLeader === "rhythm";

  return {
    // Chords sharing a bar follow it, so their drums cannot change its length.
    canSetBeats: fillsBar || !isBandSource,
    isBandSource,
    leadsPart,
    lengthStatus: !isBandSource
      ? "Plays on Its Own"
      : leadsPart
        ? "Sets Part Length"
        : fillsBar
          ? `Follows ${lengthLeader === "part" ? "Part" : "Session"}`
          : "Follows Bar",
  };
}

export function RhythmPartModuleView({
  isPerformanceMode = false,
  moduleId,
  onOpenSessionTempo,
  partId,
  sessionId,
}: {
  isPerformanceMode?: boolean;
  moduleId: string;
  onOpenSessionTempo?: (sessionId: string) => void;
  partId: string;
  sessionId: string;
}) {
  const model = useAppStore(
    useShallow((state) => {
      const session = state.sessions[sessionId];
      const part = selectPart(state, sessionId, partId);
      const rhythm = selectRhythmPartModule(state, sessionId, partId, moduleId);

      if (!session || !part || !rhythm) return undefined;

      const band = resolvePartBackingBand(part, session.backingBand);

      return {
        ...rhythm,
        ...getRhythmModuleLength(band, moduleId),
        meter: band.barMeter,
        sessionMeter: band.session.meter,
        tempoBpm: session.tempoBpm ?? 80,
      };
    }),
  );
  const actions = useAppStore(
    useShallow((state) => ({
      clonePartModule: state.clonePartModule,
      removePartModule: state.removePartModule,
      setRhythmBeats: state.setRhythmBeats,
      setRhythmRecipe: state.setRhythmRecipe,
      setRhythmWood: state.setRhythmWood,
    })),
  );

  if (!model) return null;

  return (
    <RhythmModule
      {...model}
      moduleId={moduleId}
      showHeader={!isPerformanceMode}
      onClone={
        isPerformanceMode
          ? undefined
          : () => actions.clonePartModule(sessionId, partId, moduleId)
      }
      onOpenSessionTempo={
        onOpenSessionTempo ? () => onOpenSessionTempo(sessionId) : undefined
      }
      onRemove={
        isPerformanceMode
          ? undefined
          : () => actions.removePartModule(sessionId, partId, moduleId)
      }
      onBeatsChange={(beats) =>
        actions.setRhythmBeats(sessionId, partId, moduleId, beats)
      }
      onRhythmRecipeChange={(value, beats) =>
        actions.setRhythmRecipe(sessionId, partId, moduleId, value, beats)
      }
      onWoodChange={(value) =>
        actions.setRhythmWood(sessionId, partId, moduleId, value)
      }
    />
  );
}
