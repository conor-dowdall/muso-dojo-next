"use client";

import { Gauge } from "lucide-react";
import { DisclosureListActionItem } from "@/components/ui/disclosure-list/DisclosureList";
import { SessionTempoEditor } from "@/components/session/SessionTempoEditor";
import { formatTempo, TEMPO_UNIT } from "@/utils/formatTempo";

export function TempoActionItem({
  entityKind,
  item,
  isOpen,
  onTempoBpmChange,
  onBeforeOpen,
  onToggle,
}: {
  entityKind: "arrangement" | "session";
  item: {
    id: string;
    name: string;
    tempoBpm: number;
  };
  isOpen: boolean;
  onTempoBpmChange: (id: string, tempoBpm: number) => void;
  onBeforeOpen?: () => void;
  onToggle: () => void;
}) {
  return (
    <DisclosureListActionItem
      ariaLabel={`Set tempo for ${item.name} ${entityKind}. Current: ${formatTempo(item.tempoBpm)}`}
      icon={<Gauge />}
      isOpen={isOpen}
      keepMounted
      label="Tempo"
      preview={formatTempo(item.tempoBpm)}
      onToggle={() => {
        if (!isOpen) onBeforeOpen?.();
        onToggle();
      }}
    >
      <SessionTempoEditor
        label={`Tempo (${TEMPO_UNIT}) for ${item.name}`}
        tempoBpm={item.tempoBpm}
        onTempoBpmChange={(tempoBpm) => onTempoBpmChange(item.id, tempoBpm)}
      />
    </DisclosureListActionItem>
  );
}
