"use client";

import { type CSSProperties, useMemo, useState } from "react";
import { Gauge, Minus, Play, Plus, Square } from "lucide-react";
import { InstrumentIdentity } from "@/components/instrument/InstrumentIdentity";
import { PartModuleControlButton } from "@/components/part-module/PartModuleControlButton";
import controlStyles from "@/components/part-module/PartModuleControls.module.css";
import { PartModuleFrame } from "@/components/part-module/PartModuleFrame";
import { PartModuleHeaderActions } from "@/components/part-module/PartModuleHeaderActions";
import { OverflowMenuButton } from "@/components/ui/object-menu";
import { TactileControlGroup } from "@/components/ui/tactile-control-group/TactileControlGroup";
import { useRhythmPlayback } from "@/hooks/audio/useRhythmPlayback";
import { useScopedTransportShortcuts } from "@/hooks/interaction/useScopedTransportShortcuts";
import {
  getRhythmGroupingChoiceLabel,
  getRhythmGroupingOptions,
  getRhythmTheoryReadout,
  formatRhythmTheoryTitle,
  getBuiltRhythmReadout,
  getRhythmTimekeeperRhythmReadoutLabel,
  getRhythmMaxBeats,
  RHYTHM_MIN_BEATS,
  type RhythmMeter,
} from "@/data/rhythmPresets";
import {
  DEFAULT_WOOD_SURFACE_ID,
  woodSurfaces,
  type WoodSurfaceId,
} from "@/data/woodSurfaces";
import {
  adaptRhythmToBeat,
  convertRhythmBeats,
  createRhythmLength,
  DEFAULT_BAR_METER,
  getLongBeatEighths,
  getModuleBeatEighths,
  getRhythmModuleRhythm,
} from "@/utils/rhythm/barMeter";
import {
  getNoteValueLabel,
  type BeatEighths,
} from "@/utils/rhythm/meterTheory";
import { DISPLAY_VALUE_SEPARATOR } from "@/utils/valueSummary";
import {
  getRhythmSelectionRecipe,
  getRhythmTimekeeperOptionLabel,
  type RhythmGroove,
  type RhythmGrouping,
  type RhythmLength,
  type RhythmRecipe,
  type RhythmSelection,
  type RhythmTimekeeperSound,
} from "@/utils/rhythm/rhythmConfig";
import {
  getRecipeWithGrouping,
  getRecipeWithGroove,
  getRecipeWithTimekeeper,
  getRhythmBeatsLabel,
  getRhythmGroupingControlLabel,
  isRhythmGrooveChoiceAvailable,
  isRhythmTimekeeperSubdivisionChoiceAvailable,
  rhythmGrooveChoices,
  rhythmTimekeeperFeelSubdivisionChoices,
  rhythmTimekeeperSoundChoices,
  rhythmTimekeeperStraightSubdivisionChoices,
} from "./rhythmRecipeControls";
import { beatChoices } from "./beatChoices";
import { RhythmGroupingText } from "./RhythmGroupingText";
import { RhythmOptionsDialog } from "./RhythmOptionsDialog";
import styles from "./RhythmModule.module.css";
import { formatTempo } from "@/utils/formatTempo";

export function RhythmModule({
  beatEighths,
  beats,
  canSetBeats = true,
  leadsPart = false,
  lengthStatus,
  meter = DEFAULT_BAR_METER,
  moduleId,
  onClone,
  onLengthChange,
  onOpenSessionTempo,
  onRemove,
  onRhythmRecipeChange,
  onWoodChange,
  rhythm,
  sessionMeter = meter,
  showHeader = true,
  tempoBpm = 80,
  wood = DEFAULT_WOOD_SURFACE_ID,
}: {
  /** What each of its own beats is, when it is not its bar's beat. */
  beatEighths?: RhythmLength["beatEighths"];
  /** The module's own number of beats. Without one, it follows its bar. */
  beats?: number;
  canSetBeats?: boolean;
  leadsPart?: boolean;
  /** Says whether the module or something else sets its Part's length. */
  lengthStatus?: string;
  /** The time signature of the bar the module plays in. */
  meter?: RhythmMeter;
  moduleId: string;
  onClone?: () => void;
  onLengthChange?: (length: RhythmLength) => void;
  onOpenSessionTempo?: () => void;
  onRemove?: () => void;
  /** A length is given only by a preset that sets one. */
  onRhythmRecipeChange?: (value: RhythmRecipe, length?: RhythmLength) => void;
  onWoodChange?: (value: WoodSurfaceId) => void;
  rhythm: RhythmSelection;
  sessionMeter?: RhythmMeter;
  showHeader?: boolean;
  tempoBpm?: number;
  wood?: WoodSurfaceId;
}) {
  const [isOptionsOpen, setIsOptionsOpen] = useState(false);
  const countedEighths = getModuleBeatEighths(meter, { beatEighths });
  const recipe = useMemo(
    () => adaptRhythmToBeat(getRhythmSelectionRecipe(rhythm), countedEighths),
    [countedEighths, rhythm],
  );
  const played = useMemo(
    () =>
      getRhythmModuleRhythm(meter, sessionMeter, recipe, {
        beatEighths,
        beats,
      }),
    [beatEighths, beats, meter, recipe, sessionMeter],
  );
  const playback = useRhythmPlayback({
    id: moduleId,
    rhythm: played,
    tempoBpm,
  });
  const transportShortcuts = useScopedTransportShortcuts({
    isActive: playback.isActive,
    onStop: playback.stop,
  });
  const groupingChoices = getRhythmGroupingOptions(played.beats);
  const timekeeperSoundLabel = getRhythmTimekeeperOptionLabel(
    "sound",
    recipe.timekeeper,
  );
  const timekeeperRhythmLabel = getRhythmTimekeeperRhythmReadoutLabel(played);
  const timekeeperLabel =
    recipe.timekeeper.feel === "off"
      ? "Off"
      : `${timekeeperSoundLabel}${DISPLAY_VALUE_SEPARATOR}${timekeeperRhythmLabel}`;
  const isTimekeeperOff = recipe.timekeeper.feel === "off";
  const beatsLabel = getRhythmBeatsLabel(played.beats);
  const rhythmTheoryReadout =
    beats === undefined
      ? getRhythmTheoryReadout(meter, played)
      : getBuiltRhythmReadout(played);
  const rhythmTheoryTitle = formatRhythmTheoryTitle(rhythmTheoryReadout);
  const rhythmTheoryAriaLabel = [
    `Rhythm theory: ${rhythmTheoryTitle}`,
    rhythmTheoryReadout.detail,
    lengthStatus,
  ]
    .filter(Boolean)
    .join(". ");
  const canChangeBeats = canSetBeats && onLengthChange !== undefined;
  const noteValueLabel = getNoteValueLabel(1, countedEighths);
  const setBeats = (nextBeats: number, eighths = countedEighths) => {
    onLengthChange?.(createRhythmLength(nextBeats, eighths, meter));
  };
  const setCountedEighths = (eighths: BeatEighths) => {
    if (eighths === countedEighths) return;
    setBeats(
      convertRhythmBeats(played.beats, countedEighths, eighths),
      eighths,
    );
  };
  const setGrouping = (grouping: RhythmGrouping) => {
    onRhythmRecipeChange?.(getRecipeWithGrouping(recipe, grouping));
  };

  const setGroove = (groove: RhythmGroove) => {
    onRhythmRecipeChange?.(getRecipeWithGroove(recipe, groove));
  };

  const updateTimekeeper = (
    patch: Parameters<typeof getRecipeWithTimekeeper>[1],
  ) => {
    onRhythmRecipeChange?.(getRecipeWithTimekeeper(recipe, patch));
  };

  const setTimekeeperSound = (sound: RhythmTimekeeperSound | undefined) => {
    if (sound === undefined) {
      updateTimekeeper({ feel: "off" });
      return;
    }

    updateTimekeeper({
      sound,
      ...(isTimekeeperOff ? { feel: "straight" as const } : {}),
    });
  };

  return (
    <>
      <PartModuleFrame
        bodyClassName={controlStyles.body}
        className={`${styles.frame} ${controlStyles.surface}`}
        headerPrimary={<InstrumentIdentity label="Rhythm" />}
        onKeyDownCapture={transportShortcuts.onKeyDownCapture}
        onPointerDownCapture={transportShortcuts.onPointerDownCapture}
        showHeader={showHeader}
        style={
          {
            "--part-module-body-background": woodSurfaces[wood].background,
          } as CSSProperties
        }
        headerActions={
          showHeader ? (
            <PartModuleHeaderActions
              utility={
                <OverflowMenuButton
                  aria-label="Rhythm options"
                  onClick={() => setIsOptionsOpen(true)}
                />
              }
            />
          ) : undefined
        }
      >
        <div className={controlStyles.content}>
          <div
            aria-label="Rhythm controls"
            className={controlStyles.controlDeck}
            role="group"
          >
            <div
              aria-label="Playback and tempo"
              className={controlStyles.groupRow}
              role="group"
            >
              <TactileControlGroup
                aria-label="Rhythm playback"
                className={controlStyles.controlGroup}
              >
                <PartModuleControlButton
                  aria-label={playback.isActive ? "Stop rhythm" : "Play rhythm"}
                  aria-keyshortcuts={
                    playback.isActive ? "Space Escape" : undefined
                  }
                  icon={playback.isActive ? <Square /> : <Play />}
                  onPress={playback.isActive ? playback.stop : playback.start}
                  prominence="primary"
                  selected={playback.isActive}
                />
              </TactileControlGroup>

              <TactileControlGroup
                aria-label="Session tempo"
                className={controlStyles.controlGroup}
                readout={tempoBpm}
                readoutAriaLabel={`Session tempo: ${formatTempo(tempoBpm)}`}
              >
                <PartModuleControlButton
                  activationEvent="click"
                  aria-label={`Set session tempo. Current tempo: ${formatTempo(tempoBpm)}`}
                  icon={<Gauge />}
                  onPress={() => onOpenSessionTempo?.()}
                  unavailable={!onOpenSessionTempo}
                />
              </TactileControlGroup>
            </div>

            <div
              aria-label="Rhythm beats"
              className={controlStyles.groupRow}
              role="group"
            >
              <div className={controlStyles.controlStack}>
                <div className={controlStyles.modifierButtonGroup}>
                  <TactileControlGroup
                    aria-label="Beats"
                    className={controlStyles.controlGroup}
                    controlsClassName={controlStyles.buttonGroup}
                    readout={beatsLabel}
                    readoutAriaLabel={`Beats: ${beatsLabel}`}
                    readoutClassName={styles.recipeReadout}
                  >
                    <PartModuleControlButton
                      aria-label={`Remove one beat. Current: ${beatsLabel}`}
                      icon={<Minus />}
                      onPress={() => setBeats(played.beats - 1)}
                      unavailable={
                        !canChangeBeats || played.beats <= RHYTHM_MIN_BEATS
                      }
                    />
                    <PartModuleControlButton
                      aria-label={`Add one beat. Current: ${beatsLabel}`}
                      icon={<Plus />}
                      onPress={() => setBeats(played.beats + 1)}
                      unavailable={
                        !canChangeBeats ||
                        played.beats >= getRhythmMaxBeats(countedEighths)
                      }
                    />
                  </TactileControlGroup>

                  <TactileControlGroup
                    aria-label="Beat note value"
                    className={controlStyles.controlGroup}
                    controlsClassName={controlStyles.buttonGroup}
                    readout={beatChoices[countedEighths].name}
                    readoutAriaLabel={`Each beat: ${noteValueLabel}`}
                    readoutClassName={styles.recipeReadout}
                  >
                    {([getLongBeatEighths(meter), 1] as const).map(
                      (eighths) => (
                        <PartModuleControlButton
                          key={eighths}
                          aria-label={`Count ${getNoteValueLabel(1, eighths).toLowerCase()}`}
                          icon={beatChoices[eighths].icon}
                          onPress={() => setCountedEighths(eighths)}
                          selected={countedEighths === eighths}
                          unavailable={!canChangeBeats}
                        />
                      ),
                    )}
                  </TactileControlGroup>
                </div>

                <TactileControlGroup
                  aria-label="Beat variation"
                  className={`${controlStyles.controlGroup} ${styles.groupingControl}`}
                  controlsClassName={controlStyles.buttonGroup}
                >
                  {groupingChoices.map((grouping) => (
                    <PartModuleControlButton
                      key={grouping}
                      aria-label={getRhythmGroupingControlLabel(
                        played.beats,
                        grouping,
                      )}
                      icon={
                        <span
                          aria-hidden="true"
                          className={controlStyles.controlDenseTextIconLabel}
                        >
                          <RhythmGroupingText
                            label={getRhythmGroupingChoiceLabel(
                              played.beats,
                              grouping,
                            )}
                          />
                        </span>
                      }
                      iconSizing="content"
                      onPress={() => setGrouping(grouping)}
                      selected={played.grouping === grouping}
                      unavailable={!onRhythmRecipeChange}
                    />
                  ))}
                </TactileControlGroup>
              </div>
            </div>

            <div
              aria-label="Groove foundation"
              className={controlStyles.groupRow}
              role="group"
            >
              <TactileControlGroup
                aria-label="Groove foundation"
                className={controlStyles.controlGroup}
                controlsClassName={controlStyles.buttonGroup}
              >
                {rhythmGrooveChoices.map((choice) => (
                  <PartModuleControlButton
                    key={choice.groove}
                    aria-label={choice.label}
                    icon={
                      <span
                        aria-hidden="true"
                        className={controlStyles.controlTextIconLabel}
                      >
                        {choice.text}
                      </span>
                    }
                    iconSizing="content"
                    onPress={() => setGroove(choice.groove)}
                    selected={played.groove === choice.groove}
                    unavailable={
                      !onRhythmRecipeChange ||
                      !isRhythmGrooveChoiceAvailable(
                        recipe,
                        played.beats,
                        choice.groove,
                      )
                    }
                  />
                ))}
              </TactileControlGroup>
            </div>

            <div
              aria-label="Timekeeper"
              className={controlStyles.controlStack}
              role="group"
            >
              <TactileControlGroup
                aria-label="Timekeeper"
                className={controlStyles.controlGroup}
                controlsClassName={controlStyles.controlStack}
                readout={timekeeperLabel}
                readoutAriaLabel={`Timekeeper: ${timekeeperLabel}`}
                readoutClassName={styles.recipeReadout}
              >
                <span
                  aria-label="Timekeeper sound"
                  className={controlStyles.buttonGroup}
                  role="group"
                >
                  {rhythmTimekeeperSoundChoices.map((choice) => (
                    <PartModuleControlButton
                      key={choice.sound ?? "off"}
                      aria-label={choice.label}
                      icon={
                        <span
                          aria-hidden="true"
                          className={controlStyles.controlTextIconLabel}
                        >
                          {choice.text}
                        </span>
                      }
                      iconSizing="content"
                      onPress={() => setTimekeeperSound(choice.sound)}
                      selected={
                        choice.sound === undefined
                          ? isTimekeeperOff
                          : !isTimekeeperOff &&
                            recipe.timekeeper.sound === choice.sound
                      }
                      unavailable={!onRhythmRecipeChange}
                    />
                  ))}
                </span>

                <span
                  aria-label="Timekeeper rhythm"
                  className={styles.timekeeperRhythmSelector}
                  role="group"
                >
                  <span
                    aria-label="Timekeeper subdivisions"
                    className={`${controlStyles.buttonGroup} ${controlStyles.compactButtonGrid} ${styles.timekeeperSubdivisionControls}`}
                    role="group"
                  >
                    {rhythmTimekeeperStraightSubdivisionChoices.map(
                      (choice) => (
                        <PartModuleControlButton
                          key={`${choice.subdivision}-${choice.feel}`}
                          aria-label={choice.label}
                          icon={
                            <span
                              aria-hidden="true"
                              className={`${controlStyles.controlTextIconLabel} ${styles.timekeeperRhythmButtonLabel}`}
                            >
                              {choice.text}
                            </span>
                          }
                          iconSizing="content"
                          onPress={() =>
                            updateTimekeeper({
                              feel: choice.feel,
                              subdivision: choice.subdivision,
                            })
                          }
                          selected={
                            played.timekeeper.feel === choice.feel &&
                            played.timekeeper.subdivision === choice.subdivision
                          }
                          unavailable={
                            !onRhythmRecipeChange ||
                            !isRhythmTimekeeperSubdivisionChoiceAvailable(
                              recipe,
                              played.beats,
                              choice,
                            )
                          }
                        />
                      ),
                    )}
                  </span>

                  <span
                    aria-label="Timekeeper feels"
                    className={`${controlStyles.buttonGroup} ${styles.timekeeperFeelControls}`}
                    role="group"
                  >
                    {rhythmTimekeeperFeelSubdivisionChoices.map((choice) => (
                      <PartModuleControlButton
                        key={`${choice.subdivision}-${choice.feel}`}
                        aria-label={choice.label}
                        icon={
                          <span
                            aria-hidden="true"
                            className={`${controlStyles.controlTextIconLabel} ${styles.timekeeperRhythmButtonLabel}`}
                          >
                            {choice.text}
                          </span>
                        }
                        iconSizing="content"
                        onPress={() =>
                          updateTimekeeper({
                            feel: choice.feel,
                            subdivision: choice.subdivision,
                          })
                        }
                        selected={
                          played.timekeeper.feel === choice.feel &&
                          played.timekeeper.subdivision === choice.subdivision
                        }
                        unavailable={
                          !onRhythmRecipeChange ||
                          !isRhythmTimekeeperSubdivisionChoiceAvailable(
                            recipe,
                            played.beats,
                            choice,
                          )
                        }
                      />
                    ))}
                  </span>
                </span>
              </TactileControlGroup>
            </div>

            <output
              aria-label={rhythmTheoryAriaLabel}
              aria-live="off"
              className={`${controlStyles.moduleReadoutPanel} ${styles.theoryReadout}`}
            >
              <span
                className={`${controlStyles.moduleReadoutPanelPrimary} ${styles.theoryReadoutTitle}`}
              >
                {rhythmTheoryTitle}
              </span>
              {rhythmTheoryReadout.detail ? (
                <span
                  className={`${controlStyles.moduleReadoutPanelSecondary} ${styles.theoryReadoutDetail}`}
                >
                  {rhythmTheoryReadout.detail}
                </span>
              ) : null}
              {lengthStatus ? (
                <span
                  className={controlStyles.moduleLengthStatus}
                  data-leads={leadsPart || undefined}
                >
                  {lengthStatus}
                </span>
              ) : null}
            </output>
          </div>
        </div>
      </PartModuleFrame>

      {showHeader ? (
        <RhythmOptionsDialog
          beats={beats}
          canSetBeats={canChangeBeats}
          hasPresets={countedEighths === 2}
          isOpen={isOptionsOpen}
          wood={wood}
          onClone={onClone}
          onClose={() => setIsOptionsOpen(false)}
          onRemove={onRemove}
          onRhythmRecipeChange={(value, nextBeats) =>
            onRhythmRecipeChange?.(
              value,
              nextBeats === undefined
                ? undefined
                : createRhythmLength(nextBeats, countedEighths, meter),
            )
          }
          onWoodChange={onWoodChange}
          recipe={recipe}
        />
      ) : null}
    </>
  );
}
