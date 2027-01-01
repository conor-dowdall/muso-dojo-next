"use client";

import { type ReactNode, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { OptionButton } from "@/components/ui/buttons/OptionButton";
import { ChoiceGrid } from "@/components/ui/choice-grid/ChoiceGrid";
import choiceGridStyles from "@/components/ui/choice-grid/ChoiceGrid.module.css";
import { SettingGroup } from "@/components/ui/setting-group/SettingGroup";
import { type RhythmMeter } from "@/data/rhythmPresets";
import { type BandRhythmConfig } from "@/types/session";
import {
  adaptRhythmToBeat,
  getModuleBeatEighths,
  getRhythmInMeter,
} from "@/utils/rhythm/barMeter";
import { getRhythmSelectionRecipe } from "@/utils/rhythm/rhythmConfig";
import { RhythmCreationPanel } from "./RhythmCreationPanel";
import {
  getRhythmRecipeSummary,
  getRhythmStarterChoiceForRecipe,
  getRhythmStarterRecipe,
  type RhythmStarterId,
} from "./rhythmRecipeControls";
import styles from "./DrumSettingGroup.module.css";

type DrumChoice = RhythmStarterId | BandRhythmConfig["mode"];

const drumChoices = [
  {
    id: "automatic",
    label: "Band Chooses",
    note: "A Feel to Suit Each Chord Progression",
  },
  { id: "straight", label: "Straight", note: "Even Eighth Notes" },
  { id: "swing", label: "Swing", note: "Long and Short, as in Jazz" },
  { id: "shuffle", label: "Shuffle", note: "A Harder Swing, as in Blues" },
  { id: "triplets", label: "Triplets", note: "Three to Each Beat" },
  {
    id: "country",
    label: "Offbeat Snare",
    note: "Snare Between the Beats, as in Bluegrass",
  },
  { id: "custom", label: "Custom", note: undefined },
  { id: "off", label: "Off", note: "No Drums" },
] as const satisfies readonly {
  id: DrumChoice;
  label: string;
  note: string | undefined;
}[];

/** The feels are for quarter notes, as adapted drums are to any other beat. */
function countsQuarterNotes(meter: RhythmMeter) {
  return getModuleBeatEighths(meter, {}) === 2;
}

function getDrumChoice(
  { mode, selection }: BandRhythmConfig,
  meter: RhythmMeter,
): DrumChoice {
  if (mode !== "custom" || !countsQuarterNotes(meter)) return mode;
  const recipe = adaptRhythmToBeat(getRhythmSelectionRecipe(selection), 2);
  return getRhythmStarterChoiceForRecipe(recipe)?.id ?? mode;
}

/** How the drums feel, with their finer settings below while they are Custom. */
export function DrumSettingGroup({
  actions,
  customStart,
  isInherited = false,
  meter,
  rhythm,
  onChange,
}: {
  actions?: ReactNode;
  /** What Custom starts from, unless it is the rhythm in force. */
  customStart?: BandRhythmConfig;
  /** Marked faintly while the rhythm comes from somewhere else. */
  isInherited?: boolean;
  meter: RhythmMeter;
  rhythm: BandRhythmConfig;
  onChange: (rhythm: BandRhythmConfig) => void;
}) {
  // Custom can start as one of the feels, and pass through others on the way.
  const [isCustomizing, setIsCustomizing] = useState(false);
  const detailsRef = useRef<HTMLDivElement>(null);
  const choice =
    isCustomizing && !isInherited && rhythm.mode === "custom"
      ? "custom"
      : getDrumChoice(rhythm, meter);
  const choiceNote = drumChoices.find(({ id }) => id === choice)?.note;

  const choose = (id: DrumChoice) => {
    if (id === "custom") {
      flushSync(() => {
        setIsCustomizing(true);
        onChange({ ...(customStart ?? rhythm), mode: id });
      });
      detailsRef.current?.scrollIntoView({ block: "nearest" });
      return;
    }
    setIsCustomizing(false);
    if (id === "automatic" || id === "off") {
      onChange({ ...rhythm, mode: id });
    } else {
      onChange({
        mode: "custom",
        selection: { recipe: getRhythmStarterRecipe(id), source: "recipe" },
      });
    }
  };

  return (
    <SettingGroup
      actions={actions}
      details={
        choice === "custom" && !isInherited ? (
          <div ref={detailsRef} className={styles.details}>
            <RhythmCreationPanel
              ariaLabel="Custom Drums settings"
              meter={meter}
              showPresets={false}
              showWood={false}
              value={{ rhythm: rhythm.selection }}
              onChange={(value) => {
                setIsCustomizing(true);
                onChange({
                  mode: "custom",
                  selection: value.rhythm ?? rhythm.selection,
                });
              }}
            />
          </div>
        ) : undefined
      }
      label="Drums"
      note={
        choiceNote ??
        getRhythmRecipeSummary(
          getRhythmInMeter(getRhythmSelectionRecipe(rhythm.selection), meter),
        )
      }
    >
      <ChoiceGrid ariaLabel="Drums" columns={4}>
        {drumChoices.map(({ id, label }) => (
          <OptionButton
            key={id}
            className={`${choiceGridStyles.tokenChoice} ${choiceGridStyles.wrappingTokenChoice}`}
            data-inherited={isInherited && id === choice ? true : undefined}
            disabled={
              id !== "automatic" &&
              id !== "custom" &&
              id !== "off" &&
              !countsQuarterNotes(meter)
            }
            density="compact"
            label={label}
            presentation="tile"
            selected={!isInherited && id === choice}
            onClick={() => choose(id)}
          />
        ))}
      </ChoiceGrid>
    </SettingGroup>
  );
}
