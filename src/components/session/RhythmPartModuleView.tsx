"use client";

import { useShallow } from "zustand/react/shallow";
import { RhythmModule } from "@/components/rhythm/RhythmModule";
import { useAppStore } from "@/stores/appStore";
import { selectPart, selectRhythmPartModule } from "./sessionSelectors";
import { getModuleLengthStatus } from "@/utils/music-part/partLengthStatus";
import { resolvePartBackingBand } from "@/utils/music-part/resolvePartBackingBand";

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
      const { canLeadPart, isBandSource, ...length } = getModuleLengthStatus(
        band,
        "rhythm",
        moduleId,
      );

      return {
        ...rhythm,
        canSetBeats: canLeadPart || !isBandSource,
        isBandSource,
        ...length,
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
      setRhythmLength: state.setRhythmLength,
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
      onLengthChange={(length) =>
        actions.setRhythmLength(sessionId, partId, moduleId, length)
      }
      onRhythmRecipeChange={(value, length) =>
        actions.setRhythmRecipe(sessionId, partId, moduleId, value, length)
      }
      onWoodChange={(value) =>
        actions.setRhythmWood(sessionId, partId, moduleId, value)
      }
    />
  );
}
