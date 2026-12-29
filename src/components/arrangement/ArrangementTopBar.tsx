"use client";

import { useRef, useState } from "react";
import { Ellipsis, Settings2 } from "lucide-react";
import { partSequenceCoordinator } from "@/audio";
import { DojoSettingsDialog } from "@/components/dojo-settings/DojoSettingsDialog";
import { TransportRow } from "@/components/transport/TransportRow";
import { Dialog } from "@/components/ui/dialog/Dialog";
import {
  DisclosureListAction,
  DisclosureListGroup,
} from "@/components/ui/disclosure-list/DisclosureList";
import { InlineRenameActionItem } from "@/components/ui/inline-rename/InlineRenameActionItem";
import { ObjectMenuDialog } from "@/components/ui/object-menu";
import { Heading } from "@/components/ui/typography/Heading";
import { WorkspaceLibraryMenuAction } from "@/components/workspace/WorkspaceLibraryMenuAction";
import { type useArrangementTransport } from "@/hooks/audio/useArrangementTransport";
import { useAppStore } from "@/stores/appStore";
import { normalizeEntityNameForComparison } from "@/stores/app-store/entityIds";
import { formatTempo } from "@/utils/formatTempo";
import { ArrangementSettingsButton } from "./ArrangementSettingsButton";
import { ArrangementSettingsDialog } from "./ArrangementSettingsDialog";
import { ArrangementTempoDialog } from "./ArrangementTempoDialog";

/**
 * The whole song: its name, how it goes, and the controls that play it. Everything reached less often lives in the menu.
 */
export function ArrangementTopBar({
  arrangementId,
  transport,
  onOpenLibrary,
}: {
  arrangementId: string;
  transport: ReturnType<typeof useArrangementTransport>;
  onOpenLibrary: (returnFocusTo?: HTMLElement | null) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [menuDestination, setMenuDestination] = useState<
    "library" | "settings" | undefined
  >();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [songSettingsOpen, setSongSettingsOpen] = useState(false);
  const [tempoOpen, setTempoOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const arrangement = useAppStore((state) => state.arrangements[arrangementId]);
  const arrangements = useAppStore((state) => state.arrangements);
  const renameArrangement = useAppStore((state) => state.renameArrangement);
  const setPlaybackMode = useAppStore(
    (state) => state.setArrangementPlaybackMode,
  );
  if (!arrangement) return null;

  const loops = arrangement.playbackMode === "loop";
  const closeMenu = () => {
    setMenuOpen(false);
    setRenameOpen(false);
  };

  return (
    <>
      <header
        onKeyDownCapture={transport.shortcuts.onKeyDownCapture}
        onPointerDownCapture={transport.shortcuts.onPointerDownCapture}
      >
        <TransportRow
          actionsLabel="Arrangement actions"
          loop={{
            isOn: loops,
            label: "Loop Arrangement",
            onToggle: () =>
              setPlaybackMode(arrangementId, loops ? "once" : "loop"),
          }}
          menu={{
            label: "Arrangement menu",
            onOpen: () => {
              setMenuDestination(undefined);
              setMenuOpen(true);
            },
          }}
          menuButtonRef={menuButtonRef}
          play={{
            disabled: !transport.canPlay,
            isPlaying: transport.isActive,
            keyShortcuts: transport.isActive
              ? "Space Escape Shift+Space"
              : "Shift+Space",
            label: transport.isActive ? "Stop Arrangement" : "Play Arrangement",
            onToggle: transport.togglePlayback,
          }}
          tempo={{
            bpm: arrangement.tempoBpm,
            disabled: arrangement.entries.length === 0,
            label: `Set arrangement tempo. Current tempo: ${formatTempo(arrangement.tempoBpm)}`,
            onOpen: () => {
              if (transport.isActive) partSequenceCoordinator.stop();
              setTempoOpen(true);
            },
          }}
          title={<Heading as="h1">{arrangement.name}</Heading>}
        >
          <ArrangementSettingsButton
            arrangement={arrangement}
            disabled={arrangement.entries.length === 0}
            onOpen={() => setSongSettingsOpen(true)}
          />
        </TransportRow>
      </header>

      <ObjectMenuDialog
        closeImmediately={menuDestination !== undefined}
        icon={<Ellipsis />}
        isOpen={menuOpen}
        restoreFocusOnClose={menuDestination === undefined}
        returnFocusRef={menuButtonRef}
        title="Arrangement Menu"
        onAfterClose={() => setMenuDestination(undefined)}
        onClose={closeMenu}
      >
        <DisclosureListGroup>
          <InlineRenameActionItem
            ariaLabel={`Rename arrangement. Current name: ${arrangement.name}`}
            fieldLabel="Arrangement Name"
            isNameAvailable={(name) =>
              !Object.values(arrangements).some(
                (candidate) =>
                  candidate.id !== arrangementId &&
                  normalizeEntityNameForComparison(candidate.name) ===
                    normalizeEntityNameForComparison(name),
              )
            }
            isOpen={renameOpen}
            label="Rename Arrangement"
            shouldFocusInput
            value={arrangement.name}
            onClose={() => setRenameOpen(false)}
            onRename={(name) => renameArrangement(arrangementId, name)}
            onToggle={() => setRenameOpen((open) => !open)}
          />
        </DisclosureListGroup>
        <DisclosureListGroup>
          <WorkspaceLibraryMenuAction
            onClick={() => {
              closeMenu();
              setMenuDestination("library");
              onOpenLibrary(menuButtonRef.current);
            }}
          />
          <DisclosureListAction
            icon={<Settings2 />}
            label="Dojo Settings"
            onClick={() => {
              closeMenu();
              setMenuDestination("settings");
              setSettingsOpen(true);
            }}
          />
        </DisclosureListGroup>
      </ObjectMenuDialog>
      <ArrangementSettingsDialog
        arrangementId={arrangementId}
        isOpen={songSettingsOpen}
        onClose={() => setSongSettingsOpen(false)}
      />
      <ArrangementTempoDialog
        arrangementId={arrangementId}
        isOpen={tempoOpen}
        onClose={() => setTempoOpen(false)}
      />
      <Dialog
        isOpen={settingsOpen}
        returnFocusRef={menuButtonRef}
        size="standard"
        onClose={() => setSettingsOpen(false)}
      >
        <DojoSettingsDialog onClose={() => setSettingsOpen(false)} />
      </Dialog>
    </>
  );
}
