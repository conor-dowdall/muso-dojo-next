import {
  getRhythmSelectionRecipe,
  normalizeRhythmLength,
  normalizeRhythmRecipe,
  normalizeRhythmSelection,
  withRhythmLength,
} from "@/utils/rhythm/rhythmConfig";
import {
  DEFAULT_WOOD_SURFACE_ID,
  normalizeWoodSurfaceId,
} from "@/data/woodSurfaces";
import { type RhythmPartModuleConfig } from "@/types/session";
import { isRhythmPartModule } from "@/utils/session/partModuleTypes";
import { resolveSettingValue } from "./settingValue";
import {
  findPartModuleById,
  updatePartById,
  updatePartModuleById,
  updateSessionById,
} from "./sessionGraph";
import {
  type AppStoreGet,
  type AppStoreSet,
  type RhythmActions,
} from "./types";

export function createRhythmActions(
  set: AppStoreSet,
  get: AppStoreGet,
): RhythmActions {
  const getRhythmModule = (
    sessionId: string,
    partId: string,
    moduleId: string,
  ) => {
    const partModule = findPartModuleById(
      get().sessions[sessionId],
      partId,
      moduleId,
    );
    return isRhythmPartModule(partModule) ? partModule : undefined;
  };

  const updateRhythmModule = (
    sessionId: string,
    partId: string,
    moduleId: string,
    update: (partModule: RhythmPartModuleConfig) => RhythmPartModuleConfig,
  ) => {
    set((state) =>
      updateSessionById(state, sessionId, (session) =>
        updatePartById(session, partId, (part) =>
          updatePartModuleById(part, moduleId, (partModule) =>
            isRhythmPartModule(partModule) ? update(partModule) : undefined,
          ),
        ),
      ),
    );
  };

  return {
    updateRhythmSettings: (sessionId, partId, moduleId, patch) => {
      updateRhythmModule(sessionId, partId, moduleId, (partModule) => ({
        ...partModule,
        ...patch,
      }));
    },
    setRhythmLength: (sessionId, partId, moduleId, value) => {
      const length = normalizeRhythmLength(value);
      const partModule = getRhythmModule(sessionId, partId, moduleId);
      if (
        !partModule ||
        !length ||
        (length.beats === partModule.beats &&
          length.beatEighths === partModule.beatEighths)
      ) {
        return;
      }

      updateRhythmModule(sessionId, partId, moduleId, (current) =>
        withRhythmLength(current, length),
      );
    },
    setRhythmRecipe: (sessionId, partId, moduleId, value, presetLength) => {
      const partModule = getRhythmModule(sessionId, partId, moduleId);
      if (!partModule) return;

      const recipe = normalizeRhythmRecipe(
        resolveSettingValue(value, getRhythmSelectionRecipe(partModule.rhythm)),
      );
      const length = presetLength && normalizeRhythmLength(presetLength);

      updateRhythmModule(sessionId, partId, moduleId, (current) => ({
        ...(length ? withRhythmLength(current, length) : current),
        rhythm: normalizeRhythmSelection({ recipe, source: "recipe" }),
      }));
    },
    setRhythmWood: (sessionId, partId, moduleId, value) => {
      const partModule = getRhythmModule(sessionId, partId, moduleId);
      if (!partModule) return;

      const current = partModule.wood ?? DEFAULT_WOOD_SURFACE_ID;
      const next = normalizeWoodSurfaceId(resolveSettingValue(value, current));

      if (next && next !== current) {
        get().updateRhythmSettings(sessionId, partId, moduleId, {
          wood: next,
        });
      }
    },
  };
}
