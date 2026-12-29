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
  type RhythmMeter,
} from "@/data/rhythmPresets";
import { type RhythmModuleCreationDefault } from "@/types/instrument-creation-defaults";
import {
  getRhythmInMeter,
  meterSetsTimekeeperPattern,
} from "@/utils/rhythm/barMeter";
import {
  DEFAULT_RHYTHM_SELECTION,
  getRhythmSelectionRecipe,
  getRhythmTimekeeperOptionLabel,
  type RhythmRecipe,
  type RhythmTimekeeperSound,
} from "@/utils/rhythm/rhythmConfig";
import {
  getRecipeWithGrouping,
  getRecipeWithGroove,
  getRecipeWithTimekeeper,
  getRhythmGroupingControlLabel,
  isRhythmGrooveChoiceAvailable,
  isRhythmTimekeeperSubdivisionChoiceAvailable,
  rhythmGrooveChoices,
  rhythmTimekeeperFeelSubdivisionChoices,
  rhythmTimekeeperSoundChoices,
  rhythmTimekeeperStraightSubdivisionChoices,
} from "./rhythmRecipeControls";
import { RhythmPresetDisclosureItem } from "./RhythmPresetDisclosureItem";
import styles from "./RhythmCreationPanel.module.css";

interface RhythmCreationPanelProps {
  ariaLabel?: string;
  closeSignal?: number;
  /** The bar the drums play in, which decides what they can do. */
  meter: RhythmMeter;
  onChange: (value: RhythmModuleCreationDefault) => void;
  value: RhythmModuleCreationDefault;
  showWood?: boolean;
}

export function RhythmCreationPanel({
  ariaLabel = "Rhythm settings",
  closeSignal,
  meter,
  onChange,
  showWood = true,
  value,
}: RhythmCreationPanelProps) {
  const {
    closeAll,
    closeChoice,
    isOpen: isChoiceOpen,
    toggleChoice,
  } = useDisclosureList<
    | "foundation"
    | "preset"
    | "subdivision"
    | "timekeeper"
    | "variation"
    | "wood"
  >(null);
  const rhythm = value.rhythm ?? DEFAULT_RHYTHM_SELECTION;
  const recipe = getRhythmSelectionRecipe(rhythm);
  const played = getRhythmInMeter(recipe, meter);
  const showsPattern = !meterSetsTimekeeperPattern(meter);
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
  const subdivisionLabel = getRhythmTimekeeperRhythmReadoutLabel(
    recipe.timekeeper,
  );
  const updateRecipe = (nextRecipe: RhythmRecipe) => {
    onChange({
      ...value,
      rhythm: { recipe: nextRecipe, source: "recipe" },
    });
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
        {showsPattern ? (
          <RhythmPresetDisclosureItem
            isOpen={isChoiceOpen("preset")}
            recipe={recipe}
            onChange={updateRecipe}
            onClose={() => closeChoice("preset")}
            onToggle={() => toggleChoice("preset")}
          />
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
                  className={choiceGridStyles.tokenChoice}
                  label={getRhythmGroupingChoiceLabel(played.beats, grouping)}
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
                  !isRhythmGrooveChoiceAvailable(recipe, meter, choice.groove)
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

        {showsPattern ? (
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
                          meter,
                          choice,
                        )
                      }
                      label={choice.text}
                      presentation="tile"
                      selected={
                        recipe.timekeeper.feel === choice.feel &&
                        recipe.timekeeper.subdivision === choice.subdivision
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
                          meter,
                          choice,
                        )
                      }
                      label={choice.feel === "swing" ? "Swing" : "Shuffle"}
                      presentation="tile"
                      selected={
                        recipe.timekeeper.feel === choice.feel &&
                        recipe.timekeeper.subdivision === choice.subdivision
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
        ) : null}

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
