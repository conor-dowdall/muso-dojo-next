"use client";

import { TransportRow } from "@/components/transport/TransportRow";
import { Heading } from "@/components/ui/typography/Heading";
import { useArrangementEndingTransport } from "@/hooks/audio/useArrangementEndingTransport";

/** Names and plays the Ending, from the same place a Section is played. */
export function ArrangementEndingBar({
  arrangementId,
}: {
  arrangementId: string;
}) {
  const transport = useArrangementEndingTransport(arrangementId);

  return (
    <TransportRow
      actionsLabel="Ending actions"
      play={{
        disabled: !transport.canPlay,
        isPlaying: transport.isActive,
        label: transport.isActive ? "Stop Ending" : "Play Ending",
        onToggle: transport.togglePlayback,
      }}
      title={<Heading as="h2">Ending</Heading>}
    />
  );
}
