"use client";

import { useState } from "react";
import { Music3 } from "lucide-react";
import { RootNotePicker } from "@/components/music-theory/RootNotePicker";
import { TransportRow } from "@/components/transport/TransportRow";
import { Button } from "@/components/ui/buttons/Button";
import { ChoiceModeControl } from "@/components/ui/choice-mode-control/ChoiceModeControl";
import {
  Dialog,
  DialogContent,
  DialogHeader,
} from "@/components/ui/dialog/Dialog";
import { Heading } from "@/components/ui/typography/Heading";
import { Text } from "@/components/ui/typography/Text";
import { useArrangementEndingTransport } from "@/hooks/audio/useArrangementEndingTransport";
import { useAppStore } from "@/stores/appStore";
import { type ArrangementConfig } from "@/types/arrangement";
import { createArrangementEndingSeed } from "@/utils/arrangement/arrangementEnding";
import {
  getArrangementFinish,
  type ArrangementFinish,
} from "./arrangementSectionPresentation";
import styles from "./ArrangementWorkspace.module.css";

const finishOptions = [
  { ariaLabel: "Finish with an Ending", label: "Ending", value: "ending" },
  { ariaLabel: "Repeat the Arrangement", label: "Repeat", value: "repeat" },
  { ariaLabel: "Finish without an Ending", label: "None", value: "none" },
] as const;

/**
 * What happens after the last Section. The sound and octave come from the
 * song's own bass when an Ending is made, so the note is the only choice.
 */
export function ArrangementEndingBar({
  arrangement,
  firstTitle,
  lastTitle,
}: {
  arrangement: ArrangementConfig;
  firstTitle: string;
  lastTitle: string;
}) {
  const transport = useArrangementEndingTransport(arrangement.id);
  const setEnding = useAppStore((state) => state.setArrangementEnding);
  const setPlaybackMode = useAppStore(
    (state) => state.setArrangementPlaybackMode,
  );
  const [isNoteDialogOpen, setIsNoteDialogOpen] = useState(false);
  const { ending } = arrangement;
  const finish = getArrangementFinish(arrangement);

  const chooseFinish = (next: ArrangementFinish) => {
    if (next === finish) return;
    setPlaybackMode(arrangement.id, next === "repeat" ? "loop" : "once");
    // Repeating leaves the Ending in place, ready for when it is wanted.
    if (next === "ending") {
      setEnding(
        arrangement.id,
        ending ?? createArrangementEndingSeed(arrangement),
      );
    } else if (next === "none") {
      setEnding(arrangement.id, undefined);
    }
  };

  return (
    <>
      <div aria-label="Ending" className={styles.target} role="group">
        <TransportRow
          actionsLabel="Ending actions"
          play={{
            disabled: finish !== "ending" || !transport.canPlay,
            isPlaying: transport.isActive,
            label: transport.isActive ? "Stop Ending" : "Play Ending",
            onToggle: transport.togglePlayback,
          }}
          title={<Heading as="h2">Ending</Heading>}
        >
          <ChoiceModeControl
            ariaLabel="After the last Section"
            options={finishOptions}
            size="lg"
            value={finish}
            onChange={chooseFinish}
          />
        </TransportRow>
        <div className={styles.finishDetail}>
          <Text as="p" size="sm" variant="muted">
            {finish === "ending"
              ? "Ends on"
              : finish === "repeat"
                ? `Goes back to ${firstTitle}.`
                : `Stops after ${lastTitle}.`}
          </Text>
          {finish === "ending" && ending ? (
            <Button
              aria-haspopup="dialog"
              aria-label={`Change ending note. Current: ${ending.rootNote}`}
              className={styles.endingNoteButton}
              label={ending.rootNote}
              size="lg"
              onClick={() => setIsNoteDialogOpen(true)}
            />
          ) : null}
        </div>
      </div>

      {ending ? (
        <Dialog
          isOpen={isNoteDialogOpen}
          size="compact"
          onClose={() => setIsNoteDialogOpen(false)}
        >
          <DialogHeader
            icon={<Music3 />}
            title="Choose Ending Note"
            onClose={() => setIsNoteDialogOpen(false)}
          />
          <DialogContent>
            <RootNotePicker
              value={ending.rootNote}
              onChange={(rootNote) => {
                setEnding(arrangement.id, { ...ending, rootNote });
                setIsNoteDialogOpen(false);
              }}
            />
          </DialogContent>
        </Dialog>
      ) : null}
    </>
  );
}
