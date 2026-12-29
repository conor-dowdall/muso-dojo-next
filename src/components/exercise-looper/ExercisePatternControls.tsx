import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowDownUp,
  ArrowUp,
  ArrowUpDown,
  CirclePile,
  CircleSmall,
  Merge,
  Minus,
  Plus,
  Spline,
  Split,
  Timer,
} from "lucide-react";
import { PartModuleControlButton } from "@/components/part-module/PartModuleControlButton";
import controlStyles from "@/components/part-module/PartModuleControls.module.css";
import { TactileControlGroup } from "@/components/ui/tactile-control-group/TactileControlGroup";
import { type ExerciseSubdivision } from "@/types/session";
import { getExerciseDegreeOptions } from "@/utils/exercise-looper/exerciseConfig";
import {
  beatSubdivisionOptions,
  getBeatSubdivisionDensityLabel,
  getBeatSubdivisionNoteLabel,
} from "@/data/beatSubdivisions";
import { type BeatEighths } from "@/utils/rhythm/meterTheory";
import {
  getExerciseIntervalLabel,
  type ExerciseNotePlayback,
  type ExercisePattern,
  type ExercisePatternMode,
  type ExerciseScaleDirection,
} from "@/utils/exercise-looper/exerciseSequence";
import { type ExerciseStudyDisplay } from "@/utils/exercise-looper/exerciseStudyDisplay";
import styles from "./ExerciseLooperModule.module.css";

const MODE_FEEDBACK_DURATION_MS = 2000;

function getCompactDirectionLabel(direction: ExerciseScaleDirection) {
  switch (direction) {
    case "ascending":
      return "Up";
    case "descending":
      return "Down";
    case "up-down":
      return "Up-Down";
    case "down-up":
      return "Down-Up";
  }
}

function getStudyDisplayAriaLabel(display: ExerciseStudyDisplay) {
  if (display.kind === "chord") {
    return `${display.chordName}. Notes ${display.notes.join(", ")}. Intervals ${display.intervals.join(", ")}`;
  }

  return `Notes ${display.notes.join(", ")}. Intervals ${display.intervals.join(", ")}`;
}

function ExerciseStudyNotePairs({
  intervals,
  notes,
}: {
  intervals: readonly string[];
  notes: readonly string[];
}) {
  return (
    <span className={styles.studyNotePairs}>
      {notes.map((note, index) => (
        <span key={`${note}-${index}`} className={styles.studyNotePair}>
          <span className={styles.studyNoteName}>{note}</span>
          <span className={styles.studyInterval}>{intervals[index]}</span>
        </span>
      ))}
    </span>
  );
}

function ExerciseStudyReadout({
  display,
  leadsPart,
  lengthStatus,
}: {
  display: ExerciseStudyDisplay;
  leadsPart: boolean;
  lengthStatus?: string;
}) {
  return (
    <output
      aria-label={[getStudyDisplayAriaLabel(display), lengthStatus]
        .filter(Boolean)
        .join(". ")}
      aria-live="off"
      className={`${controlStyles.moduleReadoutPanel} ${styles.studyReadout}`}
    >
      <span
        className={styles.studyDisplayContent}
        data-extended-chord={
          display.kind === "chord" && display.intervals.length > 5
            ? true
            : undefined
        }
        data-dense={display.notes.length > 8 ? true : undefined}
        data-kind={display.kind}
      >
        {display.kind === "chord" ? (
          <span className={styles.studyChordName}>{display.chordName}</span>
        ) : null}
        <ExerciseStudyNotePairs
          intervals={display.intervals}
          notes={display.notes}
        />
      </span>
      {lengthStatus ? (
        <span
          className={controlStyles.moduleLengthStatus}
          data-leads={leadsPart || undefined}
        >
          {lengthStatus}
        </span>
      ) : null}
    </output>
  );
}

const directionChoices = [
  { direction: "up-down", icon: <ArrowUpDown />, label: "Up, then down" },
  { direction: "ascending", icon: <ArrowUp />, label: "Ascending" },
  { direction: "descending", icon: <ArrowDown />, label: "Descending" },
  { direction: "down-up", icon: <ArrowDownUp />, label: "Down, then up" },
] as const satisfies readonly {
  direction: ExerciseScaleDirection;
  icon: ReactNode;
  label: string;
}[];

const patternModeChoices = [
  {
    icon: <CircleSmall />,
    label: "Single notes",
    mode: "single",
    readout: "Single Notes",
  },
  {
    icon: <Spline />,
    label: "Play an interval from each note",
    mode: "interval",
    readout: "Intervals",
  },
  {
    icon: <CirclePile />,
    label: "Play a chord from each note",
    mode: "extension",
    readout: "Chords",
  },
] as const satisfies readonly {
  icon: ReactNode;
  label: string;
  mode: ExercisePatternMode;
  readout: string;
}[];

const notePlaybackChoices = [
  {
    icon: <Split />,
    label: "Play notes separately",
    playback: "separate",
  },
  {
    icon: <Merge />,
    label: "Play notes together",
    playback: "together",
  },
] as const satisfies readonly {
  icon: ReactNode;
  label: string;
  playback: ExerciseNotePlayback;
}[];

export function ExercisePatternControls({
  beatEighths,
  leadsPart,
  lengthLabel,
  lengthStatus,
  onChange,
  onSetsPartLengthChange,
  onSubdivisionChange,
  pattern,
  studyDisplay,
  subdivision,
  supportsScaleDegreeExercises,
  supportsTertianExercises,
}: {
  /** The beat being divided, in eighths, which decides what notes these are. */
  beatEighths: BeatEighths;
  leadsPart: boolean;
  /** How much of the exercise the Part plays, such as "4 of 14 Beats". */
  lengthLabel: string;
  lengthStatus?: string;
  onChange?: (pattern: ExercisePattern) => void;
  onSetsPartLengthChange?: (setsPartLength: boolean) => void;
  onSubdivisionChange?: (subdivision: ExerciseSubdivision) => void;
  pattern: ExercisePattern;
  studyDisplay: ExerciseStudyDisplay;
  subdivision: ExerciseSubdivision;
  supportsScaleDegreeExercises: boolean;
  supportsTertianExercises: boolean;
}) {
  const [modeFeedbackVersion, setModeFeedbackVersion] = useState(0);
  const intervalDegreeOptions = getExerciseDegreeOptions("interval");
  const extensionDegreeOptions = getExerciseDegreeOptions("extension");
  const intervalDegreeIndex = intervalDegreeOptions.indexOf(
    pattern.intervalDegree,
  );
  const extensionDegreeIndex = extensionDegreeOptions.indexOf(
    pattern.extensionDegree,
  );
  const canDecreaseIntervalDegree = intervalDegreeIndex > 0;
  const canIncreaseIntervalDegree =
    intervalDegreeIndex >= 0 &&
    intervalDegreeIndex < intervalDegreeOptions.length - 1;
  const canDecreaseExtensionDegree = extensionDegreeIndex > 0;
  const canIncreaseExtensionDegree =
    extensionDegreeIndex >= 0 &&
    extensionDegreeIndex < extensionDegreeOptions.length - 1;
  const activeNoteDirection =
    pattern.mode === "interval"
      ? pattern.intervalDirection
      : pattern.extensionDirection;
  const activeDegreeLabel =
    pattern.mode === "interval"
      ? getExerciseIntervalLabel(pattern.intervalDegree)
      : getExerciseIntervalLabel(pattern.extensionDegree);
  const notePlaybackLabel =
    pattern.notePlayback === "separate" ? "Separate" : "Together";
  const innerDirectionLabel = getCompactDirectionLabel(activeNoteDirection);
  const selectedPatternModeLabel =
    patternModeChoices.find((choice) => choice.mode === pattern.mode)
      ?.readout ?? "Single Notes";
  const modeReadout =
    modeFeedbackVersion > 0 ? "Scale Modes Only" : selectedPatternModeLabel;
  const canDecreaseActiveDegree =
    pattern.mode === "interval"
      ? canDecreaseIntervalDegree
      : canDecreaseExtensionDegree;
  const canIncreaseActiveDegree =
    pattern.mode === "interval"
      ? canIncreaseIntervalDegree
      : canIncreaseExtensionDegree;
  const fineTuneUnavailable =
    pattern.mode === "single" ||
    !supportsScaleDegreeExercises ||
    (pattern.mode === "extension" && !supportsTertianExercises);
  const noteDirectionUnavailable =
    pattern.notePlayback === "together" || fineTuneUnavailable;
  const rhythmLabel = getBeatSubdivisionNoteLabel(subdivision, beatEighths);
  const rhythmAriaLabel = `${rhythmLabel}, ${getBeatSubdivisionDensityLabel(subdivision)}`;

  useEffect(() => {
    if (modeFeedbackVersion === 0) {
      return;
    }

    const timeout = window.setTimeout(
      () => setModeFeedbackVersion(0),
      MODE_FEEDBACK_DURATION_MS,
    );

    return () => window.clearTimeout(timeout);
  }, [modeFeedbackVersion]);

  const clearModeFeedback = () => {
    setModeFeedbackVersion(0);
  };

  const showUnavailableModeFeedback = () => {
    setModeFeedbackVersion((version) => version + 1);
  };

  const isPatternModeUnavailable = (mode: ExercisePatternMode) =>
    (mode === "interval" && !supportsScaleDegreeExercises) ||
    (mode === "extension" && !supportsTertianExercises);

  const updatePattern = (patch: Partial<ExercisePattern>) => {
    clearModeFeedback();
    onChange?.({ ...pattern, ...patch });
  };

  const setPatternMode = (mode: ExercisePatternMode) => {
    if (isPatternModeUnavailable(mode)) {
      showUnavailableModeFeedback();
      return;
    }

    updatePattern({ mode });
  };

  const stepActiveDegree = (offset: -1 | 1) => {
    if (pattern.mode === "interval" && supportsScaleDegreeExercises) {
      const nextDegree = intervalDegreeOptions[intervalDegreeIndex + offset];
      if (nextDegree !== undefined) {
        updatePattern({ intervalDegree: nextDegree });
      }
      return;
    }

    if (pattern.mode === "extension" && supportsTertianExercises) {
      const nextDegree = extensionDegreeOptions[extensionDegreeIndex + offset];
      if (nextDegree !== undefined) {
        updatePattern({ extensionDegree: nextDegree });
      }
    }
  };

  const setActiveNoteDirection = (direction: ExerciseScaleDirection) => {
    if (pattern.mode === "interval" && supportsScaleDegreeExercises) {
      updatePattern({ intervalDirection: direction });
    } else if (pattern.mode === "extension" && supportsTertianExercises) {
      updatePattern({ extensionDirection: direction });
    }
  };

  return (
    <div
      className={styles.patternControls}
      role="group"
      aria-label="Exercise pattern"
    >
      <div
        aria-label="Exercise direction"
        className={controlStyles.groupRow}
        role="group"
      >
        <TactileControlGroup
          aria-label="Direction"
          className={controlStyles.controlGroup}
          controlsClassName={controlStyles.buttonGroup}
          readout={getCompactDirectionLabel(pattern.direction)}
        >
          {directionChoices.map((choice) => (
            <PartModuleControlButton
              key={choice.direction}
              onPress={() => updatePattern({ direction: choice.direction })}
              aria-label={choice.label}
              icon={choice.icon}
              selected={pattern.direction === choice.direction}
              unavailable={!onChange}
            />
          ))}
        </TactileControlGroup>
      </div>

      <div
        aria-label="Exercise subdivision"
        className={controlStyles.groupRow}
        role="group"
      >
        <TactileControlGroup
          aria-label="Subdivision"
          className={controlStyles.controlGroup}
          controlsClassName={`${controlStyles.buttonGroup} ${controlStyles.compactButtonGrid} ${styles.subdivisionControls}`}
          readout={rhythmLabel}
          readoutAriaLabel={`Subdivision: ${rhythmAriaLabel}`}
        >
          {beatSubdivisionOptions.map((choice) => (
            <PartModuleControlButton
              key={choice.key}
              aria-label={`${choice.controlLabel}: ${getBeatSubdivisionNoteLabel(choice.key, beatEighths)}`}
              icon={
                <span
                  aria-hidden="true"
                  className={controlStyles.controlSymbolLabel}
                >
                  {choice.countPerBeat}
                </span>
              }
              onPress={() => onSubdivisionChange?.(choice.key)}
              selected={subdivision === choice.key}
              unavailable={!onSubdivisionChange}
            />
          ))}
        </TactileControlGroup>
      </div>

      <div
        aria-label="Exercise length"
        className={controlStyles.groupRow}
        role="group"
      >
        <TactileControlGroup
          aria-label="Length"
          className={`${controlStyles.controlGroup} ${styles.lengthControl}`}
          controlsClassName={controlStyles.buttonGroup}
          readout={lengthLabel}
          readoutAriaLabel={`Exercise length: ${lengthLabel}`}
        >
          <PartModuleControlButton
            aria-label="Play the whole exercise in this Part"
            icon={<Timer />}
            onPress={() => onSetsPartLengthChange?.(!leadsPart)}
            selected={leadsPart}
            unavailable={!onSetsPartLengthChange}
          />
        </TactileControlGroup>
      </div>

      <div
        aria-label="Exercise mode"
        className={styles.modeConfiguration}
        role="group"
      >
        <TactileControlGroup
          aria-label="Play mode"
          className={controlStyles.controlGroup}
          controlsClassName={controlStyles.buttonGroup}
          readout={modeReadout}
        >
          {patternModeChoices.map((choice) => (
            <PartModuleControlButton
              key={choice.mode}
              onPress={() => setPatternMode(choice.mode)}
              aria-label={choice.label}
              icon={choice.icon}
              onFocus={() => {
                if (isPatternModeUnavailable(choice.mode)) {
                  showUnavailableModeFeedback();
                } else {
                  clearModeFeedback();
                }
              }}
              onUnavailablePress={showUnavailableModeFeedback}
              selected={pattern.mode === choice.mode}
              unavailable={!onChange || isPatternModeUnavailable(choice.mode)}
            />
          ))}
        </TactileControlGroup>

        <div
          aria-label={
            pattern.mode === "single"
              ? "Interval and chord controls"
              : `${selectedPatternModeLabel} controls`
          }
          className={controlStyles.groupRow}
          role="group"
        >
          <TactileControlGroup
            aria-label={
              pattern.mode === "extension" ? "Chord size" : "Interval size"
            }
            className={controlStyles.controlGroup}
            controlsClassName={controlStyles.buttonGroup}
            readout={activeDegreeLabel}
            unavailable={fineTuneUnavailable}
          >
            <PartModuleControlButton
              onPress={() => stepActiveDegree(-1)}
              aria-label={
                pattern.mode === "extension"
                  ? "Decrease chord size"
                  : "Decrease interval size"
              }
              icon={<Minus />}
              unavailable={
                !onChange || fineTuneUnavailable || !canDecreaseActiveDegree
              }
            />
            <PartModuleControlButton
              onPress={() => stepActiveDegree(1)}
              aria-label={
                pattern.mode === "extension"
                  ? "Increase chord size"
                  : "Increase interval size"
              }
              icon={<Plus />}
              unavailable={
                !onChange || fineTuneUnavailable || !canIncreaseActiveDegree
              }
            />
          </TactileControlGroup>

          <TactileControlGroup
            aria-label="Note playback"
            className={controlStyles.controlGroup}
            controlsClassName={controlStyles.buttonGroup}
            readout={notePlaybackLabel}
            unavailable={fineTuneUnavailable}
          >
            {notePlaybackChoices.map((choice) => (
              <PartModuleControlButton
                key={choice.playback}
                onPress={() => updatePattern({ notePlayback: choice.playback })}
                aria-label={choice.label}
                icon={choice.icon}
                selected={
                  !fineTuneUnavailable &&
                  pattern.notePlayback === choice.playback
                }
                unavailable={!onChange || fineTuneUnavailable}
              />
            ))}
          </TactileControlGroup>

          <TactileControlGroup
            aria-label="Inner note direction"
            className={controlStyles.controlGroup}
            controlsClassName={controlStyles.buttonGroup}
            readout={innerDirectionLabel}
            unavailable={noteDirectionUnavailable}
          >
            {directionChoices.map((choice) => (
              <PartModuleControlButton
                key={choice.direction}
                onPress={() => setActiveNoteDirection(choice.direction)}
                aria-label={`Notes ${choice.label.toLowerCase()}`}
                icon={choice.icon}
                selected={
                  !noteDirectionUnavailable &&
                  activeNoteDirection === choice.direction
                }
                unavailable={!onChange || noteDirectionUnavailable}
              />
            ))}
          </TactileControlGroup>
        </div>

        <ExerciseStudyReadout
          display={studyDisplay}
          leadsPart={leadsPart}
          lengthStatus={lengthStatus}
        />
      </div>
    </div>
  );
}
