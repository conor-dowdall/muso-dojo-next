"use client";

import { AudioLines } from "lucide-react";
import { BackingNotesPatternDisclosureItem } from "@/components/session/BackingNotesPatternDisclosureItem";
import { DisclosureListChoice } from "@/components/ui/disclosure-list/DisclosureList";
import { useAppStore } from "@/stores/appStore";
import {
  type PartBandSourceConfig,
  type SessionBackingBandConfig,
} from "@/types/session";
import { getBackingNotesPatternLabel } from "@/utils/music-part/backingNotesPattern";

/** Lets one Part play the band's Backing Notes more or less often. */
export function PartBackingNotesPatternItem({
  isOpen,
  onToggle,
  partId,
  sessionBackingBand: { looper },
  sessionId,
  source,
}: {
  isOpen: boolean;
  onToggle: () => void;
  partId: string;
  sessionBackingBand: SessionBackingBandConfig;
  sessionId: string;
  source: PartBandSourceConfig;
}) {
  const ownPattern = useAppStore(
    (state) =>
      state.sessions[sessionId]?.parts.find(({ id }) => id === partId)
        ?.backingNotesPattern,
  );
  const setPattern = useAppStore((state) => state.setPartBackingNotesPattern);
  const isUsed = source.mode === "session" && looper.enabled;

  return (
    <BackingNotesPatternDisclosureItem
      disabled={!isUsed}
      follow={{
        choice: (
          <DisclosureListChoice
            label="Session"
            selected={!ownPattern}
            selectedPreviewKind="current"
            subtitle={getBackingNotesPatternLabel(looper.pattern)}
            onClick={() => setPattern(sessionId, partId, undefined)}
          />
        ),
        isOn: !ownPattern,
      }}
      icon={<AudioLines />}
      isOpen={isOpen}
      pattern={ownPattern ?? looper.pattern}
      subtitle={
        isUsed
          ? `Set by ${ownPattern ? "This Part" : "Session"}`
          : source.mode === "module"
            ? "Not Used by the Looper"
            : "Backing Notes Are Off"
      }
      onChange={(pattern) => setPattern(sessionId, partId, pattern)}
      onToggle={onToggle}
    />
  );
}
