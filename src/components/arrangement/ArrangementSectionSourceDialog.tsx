"use client";

import { useState } from "react";
import { type RootNote } from "@musodojo/music-theory-data";
import { Music3, Plus, Replace } from "lucide-react";
import { AddToSessionRootNoteItem } from "@/components/session/AddToSessionRootNoteItem";
import {
  DisclosureListAction,
  DisclosureListChoice,
  DisclosureListGroup,
} from "@/components/ui/disclosure-list/DisclosureList";
import { ObjectMenuDialog } from "@/components/ui/object-menu";
import { Text } from "@/components/ui/typography/Text";
import {
  createSessionPartSummary,
  getSessionSubtitle,
} from "@/components/session/sessionManagementFormatting";
import { Heading } from "@/components/ui/typography/Heading";
import { useAppStore } from "@/stores/appStore";
import { type ChordProgressionSelection } from "@/types/custom-chord-progression";
import { type SessionConfig } from "@/types/session";
import { getArrangementEntryPlayback } from "@/utils/arrangement/arrangementPlayback";
import { getArrangementSectionSourceStatus } from "@/utils/arrangement/arrangementSectionSource";
import { formatValueSummary } from "@/utils/valueSummary";
import { ArrangementProgressionPicker } from "./ArrangementProgressionPicker";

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
  const [isKeyOpen, setIsKeyOpen] = useState(false);
  if (!arrangement) return null;

  const entry = arrangement.entries.find(({ id }) => id === target?.entryId);
  const section = arrangement.sections.find(
    ({ id }) => id === entry?.sectionId,
  );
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
    <ObjectMenuDialog
      icon={target ? <Replace /> : <Plus />}
      isOpen={isOpen}
      restoreFocusOnClose={restoreFocusOnClose}
      title={target ? "Change Section" : "Add Section"}
      onAfterClose={onAfterClose}
      onClose={onClose}
    >
      <DisclosureListGroup>
        <Heading as="h3" size="xs" variant="muted">
          From a Chord Progression
        </Heading>
        {isFirst ? (
          <AddToSessionRootNoteItem
            icon={<Music3 />}
            isOpen={isKeyOpen}
            label="Key"
            selectedRootNote={key}
            value={key}
            onChange={(nextKey) => {
              setChosenKey(nextKey);
              setIsKeyOpen(false);
            }}
            onToggle={() => setIsKeyOpen((open) => !open)}
          />
        ) : null}
        <ArrangementProgressionPicker
          current={
            section && !section.source
              ? section.parts[0]?.authoredProgression?.source
              : undefined
          }
          rootNote={key}
          onChoose={(selection) => onChooseProgression(selection, key)}
        />
      </DisclosureListGroup>
      <DisclosureListGroup>
        <Heading as="h3" size="xs" variant="muted">
          From a Session
        </Heading>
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
            getArrangementSectionSourceStatus(section, session) !== "current";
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
      </DisclosureListGroup>
    </ObjectMenuDialog>
  );
}
