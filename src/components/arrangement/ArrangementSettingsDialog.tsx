"use client";

import { Music2, Music3, SlidersHorizontal, Timer } from "lucide-react";
import { RootNotePicker } from "@/components/music-theory/RootNotePicker";
import { BarMeterPicker } from "@/components/rhythm/BarMeterPicker";
import { BackingNotesPatternDisclosureItem } from "@/components/session/BackingNotesPatternDisclosureItem";
import { BandRhythmDisclosureItem } from "@/components/session/BandRhythmDisclosureItem";
import { getBandRhythmName } from "@/components/session/backingBandSummaries";
import { Button } from "@/components/ui/buttons/Button";
import {
  DisclosureListGroup,
  DisclosureListItem,
  useDisclosureList,
} from "@/components/ui/disclosure-list/DisclosureList";
import { ObjectMenuDialog } from "@/components/ui/object-menu";
import { useAppStore } from "@/stores/appStore";
import { type ArrangementEntryConfig } from "@/types/arrangement";
import {
  getArrangementEntryPlayback,
  resolveArrangementEntrySection,
} from "@/utils/arrangement/arrangementPlayback";
import { getBackingNotesPatternLabel } from "@/utils/music-part/backingNotesPattern";
import { formatBarMeter } from "@/utils/rhythm/barMeter";
import styles from "./ArrangementSettingsDialog.module.css";

const FOLLOWING = "Follows Arrangement";
const OWN = "This Section Only";

/**
 * The key, time signature, rhythm and Backing Notes pattern of the Arrangement
 * or, given a Section, of that Section alone. A Section follows the song until it is given its own.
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
  const setKey = useAppStore((state) => state.setArrangementKey);
  const setMeter = useAppStore((state) => state.setArrangementMeter);
  const setRhythm = useAppStore((state) => state.setArrangementRhythm);
  const setPattern = useAppStore(
    (state) => state.setArrangementBackingNotesPattern,
  );
  const setEntryPlayback = useAppStore(
    (state) => state.setArrangementEntryPlayback,
  );
  const disclosure = useDisclosureList<"key" | "meter" | "pattern" | "rhythm">(
    null,
  );
  if (!arrangement) return null;

  const entry = arrangement.entries.find(({ id }) => id === sectionEntryId);
  const section = entry && resolveArrangementEntrySection(arrangement, entry);
  const { backingNotesPattern, key, meter, rhythm } = entry
    ? getArrangementEntryPlayback(arrangement, entry)
    : arrangement;
  const updateEntry = (
    change: Parameters<typeof setEntryPlayback>[2],
    target: ArrangementEntryConfig,
  ) => setEntryPlayback(arrangementId, target.id, change);
  const describe = (override: unknown) =>
    entry ? (override === undefined ? FOLLOWING : OWN) : undefined;
  // A Section that wants its own rhythm most likely wants its Session's.
  const sessionRhythm = arrangement.sections.find(
    ({ id }) => id === entry?.sectionId,
  )?.backingBand.rhythm;

  return (
    <ObjectMenuDialog
      icon={<SlidersHorizontal />}
      isOpen={isOpen}
      size="standard"
      title={entry ? "Section Settings" : "Arrangement Settings"}
      onClose={onClose}
    >
      <DisclosureListGroup>
        <DisclosureListItem
          ariaLabel={`Key. Current: ${key}${entry ? `. ${describe(entry.keyOverride)}` : ""}`}
          icon={<Music3 />}
          isOpen={disclosure.isOpen("key")}
          label="Key"
          panelVariant="menu"
          preview={key}
          subtitle={describe(entry?.keyOverride)}
          onToggle={() => disclosure.toggleChoice("key")}
        >
          <div className={styles.choice}>
            {entry ? (
              <FollowButton
                isOn={entry.keyOverride === undefined}
                value={arrangement.key}
                onSelect={() => {
                  updateEntry({ keyOverride: undefined }, entry);
                  disclosure.closeChoice("key");
                }}
              />
            ) : null}
            <RootNotePicker
              value={entry && !entry.keyOverride ? "" : key}
              onChange={(nextKey) => {
                if (entry) updateEntry({ keyOverride: nextKey }, entry);
                else setKey(arrangementId, nextKey);
                disclosure.closeChoice("key");
              }}
            />
          </div>
        </DisclosureListItem>

        <DisclosureListItem
          ariaLabel={`Time Signature. Current: ${formatBarMeter(meter)}${entry ? `. ${describe(entry.meterOverride)}` : ""}`}
          icon={<Timer />}
          isOpen={disclosure.isOpen("meter")}
          label="Time Signature"
          panelVariant="menu"
          preview={formatBarMeter(meter)}
          subtitle={describe(entry?.meterOverride)}
          onToggle={() => disclosure.toggleChoice("meter")}
        >
          <div className={styles.choice}>
            {entry ? (
              <FollowButton
                isOn={entry.meterOverride === undefined}
                value={formatBarMeter(arrangement.meter)}
                onSelect={() => {
                  updateEntry({ meterOverride: undefined }, entry);
                  disclosure.closeChoice("meter");
                }}
              />
            ) : null}
            <BarMeterPicker
              ariaLabel={`Time signature for this ${entry ? "Section" : "Arrangement"}`}
              value={entry ? entry.meterOverride : meter}
              onChange={(nextMeter) => {
                if (!nextMeter) return;
                if (entry) updateEntry({ meterOverride: nextMeter }, entry);
                else setMeter(arrangementId, nextMeter);
                disclosure.closeChoice("meter");
              }}
            />
          </div>
        </DisclosureListItem>

        <BandRhythmDisclosureItem
          follow={
            entry
              ? {
                  isOn: entry.rhythmOverride === undefined,
                  choice: (
                    <FollowButton
                      isOn={entry.rhythmOverride === undefined}
                      value={getBandRhythmName(arrangement.rhythm)}
                      onSelect={() =>
                        updateEntry({ rhythmOverride: undefined }, entry)
                      }
                    />
                  ),
                  mode: arrangement.rhythm.mode,
                }
              : undefined
          }
          isOpen={disclosure.isOpen("rhythm")}
          meter={meter}
          parts={
            section?.parts ?? arrangement.sections.flatMap(({ parts }) => parts)
          }
          rhythm={
            entry && !entry.rhythmOverride && sessionRhythm?.mode === "custom"
              ? sessionRhythm
              : rhythm
          }
          scope={entry ? "Section" : "Arrangement"}
          subtitle={describe(entry?.rhythmOverride)}
          onChange={(nextRhythm) => {
            if (entry) updateEntry({ rhythmOverride: nextRhythm }, entry);
            else setRhythm(arrangementId, nextRhythm);
          }}
          onToggle={() => disclosure.toggleChoice("rhythm")}
        />

        <BackingNotesPatternDisclosureItem
          follow={
            entry
              ? {
                  isOn: entry.backingNotesPatternOverride === undefined,
                  choice: (
                    <FollowButton
                      isOn={entry.backingNotesPatternOverride === undefined}
                      value={getBackingNotesPatternLabel(
                        arrangement.backingNotesPattern,
                      )}
                      onSelect={() =>
                        updateEntry(
                          { backingNotesPatternOverride: undefined },
                          entry,
                        )
                      }
                    />
                  ),
                }
              : undefined
          }
          icon={<Music2 />}
          isOpen={disclosure.isOpen("pattern")}
          label="Backing Notes"
          pattern={backingNotesPattern}
          subtitle={describe(entry?.backingNotesPatternOverride)}
          onChange={(nextPattern) => {
            if (entry)
              updateEntry({ backingNotesPatternOverride: nextPattern }, entry);
            else setPattern(arrangementId, nextPattern);
          }}
          onToggle={() => disclosure.toggleChoice("pattern")}
        />
      </DisclosureListGroup>
    </ObjectMenuDialog>
  );
}

function FollowButton({
  isOn,
  value,
  onSelect,
}: {
  isOn: boolean;
  value: string;
  onSelect: () => void;
}) {
  return (
    <Button
      label={`Follow Arrangement, ${value}`}
      selected={isOn}
      size="lg"
      onClick={onSelect}
    />
  );
}
