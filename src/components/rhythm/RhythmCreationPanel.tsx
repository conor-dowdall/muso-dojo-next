"use client";

import { useEffect } from "react";
import { WoodSurfaceDisclosureItem } from "@/components/appearance/WoodSurfaceChoiceList";
import creationStyles from "@/components/part-module-creation/PartModuleCreationDialog.module.css";
import { OptionButton } from "@/components/ui/buttons/OptionButton";
import choiceGridStyles from "@/components/ui/choice-grid/ChoiceGrid.module.css";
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
import {
  getRhythmGroupingChoiceLabel,
  getRhythmGroupingOptions,
  getRhythmGrooveOptionLabel,
  getRhythmTimekeeperRhythmReadoutLabel,
  getRhythmMaxBeats,
  RHYTHM_MAX_EIGHTH_BEATS,
  type RhythmMeter,
} from "@/data/rhythmPresets";
import { type RhythmModuleCreationDefault } from "@/types/instrument-creation-defaults";
import {
  adaptRhythmToBeat,
  convertRhythmBeats,
  createRhythmLength,
  getLongBeatEighths,
  getModuleBeatEighths,
  getRhythmModuleRhythm,
} from "@/utils/rhythm/barMeter";
import { getNoteValueLabel } from "@/utils/rhythm/meterTheory";
import {
  DEFAULT_RHYTHM_SELECTION,
  getRhythmSelectionRecipe,
  getRhythmTimekeeperOptionLabel,
  withRhythmLength,
  type RhythmLength,
  type RhythmRecipe,
  type RhythmTimekeeperSound,
} from "@/utils/rhythm/rhythmConfig";
import {
  getRecipeWithGrouping,
  getRecipeWithGroove,
  getRecipeWithTimekeeper,
  getRhythmBeatsLabel,
  getRhythmGroupingControlLabel,
  getRhythmLengthLabel,
  isRhythmGrooveChoiceAvailable,
  isRhythmTimekeeperSubdivisionChoiceAvailable,
  rhythmGrooveChoices,
  rhythmTimekeeperFeelSubdivisionChoices,
  rhythmTimekeeperSoundChoices,
  rhythmTimekeeperStraightSubdivisionChoices,
} from "./rhythmRecipeControls";
import { beatChoices } from "./beatChoices";
import { RhythmGroupingText } from "./RhythmGroupingText";
import { RhythmPresetDisclosureItem } from "./RhythmPresetDisclosureItem";
import styles from "./RhythmCreationPanel.module.css";

const beatCounts = Array.from(
  { length: RHYTHM_MAX_EIGHTH_BEATS },
  (_, index) => index + 1,
);

interface RhythmCreationPanelProps {
  ariaLabel?: string;
  /** For a drum module, which can have a number of beats of its own. */
  canSetBeats?: boolean;
  closeSignal?: number;
  /** The bar the drums play in, which decides what they can do. */
  meter: RhythmMeter;
  onChange: (value: RhythmModuleCreationDefault) => void;
  value: RhythmModuleCreationDefault;
  /** Left out where the presets are already in view. */
  showPresets?: boolean;
  showWood?: boolean;
}

export function RhythmCreationPanel({
  ariaLabel = "Rhythm settings",
  canSetBeats = false,
  closeSignal,
  meter,
  onChange,
  showPresets = true,
  showWood = true,
  value,
}: RhythmCreationPanelProps) {
  const {
    closeAll,
    closeChoice,
    isOpen: isChoiceOpen,
    toggleChoice,
  } = useDisclosureList<
    | "beats"
    | "foundation"
    | "preset"
    | "subdivision"
    | "timekeeper"
    | "variation"
    | "wood"
  >(null);
  const rhythm = value.rhythm ?? DEFAULT_RHYTHM_SELECTION;
  const { beatEighths, beats } = canSetBeats ? value : {};
  const countedEighths = getModuleBeatEighths(meter, { beatEighths });
  const recipe = adaptRhythmToBeat(
    getRhythmSelectionRecipe(rhythm),
    countedEighths,
  );
  const played = getRhythmModuleRhythm(meter, meter, recipe, {
    beatEighths,
    beats,
  });
  const beatsLabel =
    beats === undefined
      ? "Same as Part"
      : getRhythmLengthLabel({ beatEighths, beats });
  const groupingChoices = getRhythmGroupingOptions(played.beats);
  const groupingLabel = getRhythmGroupingChoiceLabel(
    played.beats,
    played.grouping,
  );
  const wood = value.wood ?? DEFAULT_WOOD_SURFACE_ID;
  const isTimekeeperOff = recipe.timekeeper.feel === "off";
  const foundationLabel = getRhythmGrooveOptionLabel(played.groove);
  const timekeeperLabel = isTimekeeperOff
    ? "Off"
    : getRhythmTimekeeperOptionLabel("sound", recipe.timekeeper);
  const subdivisionLabel = getRhythmTimekeeperRhythmReadoutLabel(recipe);
  const updateRecipe = (nextRecipe: RhythmRecipe, nextBeats?: number) => {
    onChange({
      ...(nextBeats === undefined
        ? value
        : withRhythmLength(
            value,
            createRhythmLength(nextBeats, countedEighths, meter),
          )),
      rhythm: { recipe: nextRecipe, source: "recipe" },
    });
  };
  const setLength = (length: RhythmLength | undefined) => {
    onChange(withRhythmLength(value, length));
  };

  useEffect(() => {
    closeAll();
  }, [closeAll, closeSignal]);

  useEffect(() => {
    if (groupingChoices.length < 2) {
      closeChoice("variation");
    }
  }, [closeChoice, groupingChoices.length]);

  useEffect(() => {
    if (isTimekeeperOff) {
      closeChoice("subdivision");
    }
  }, [closeChoice, isTimekeeperOff]);

  const handleWoodChange = (nextWood: WoodSurfaceId) => {
    onChange({ ...value, wood: nextWood });
  };

  const setTimekeeperSound = (sound: RhythmTimekeeperSound | undefined) => {
    if (sound === undefined) {
      updateRecipe(getRecipeWithTimekeeper(recipe, { feel: "off" }));
      return;
    }

    updateRecipe(
      getRecipeWithTimekeeper(recipe, {
        sound,
        ...(isTimekeeperOff ? { feel: "straight" as const } : {}),
      }),
    );
  };

  return (
    <section className={creationStyles.section} aria-label={ariaLabel}>
      <DisclosureList>
        {showPresets && (canSetBeats || countedEighths === 2) ? (
          <RhythmPresetDisclosureItem
            beats={beats}
            canSetBeats={canSetBeats}
            // Presets are for quarter notes. The row stays, so none move.
            disabled={countedEighths !== 2}
            isOpen={isChoiceOpen("preset")}
            recipe={recipe}
            onChange={updateRecipe}
            onClose={() => closeChoice("preset")}
            onToggle={() => toggleChoice("preset")}
          />
        ) : null}

        {canSetBeats ? (
          <DisclosureListItem
            ariaLabel={`Beats. Current: ${beatsLabel}`}
            isOpen={isChoiceOpen("beats")}
            label="Beats"
            panelVariant="menu"
            preview={beatsLabel}
            onToggle={() => toggleChoice("beats")}
          >
            <div
              aria-label="Rhythm beats"
              className={`${choiceGridStyles.tokenGrid} ${choiceGridStyles.numericTokenGrid}`}
              role="group"
            >
              <OptionButton
                className={`${choiceGridStyles.tokenChoice} ${styles.sameBeats}`}
                label="Same as Part"
                presentation="tile"
                selected={beats === undefined}
                onClick={() => setLength(undefined)}
              />
              {([getLongBeatEighths(meter), 1] as const).map((eighths) => (
                <OptionButton
                  key={beatChoices[eighths].name}
                  aria-label={`Count ${getNoteValueLabel(1, eighths).toLowerCase()}`}
                  className={`${choiceGridStyles.tokenChoice} ${styles.beatChoice}`}
                  label={beatChoices[eighths].name}
                  presentation="tile"
                  selected={beats !== undefined && countedEighths === eighths}
                  onClick={() =>
                    setLength(
                      createRhythmLength(
                        convertRhythmBeats(
                          played.beats,
                          countedEighths,
                          eighths,
                        ),
                        eighths,
                        meter,
                      ),
                    )
                  }
                />
              ))}
              {beatCounts.map((choice) => (
                <OptionButton
                  key={choice}
                  aria-label={`Use ${getRhythmBeatsLabel(choice).toLowerCase()}`}
                  className={`${choiceGridStyles.tokenChoice} ${choiceGridStyles.squareTokenChoice}`}
                  label={choice}
                  presentation="tile"
                  selected={beats === choice}
                  disabled={choice > getRhythmMaxBeats(countedEighths)}
                  onClick={() =>
                    setLength(createRhythmLength(choice, countedEighths, meter))
                  }
                />
              ))}
            </div>
          </DisclosureListItem>
        ) : null}

        {groupingChoices.length > 1 ? (
          <DisclosureListItem
            ariaLabel={`Variation. Current: ${groupingLabel}`}
            isOpen={isChoiceOpen("variation")}
            label="Variation"
            panelVariant="menu"
            preview={groupingLabel}
            onToggle={() => toggleChoice("variation")}
          >
            <div
              aria-label="Beat variation"
              className={`${choiceGridStyles.tokenGrid} ${styles.variationGrid}`}
              role="group"
            >
              {groupingChoices.map((grouping) => (
                <OptionButton
                  key={grouping}
                  aria-label={getRhythmGroupingControlLabel(
                    played.beats,
                    grouping,
                  )}
                  className={`${choiceGridStyles.tokenChoice} ${styles.variationChoice}`}
                  label={
                    <RhythmGroupingText
                      label={getRhythmGroupingChoiceLabel(
                        played.beats,
                        grouping,
                      )}
                    />
                  }
                  presentation="tile"
                  selected={played.grouping === grouping}
                  onClick={() =>
                    updateRecipe(getRecipeWithGrouping(recipe, grouping))
                  }
                />
              ))}
            </div>
          </DisclosureListItem>
        ) : null}

        <DisclosureListItem
          ariaLabel={`Foundation. Current: ${foundationLabel}`}
          isOpen={isChoiceOpen("foundation")}
          label="Foundation"
          panelVariant="menu"
          preview={foundationLabel}
          onToggle={() => toggleChoice("foundation")}
        >
          <DisclosureList density="compact">
            {rhythmGrooveChoices.map((choice) => (
              <DisclosureListChoice
                key={choice.groove}
                aria-label={choice.label}
                disabled={
                  !isRhythmGrooveChoiceAvailable(
                    recipe,
                    played.beats,
                    choice.groove,
                  )
                }
                label={choice.text}
                selected={played.groove === choice.groove}
                subtitle={choice.description}
                onClick={() =>
                  updateRecipe(getRecipeWithGroove(recipe, choice.groove))
                }
              />
            ))}
          </DisclosureList>
        </DisclosureListItem>

        <DisclosureListItem
          ariaLabel={`Timekeeper. Current: ${timekeeperLabel}`}
          isOpen={isChoiceOpen("timekeeper")}
          label="Timekeeper"
          panelVariant="menu"
          preview={timekeeperLabel}
          onToggle={() => toggleChoice("timekeeper")}
        >
          <div
            aria-label="Timekeeper sound"
            className={`${choiceGridStyles.tokenGrid} ${styles.timekeeperGrid}`}
            role="group"
          >
            {rhythmTimekeeperSoundChoices.map((choice) => (
              <OptionButton
                key={choice.sound ?? "off"}
                aria-label={choice.label}
                className={choiceGridStyles.tokenChoice}
                label={choice.name}
                presentation="tile"
                selected={
                  choice.sound === undefined
                    ? isTimekeeperOff
                    : !isTimekeeperOff &&
                      recipe.timekeeper.sound === choice.sound
                }
                onClick={() => setTimekeeperSound(choice.sound)}
              />
            ))}
          </div>
        </DisclosureListItem>

        <DisclosureListItem
          ariaLabel={`Timekeeper Pattern. Current: ${subdivisionLabel}`}
          disabled={isTimekeeperOff}
          isOpen={isChoiceOpen("subdivision")}
          label="Timekeeper Pattern"
          panelVariant="menu"
          preview={subdivisionLabel}
          onToggle={() => toggleChoice("subdivision")}
        >
          <div className={styles.patternContainer}>
            <div className={styles.patternGroups}>
              <div
                aria-label="Even subdivisions per beat"
                className={`${choiceGridStyles.tokenGrid} ${choiceGridStyles.numericTokenGrid}`}
                role="group"
              >
                {rhythmTimekeeperStraightSubdivisionChoices.map((choice) => (
                  <OptionButton
                    key={`${choice.subdivision}-${choice.feel}`}
                    aria-label={choice.label}
                    className={`${choiceGridStyles.tokenChoice} ${choiceGridStyles.squareTokenChoice}`}
                    disabled={
                      !isRhythmTimekeeperSubdivisionChoiceAvailable(
                        recipe,
                        played.beats,
                        choice,
                      )
                    }
                    label={choice.text}
                    presentation="tile"
                    selected={
                      played.timekeeper.feel === choice.feel &&
                      played.timekeeper.subdivision === choice.subdivision
                    }
                    onClick={() =>
                      updateRecipe(
                        getRecipeWithTimekeeper(recipe, {
                          feel: choice.feel,
                          subdivision: choice.subdivision,
                        }),
                      )
                    }
                  />
                ))}
              </div>

              <div
                aria-label="Timekeeper feel"
                className={`${choiceGridStyles.tokenGrid} ${styles.feelGrid}`}
                role="group"
              >
                {rhythmTimekeeperFeelSubdivisionChoices.map((choice) => (
                  <OptionButton
                    key={`${choice.subdivision}-${choice.feel}`}
                    aria-label={choice.label}
                    className={choiceGridStyles.tokenChoice}
                    disabled={
                      !isRhythmTimekeeperSubdivisionChoiceAvailable(
                        recipe,
                        played.beats,
                        choice,
                      )
                    }
                    label={choice.feel === "swing" ? "Swing" : "Shuffle"}
                    presentation="tile"
                    selected={
                      played.timekeeper.feel === choice.feel &&
                      played.timekeeper.subdivision === choice.subdivision
                    }
                    onClick={() =>
                      updateRecipe(
                        getRecipeWithTimekeeper(recipe, {
                          feel: choice.feel,
                          subdivision: choice.subdivision,
                        }),
                      )
                    }
                  />
                ))}
              </div>
            </div>
          </div>
        </DisclosureListItem>

        {showWood ? (
          <WoodSurfaceDisclosureItem
            isOpen={isChoiceOpen("wood")}
            keepMounted
            surfaceId={wood}
            onChange={handleWoodChange}
            onToggle={() => toggleChoice("wood")}
          />
        ) : null}
      </DisclosureList>
    </section>
  );
}
