"use client";

import { type ReactNode } from "react";
import { ListMusic, Plus } from "lucide-react";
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
import { type SessionConfig } from "@/types/session";
import { getArrangementSectionSourceStatus } from "@/utils/arrangement/arrangementSectionSource";
import { formatValueSummary } from "@/utils/valueSummary";

function getSubtitle(session: SessionConfig) {
  return getSessionSubtitle(
    session.parts.map(createSessionPartSummary),
    session.tempoBpm ?? 80,
  );
}

/**
 * Chooses the Session for a Section. Without a target it adds a new Section;
 * with one it replaces, or updates, that Section's captured Session.
 */
export function ArrangementSessionDialog({
  arrangementId,
  isOpen,
  progressionChoice,
  target,
  onAfterClose,
  onChoose,
  onClose,
  restoreFocusOnClose,
}: {
  arrangementId: string;
  isOpen: boolean;
  /** The other way to add a Section, without a Session. */
  progressionChoice?: ReactNode;
  target?: { sectionId: string; sectionLabel: string };
  onAfterClose?: () => void;
  onChoose: (sessionId: string) => void;
  onClose: () => void;
  restoreFocusOnClose?: boolean;
}) {
  const arrangement = useAppStore((state) => state.arrangements[arrangementId]);
  const sessions = useAppStore((state) => state.sessions);
  const addSession = useAppStore((state) => state.addSession);
  const section = arrangement?.sections.find(
    ({ id }) => id === target?.sectionId,
  );
  const sectionUseCount =
    arrangement?.entries.filter(({ sectionId }) => sectionId === section?.id)
      .length ?? 0;
  const sessionList = Object.values(sessions);

  return (
    <ObjectMenuDialog
      icon={target ? <ListMusic /> : <Plus />}
      isOpen={isOpen}
      restoreFocusOnClose={restoreFocusOnClose}
      title={target ? "Change Session" : "Add Section"}
      onAfterClose={onAfterClose}
      onClose={onClose}
    >
      {progressionChoice}
      <DisclosureListGroup>
        {progressionChoice ? (
          <Heading as="h3" size="xs" variant="muted">
            From a Session
          </Heading>
        ) : null}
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
                onClick={() => onChoose(session.id)}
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
              onClick={() => onChoose(session.id)}
            />
          );
        })}
      </DisclosureListGroup>
    </ObjectMenuDialog>
  );
}
