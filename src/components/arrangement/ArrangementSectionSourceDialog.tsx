"use client";

import { useState } from "react";
import { type RootNote } from "@musodojo/music-theory-data";
import { Plus, Replace } from "lucide-react";
import { ChordProgressionPicker } from "@/components/music-theory/ChordProgressionPicker";
import { RootNoteGrid } from "@/components/music-theory/RootNoteGrid";
import { ChoiceSwitch } from "@/components/ui/choice-switch/ChoiceSwitch";
import {
  Dialog,
  DialogCloseFooter,
  DialogContent,
  DialogHeader,
} from "@/components/ui/dialog/Dialog";
import { SettingGroup } from "@/components/ui/setting-group/SettingGroup";
import {
  DisclosureList,
  DisclosureListAction,
  DisclosureListChoice,
} from "@/components/ui/disclosure-list/DisclosureList";
import { Text } from "@/components/ui/typography/Text";
import {
  createSessionPartSummary,
  getSessionSubtitle,
} from "@/components/session/sessionManagementFormatting";
import { useAppStore } from "@/stores/appStore";
import { type ChordProgressionSelection } from "@/types/custom-chord-progression";
import { type SessionConfig } from "@/types/session";
import { getArrangementEntryPlayback } from "@/utils/arrangement/arrangementPlayback";
import { getArrangementSectionSourceStatus } from "@/utils/arrangement/arrangementSectionSource";
import { formatValueSummary } from "@/utils/valueSummary";

const sources = [
  { label: "Chord Progression", value: "progression" },
  { label: "Session", value: "session" },
] as const;

function getSubtitle(session: SessionConfig) {
  return getSessionSubtitle(
    session.parts.map(createSessionPartSummary),
    session.tempoBpm ?? 80,
  );
}

/**
 * Chooses what a Section is made from: a Chord Progression or a Session, either
 * of which can take the other's place. Without a target it adds a new Section,
 * and the first one also chooses the song's key. With one it changes, or
 * updates, that Section.
 */
export function ArrangementSectionSourceDialog({
  arrangementId,
  isOpen,
  target,
  onAfterClose,
  onChooseProgression,
  onChooseSession,
  onClose,
  restoreFocusOnClose,
}: {
  arrangementId: string;
  isOpen: boolean;
  target?: { entryId: string; sectionLabel: string };
  onAfterClose?: () => void;
  onChooseProgression: (
    selection: ChordProgressionSelection,
    key: RootNote,
  ) => void;
  onChooseSession: (sessionId: string) => void;
  onClose: () => void;
  restoreFocusOnClose?: boolean;
}) {
  const arrangement = useAppStore((state) => state.arrangements[arrangementId]);
  const sessions = useAppStore((state) => state.sessions);
  const addSession = useAppStore((state) => state.addSession);
  const lastUsedKey = useAppStore(
    (state) => state.dojoSettings.sessionMaterialCreationDefaults?.rootNote,
  );
  const [chosenKey, setChosenKey] = useState<RootNote>();
  const [chosenSource, setChosenSource] =
    useState<(typeof sources)[number]["value"]>();
  const savedProgressions = useAppStore(
    (state) => state.dojoSettings.customChordProgressions,
  );
  if (!arrangement) return null;

  const entry = arrangement.entries.find(({ id }) => id === target?.entryId);
  const section = arrangement.sections.find(
    ({ id }) => id === entry?.sectionId,
  );
  // Starts where this Section, or the last one added, came from.
  const likeSection =
    section ??
    arrangement.sections.find(
      ({ id }) => id === arrangement.entries.at(-1)?.sectionId,
    );
  const source =
    chosenSource ?? (likeSection?.source ? "session" : "progression");
  const currentProgression =
    section && !section.source
      ? section.parts[0]?.authoredProgression?.source
      : undefined;
  const currentCustom =
    currentProgression?.kind === "custom"
      ? savedProgressions?.find(({ name }) => name === currentProgression.name)
      : undefined;
  const sectionUseCount = arrangement.entries.filter(
    ({ sectionId }) => sectionId === section?.id,
  ).length;
  const sessionList = Object.values(sessions);
  const isFirst = arrangement.entries.length === 0;
  const songKey = isFirst
    ? (chosenKey ?? lastUsedKey ?? arrangement.key)
    : arrangement.key;
  const key = entry
    ? getArrangementEntryPlayback(arrangement, entry).key
    : songKey;

  return (
    <Dialog
      isOpen={isOpen}
      restoreFocusOnClose={restoreFocusOnClose}
      size="wide"
      onAfterClose={onAfterClose}
      onClose={onClose}
    >
      <DialogHeader
        icon={target ? <Replace /> : <Plus />}
        title={target ? "Change Section" : "Add Section"}
        onClose={onClose}
      />
      <DialogContent keepsHeight layout="stack" menuRhythm="standard">
        <ChoiceSwitch
          ariaLabel="What to make it from"
          choices={sources}
          value={source}
          onChange={setChosenSource}
        />
        {source === "progression" ? (
          <>
            {isFirst ? (
              <SettingGroup label="Key">
                <RootNoteGrid
                  ariaLabel="Key"
                  value={key}
                  onChange={setChosenKey}
                />
              </SettingGroup>
            ) : null}
            <ChordProgressionPicker
              selectedPreviewKind="current"
              // Choosing it again brings in any changes made since.
              selectedSelectBehavior="enabled"
              value={
                currentProgression?.kind === "built-in"
                  ? currentProgression
                  : currentCustom && {
                      kind: "custom",
                      progressionId: currentCustom.id,
                    }
              }
              onChange={(selection) => onChooseProgression(selection, key)}
            />
          </>
        ) : (
          <DisclosureList aria-label="Sessions" role="group">
            {sessionList.length === 0 ? (
              <>
                <Text as="p" size="sm" variant="muted">
                  No Sessions Yet
                </Text>
                <DisclosureListAction
                  icon={<Plus />}
                  label="New Session"
                  onClick={() => addSession()}
                />
              </>
            ) : null}
            {sessionList.map((session) => {
              const isEmpty = session.parts.length === 0;

              if (!target || !section) {
                return (
                  <DisclosureListAction
                    key={session.id}
                    aria-label={`Add ${session.name}`}
                    disabled={isEmpty}
                    label={session.name}
                    preventConcurrentClicks
                    subtitle={getSubtitle(session)}
                    onClick={() => onChooseSession(session.id)}
                  />
                );
              }

              const selected = section.source?.sessionId === session.id;
              const changed =
                selected &&
                getArrangementSectionSourceStatus(section, session) !==
                  "current";
              const canUpdate = changed && !isEmpty;
              const updatesSeveral = canUpdate && sectionUseCount > 1;

              return (
                <DisclosureListChoice
                  key={session.id}
                  aria-label={
                    canUpdate
                      ? `Update ${target.sectionLabel} from ${session.name}${updatesSeveral ? `. Updates ${sectionUseCount} positions` : ""}`
                      : selected
                        ? `Current Session: ${session.name}`
                        : `Use ${session.name} for ${target.sectionLabel}`
                  }
                  disabled={isEmpty}
                  label={session.name}
                  preventConcurrentClicks
                  selected={selected}
                  selectedPreviewKind="current"
                  selectedPreviewLabel={canUpdate ? "Update" : undefined}
                  subtitle={formatValueSummary([
                    changed ? "Changed Since Added" : undefined,
                    updatesSeveral
                      ? `Updates ${sectionUseCount} Positions`
                      : undefined,
                    changed && isEmpty
                      ? "No Parts to Update"
                      : getSubtitle(session),
                  ])}
                  onClick={() => onChooseSession(session.id)}
                />
              );
            })}
          </DisclosureList>
        )}
      </DialogContent>
      <DialogCloseFooter onClose={onClose} />
    </Dialog>
  );
}
