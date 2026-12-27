"use client";

import { Gauge } from "lucide-react";
import { SessionTempoEditor } from "@/components/session/SessionTempoEditor";
import { Button } from "@/components/ui/buttons/Button";
import {
  Dialog,
  DialogCloseFooter,
  DialogContent,
  DialogContentSection,
  DialogHeader,
} from "@/components/ui/dialog/Dialog";
import { Text } from "@/components/ui/typography/Text";
import { useAppStore } from "@/stores/appStore";
import { formatTempo, TEMPO_UNIT } from "@/utils/formatTempo";

/**
 * Tempo for the Arrangement or, given a Section, for that Section alone.
 * Changing a Section's tempo is what gives it its own.
 */
export function ArrangementTempoDialog({
  arrangementId,
  isOpen,
  section,
  onClose,
}: {
  arrangementId: string;
  isOpen: boolean;
  section?: { entryId: string; title: string };
  onClose: () => void;
}) {
  const arrangement = useAppStore((state) => state.arrangements[arrangementId]);
  const setTempo = useAppStore((state) => state.setArrangementTempoBpm);
  const setOverride = useAppStore(
    (state) => state.setArrangementEntryTempoOverrideBpm,
  );
  if (!arrangement) return null;

  const override = arrangement.entries.find(
    ({ id }) => id === section?.entryId,
  )?.tempoOverrideBpm;

  return (
    <Dialog isOpen={isOpen} size="standard" onClose={onClose}>
      <DialogHeader
        icon={<Gauge />}
        title={section ? "Section Tempo" : "Arrangement Tempo"}
        onClose={onClose}
      />
      <DialogContent layout="stack">
        <DialogContentSection
          ariaLabel={section ? "Section tempo" : "Arrangement tempo"}
        >
          <SessionTempoEditor
            label={`Tempo (${TEMPO_UNIT}) for ${section?.title ?? arrangement.name}`}
            tempoBpm={override ?? arrangement.tempoBpm}
            onTempoBpmChange={(tempoBpm) => {
              if (section) {
                setOverride(arrangementId, section.entryId, tempoBpm);
              } else {
                setTempo(arrangementId, tempoBpm);
              }
            }}
          />
        </DialogContentSection>
        {section ? (
          override === undefined ? (
            <Text as="p" size="sm" variant="muted">
              Following the Arrangement. Change it to give this Section its own
              tempo.
            </Text>
          ) : (
            <Button
              label={`Follow Arrangement, ${formatTempo(arrangement.tempoBpm)}`}
              size="lg"
              onClick={() =>
                setOverride(arrangementId, section.entryId, undefined)
              }
            />
          )
        ) : null}
      </DialogContent>
      <DialogCloseFooter onClose={onClose} />
    </Dialog>
  );
}
