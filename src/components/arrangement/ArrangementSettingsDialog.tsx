"use client";

import { SlidersHorizontal } from "lucide-react";
import { RootNoteGrid } from "@/components/music-theory/RootNoteGrid";
import { BarMeterPicker } from "@/components/rhythm/BarMeterPicker";
import { DrumSettingGroup } from "@/components/rhythm/DrumSettingGroup";
import {
  Dialog,
  DialogCloseFooter,
  DialogContent,
  DialogHeader,
} from "@/components/ui/dialog/Dialog";
import { SettingGroup } from "@/components/ui/setting-group/SettingGroup";
import { useAppStore } from "@/stores/appStore";
import {
  type ArrangementConfig,
  type ArrangementEntryConfig,
} from "@/types/arrangement";
import { getArrangementEntryPlayback } from "@/utils/arrangement/arrangementPlayback";
import { BackingNotesPatternPicker } from "./BackingNotesPatternPicker";
import { FollowArrangementButton } from "./FollowArrangementButton";

/**
 * The key, time signature, Backing Notes pattern and drums of the Arrangement
 * or, given a Section, of that Section alone. A Section follows the song until
 * it is given its own.
 */
export function ArrangementSettingsDialog({
  arrangementId,
  isOpen,
  sectionEntryId,
  onClose,
}: {
  arrangementId: string;
  isOpen: boolean;
  sectionEntryId?: string;
  onClose: () => void;
}) {
  const arrangement = useAppStore((state) => state.arrangements[arrangementId]);
  if (!arrangement) return null;

  const entry = arrangement.entries.find(({ id }) => id === sectionEntryId);

  return (
    <Dialog isOpen={isOpen} size="standard" onClose={onClose}>
      <DialogHeader
        icon={<SlidersHorizontal />}
        title={entry ? "Section Settings" : "Arrangement Settings"}
        onClose={onClose}
      />
      <DialogContent layout="stack" menuRhythm="compact">
        <ArrangementSettings arrangement={arrangement} entry={entry} />
      </DialogContent>
      <DialogCloseFooter onClose={onClose} />
    </Dialog>
  );
}

/** Drums come last, so that their finer settings move nothing else. */
function ArrangementSettings({
  arrangement,
  entry,
}: {
  arrangement: ArrangementConfig;
  entry: ArrangementEntryConfig | undefined;
}) {
  const setKey = useAppStore((state) => state.setArrangementKey);
  const setMeter = useAppStore((state) => state.setArrangementMeter);
  const setRhythm = useAppStore((state) => state.setArrangementRhythm);
  const setPattern = useAppStore(
    (state) => state.setArrangementBackingNotesPattern,
  );
  const setEntryPlayback = useAppStore(
    (state) => state.setArrangementEntryPlayback,
  );
  const { backingNotesPattern, key, meter, rhythm } = entry
    ? getArrangementEntryPlayback(arrangement, entry)
    : arrangement;
  const followsKey = entry ? entry.keyOverride === undefined : false;
  const followsMeter = entry ? entry.meterOverride === undefined : false;
  const followsPattern = entry
    ? entry.backingNotesPatternOverride === undefined
    : false;
  const followsRhythm = entry ? entry.rhythmOverride === undefined : false;
  // A Section that wants its own drums most likely wants its Session's.
  const sessionRhythm = arrangement.sections.find(
    ({ id }) => id === entry?.sectionId,
  )?.backingBand.rhythm;

  const updateEntry = (change: Parameters<typeof setEntryPlayback>[2]) => {
    if (entry) setEntryPlayback(arrangement.id, entry.id, change);
  };

  return (
    <>
      <SettingGroup
        actions={
          entry ? (
            <FollowArrangementButton
              isOn={followsKey}
              setting="Key"
              onSelect={() => updateEntry({ keyOverride: undefined })}
            />
          ) : undefined
        }
        label="Key"
      >
        <RootNoteGrid
          ariaLabel="Key"
          isInherited={followsKey}
          value={key}
          onChange={(nextKey) => {
            if (entry) updateEntry({ keyOverride: nextKey });
            else setKey(arrangement.id, nextKey);
          }}
        />
      </SettingGroup>

      <SettingGroup
        actions={
          entry ? (
            <FollowArrangementButton
              isOn={followsMeter}
              setting="Time Signature"
              onSelect={() => updateEntry({ meterOverride: undefined })}
            />
          ) : undefined
        }
        label="Time Signature"
      >
        <BarMeterPicker
          ariaLabel="Time Signature"
          inheritedValue={followsMeter ? meter : undefined}
          value={followsMeter ? undefined : meter}
          onChange={(nextMeter) => {
            if (entry) updateEntry({ meterOverride: nextMeter });
            else setMeter(arrangement.id, nextMeter);
          }}
        />
      </SettingGroup>

      <BackingNotesPatternPicker
        actions={
          entry ? (
            <FollowArrangementButton
              isOn={followsPattern}
              setting="Backing Notes"
              onSelect={() =>
                updateEntry({ backingNotesPatternOverride: undefined })
              }
            />
          ) : undefined
        }
        isInherited={followsPattern}
        pattern={backingNotesPattern}
        onChange={(nextPattern) => {
          if (entry) updateEntry({ backingNotesPatternOverride: nextPattern });
          else setPattern(arrangement.id, nextPattern);
        }}
      />

      <DrumSettingGroup
        actions={
          entry ? (
            <FollowArrangementButton
              isOn={followsRhythm}
              setting="Drums"
              onSelect={() => updateEntry({ rhythmOverride: undefined })}
            />
          ) : undefined
        }
        customStart={
          followsRhythm && sessionRhythm?.mode === "custom"
            ? sessionRhythm
            : undefined
        }
        isInherited={followsRhythm}
        meter={meter}
        rhythm={rhythm}
        onChange={(nextRhythm) => {
          if (entry) updateEntry({ rhythmOverride: nextRhythm });
          else setRhythm(arrangement.id, nextRhythm);
        }}
      />
    </>
  );
}
