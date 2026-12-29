"use client";

import { useMemo } from "react";
import { Timer } from "lucide-react";
import { BarMeterPicker } from "@/components/rhythm/BarMeterPicker";
import { getRhythmBeatsLabel } from "@/components/rhythm/rhythmRecipeControls";
import {
  DisclosureList,
  DisclosureListChoice,
  DisclosureListItem,
} from "@/components/ui/disclosure-list/DisclosureList";
import { useAppStore } from "@/stores/appStore";
import { type SessionBackingBandConfig } from "@/types/session";
import { resolvePartBackingBand } from "@/utils/music-part/resolvePartBackingBand";
import { formatBarMeter } from "@/utils/rhythm/barMeter";

/** Shows what sets how long a Part lasts, and lets something else do it. */
export function PartLengthDisclosureItem({
  isOpen,
  onToggle,
  partId,
  rhythmLabel,
  sessionBackingBand,
  sessionId,
}: {
  isOpen: boolean;
  onToggle: () => void;
  partId: string;
  /** Names the Part's Rhythm Source, when that is a module of its own. */
  rhythmLabel?: string;
  sessionBackingBand: SessionBackingBandConfig;
  sessionId: string;
}) {
  const part = useAppStore((state) =>
    state.sessions[sessionId]?.parts.find(({ id }) => id === partId),
  );
  const setLeader = useAppStore((state) => state.setPartLengthLeader);
  const setBarMeter = useAppStore((state) => state.setPartBarMeter);
  const band = useMemo(
    () => part && resolvePartBackingBand(part, sessionBackingBand),
    [part, sessionBackingBand],
  );
  if (!part || !band) return null;

  const { fillsBar, lengthLeader, meterReadout } = band;
  const place = fillsBar ? "Part" : "Bar";
  const leaderLabel = {
    part: `This ${place}`,
    rhythm: rhythmLabel ?? "Rhythm",
    session: "Session",
  }[lengthLeader];

  return (
    <DisclosureListItem
      ariaLabel={`${place} Length. Current: ${meterReadout.title}, set by ${leaderLabel}`}
      icon={<Timer />}
      isOpen={isOpen}
      label={`${place} Length`}
      panelVariant="menu"
      preview={meterReadout.title}
      subtitle={`Set by ${leaderLabel}`}
      onToggle={onToggle}
    >
      <DisclosureList density="compact">
        <DisclosureListChoice
          label="Session"
          selected={lengthLeader === "session"}
          selectedPreviewKind="current"
          subtitle={formatBarMeter(sessionBackingBand.meter)}
          onClick={() => setLeader(sessionId, partId, "session")}
        />
        {rhythmLabel && fillsBar ? (
          <DisclosureListChoice
            label={rhythmLabel}
            selected={lengthLeader === "rhythm"}
            selectedPreviewKind="current"
            subtitle={
              lengthLeader === "rhythm"
                ? getRhythmBeatsLabel(band.barRhythm.beats)
                : "Its Own Number of Beats"
            }
            onClick={() => setLeader(sessionId, partId, "rhythm")}
          />
        ) : null}
        <DisclosureListChoice
          label={`This ${place}`}
          selected={lengthLeader === "part"}
          selectedPreviewKind="current"
          subtitle="Its Own Time Signature"
          onClick={() => setLeader(sessionId, partId, "part")}
        />
      </DisclosureList>
      {lengthLeader === "part" ? (
        <BarMeterPicker
          ariaLabel={`Time signature for this ${place}`}
          offersSame={false}
          value={part.barMeter}
          onChange={(meter) => setBarMeter(sessionId, partId, meter)}
        />
      ) : null}
    </DisclosureListItem>
  );
}
