"use client";

import { type CSSProperties, useState } from "react";
import { Music3 } from "lucide-react";
import { RootNoteGrid } from "@/components/music-theory/RootNoteGrid";
import { SettingGroup } from "@/components/ui/setting-group/SettingGroup";
import {
  Dialog,
  DialogContent,
  DialogHeader,
} from "@/components/ui/dialog/Dialog";
import { NumericStepper } from "@/components/ui/numeric-stepper/NumericStepper";
import { useAppStore } from "@/stores/appStore";
import {
  MAX_ARRANGEMENT_ENDING_SECONDS,
  MIN_ARRANGEMENT_ENDING_SECONDS,
  type ArrangementConfig,
  type ArrangementEndingConfig,
} from "@/types/arrangement";
import {
  DEFAULT_ARRANGEMENT_ENDING_SECONDS,
  resolveArrangementEnding,
  type ResolvedArrangementEnding,
} from "@/utils/arrangement/arrangementEnding";
import {
  getArrangementFinish,
  type ArrangementFinish,
} from "./arrangementSectionPresentation";
import { FollowArrangementButton } from "./FollowArrangementButton";
import styles from "./ArrangementEndingPanel.module.css";

const finishOptions = [
  { ariaLabel: "Finish with an Ending", label: "Ending", value: "ending" },
  { ariaLabel: "Repeat the Arrangement", label: "Repeat", value: "repeat" },
  { ariaLabel: "Finish without an Ending", label: "None", value: "none" },
] as const;

/**
 * The song's last bar, drawn the way a chart closes: a note left to ring up to
 * a final barline, a repeat sign, or the final barline alone. The three ways to
 * finish head the panel at every size, and none of them changes its height.
 */
export function ArrangementEndingPanel({
  arrangement,
  firstTitle,
  isPlaying,
  lastTitle,
}: {
  arrangement: ArrangementConfig;
  firstTitle: string;
  isPlaying: boolean;
  lastTitle: string;
}) {
  const setEnding = useAppStore((state) => state.setArrangementEnding);
  const setPlaybackMode = useAppStore(
    (state) => state.setArrangementPlaybackMode,
  );
  const finish = getArrangementFinish(arrangement);
  const ending = resolveArrangementEnding(arrangement);

  const chooseFinish = (next: ArrangementFinish) => {
    if (next === finish) return;
    setPlaybackMode(arrangement.id, next === "repeat" ? "loop" : "once");
    // Repeating leaves the Ending in place, ready for when it is wanted.
    if (next === "ending") {
      setEnding(arrangement.id, arrangement.ending ?? {});
    } else if (next === "none") {
      setEnding(arrangement.id, undefined);
    }
  };

  return (
    <section aria-label="After the last Section" className={styles.panel}>
      <div aria-label="How to finish" className={styles.options} role="group">
        {finishOptions.map((option) => (
          <button
            key={option.value}
            aria-label={option.ariaLabel}
            aria-pressed={finish === option.value}
            className={styles.option}
            type="button"
            onClick={() => chooseFinish(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>

      <div className={styles.bar} data-finish={finish}>
        {finish === "ending" && ending ? (
          <RingingNote
            arrangement={arrangement}
            ending={ending}
            isPlaying={isPlaying}
          />
        ) : (
          <p className={styles.destination}>
            <span className={styles.caption}>
              {finish === "repeat" ? "Goes back to" : "Stops after"}
            </span>{" "}
            <span className={styles.destinationName}>
              {finish === "repeat" ? firstTitle : lastTitle}
            </span>
          </p>
        )}
        <span aria-hidden="true" className={styles.barline} />
      </div>
    </section>
  );
}

function RingingNote({
  arrangement,
  ending,
  isPlaying,
}: {
  arrangement: ArrangementConfig;
  ending: ResolvedArrangementEnding;
  isPlaying: boolean;
}) {
  const setEnding = useAppStore((state) => state.setArrangementEnding);
  const [isNoteDialogOpen, setIsNoteDialogOpen] = useState(false);
  const followsSong = arrangement.ending?.rootNote === undefined;
  const { lengthSeconds, rootNote } = ending;
  const closeNoteDialog = () => setIsNoteDialogOpen(false);
  const update = (patch: ArrangementEndingConfig) =>
    setEnding(arrangement.id, { ...arrangement.ending, ...patch });

  return (
    <>
      <span
        aria-hidden="true"
        className={styles.ring}
        style={
          {
            "--ring-seconds": `${lengthSeconds}s`,
            "--ring-share":
              (lengthSeconds - MIN_ARRANGEMENT_ENDING_SECONDS) /
              (MAX_ARRANGEMENT_ENDING_SECONDS - MIN_ARRANGEMENT_ENDING_SECONDS),
          } as CSSProperties
        }
      >
        {/* A new length or note sounds the Ending again, so it starts over. */}
        {isPlaying ? (
          <span
            key={`${rootNote}:${lengthSeconds}`}
            className={styles.ringProgress}
          />
        ) : null}
      </span>

      <button
        aria-haspopup="dialog"
        aria-label={`Change ending note. Current: ${rootNote}, ${followsSong ? "follows the Arrangement" : "fixed"}`}
        className={styles.note}
        data-playing={isPlaying || undefined}
        type="button"
        onClick={() => setIsNoteDialogOpen(true)}
      >
        <span className={styles.noteName}>{rootNote}</span>
        <span className={styles.caption}>
          {followsSong ? "Follows song" : "Fixed"}
        </span>
      </button>

      <div className={styles.length}>
        <span aria-hidden="true" className={styles.caption}>
          Rings for
        </span>
        <NumericStepper
          aria-label="Ending length"
          formatValue={(seconds) => `${seconds}s`}
          max={MAX_ARRANGEMENT_ENDING_SECONDS}
          min={MIN_ARRANGEMENT_ENDING_SECONDS}
          value={lengthSeconds}
          valueWidth="compact"
          onChange={(seconds) =>
            update({
              lengthSeconds:
                seconds === DEFAULT_ARRANGEMENT_ENDING_SECONDS
                  ? undefined
                  : seconds,
            })
          }
        />
      </div>

      <Dialog
        isOpen={isNoteDialogOpen}
        size="standard"
        onClose={closeNoteDialog}
      >
        <DialogHeader
          icon={<Music3 />}
          title="Choose Ending Note"
          onClose={closeNoteDialog}
        />
        <DialogContent layout="stack">
          <SettingGroup
            actions={
              <FollowArrangementButton
                isOn={followsSong}
                setting="Ending Note"
                onSelect={() => {
                  update({ rootNote: undefined });
                  closeNoteDialog();
                }}
              />
            }
            label="Note"
          >
            <RootNoteGrid
              ariaLabel="Ending Note"
              isInherited={followsSong}
              value={rootNote}
              onChange={(nextRootNote) => {
                update({ rootNote: nextRootNote });
                closeNoteDialog();
              }}
            />
          </SettingGroup>
        </DialogContent>
      </Dialog>
    </>
  );
}
