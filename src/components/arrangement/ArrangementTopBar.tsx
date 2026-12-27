"use client";

import { type RefObject, useRef, useState } from "react";
import {
  Ellipsis,
  GalleryThumbnails,
  Infinity,
  Play,
  Settings2,
  Square,
} from "lucide-react";
import { partSequenceCoordinator } from "@/audio";
import { DojoSettingsDialog } from "@/components/dojo-settings/DojoSettingsDialog";
import { Button } from "@/components/ui/buttons/Button";
import { IconButton } from "@/components/ui/buttons/IconButton";
import { Dialog } from "@/components/ui/dialog/Dialog";
import {
  DisclosureListAction,
  DisclosureListGroup,
} from "@/components/ui/disclosure-list/DisclosureList";
import { InlineRenameActionItem } from "@/components/ui/inline-rename/InlineRenameActionItem";
import {
  ObjectMenuDialog,
  OverflowMenuButton,
} from "@/components/ui/object-menu";
import { Heading } from "@/components/ui/typography/Heading";
import { WorkspaceLibraryMenuAction } from "@/components/workspace/WorkspaceLibraryMenuAction";
import { type useArrangementTransport } from "@/hooks/audio/useArrangementTransport";
import { useAppStore } from "@/stores/appStore";
import { normalizeEntityNameForComparison } from "@/stores/app-store/entityIds";
import { ArrangementEndingDisclosure } from "./ArrangementEndingDisclosure";
import { ArrangementTempoDialog } from "./ArrangementTempoDialog";
import styles from "./ArrangementTopBar.module.css";

/**
 * The whole song: its name, and the three things that shape every
 * play-through. Everything reached less often lives in the menu.
 */
export function ArrangementTopBar({
  arrangementId,
  barRef,
  transport,
  onOpenLibrary,
  onUsePreviousInterface,
}: {
  arrangementId: string;
  barRef: RefObject<HTMLElement | null>;
  transport: ReturnType<typeof useArrangementTransport>;
  onOpenLibrary: (returnFocusTo?: HTMLElement | null) => void;
  /** Temporary, until the previous interface is retired. */
  onUsePreviousInterface: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [openMenuItem, setOpenMenuItem] = useState<
    "ending" | "rename" | undefined
  >();
  const [menuDestination, setMenuDestination] = useState<
    "library" | "settings" | undefined
  >();
  const [settingsOpen, setSettingsOpen] = useState(false);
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
    setOpenMenuItem(undefined);
  };
  const toggleMenuItem = (item: NonNullable<typeof openMenuItem>) =>
    setOpenMenuItem((current) => (current === item ? undefined : item));

  return (
    <>
      <header
        ref={barRef}
        className={styles.bar}
        onKeyDownCapture={transport.shortcuts.onKeyDownCapture}
        onPointerDownCapture={transport.shortcuts.onPointerDownCapture}
      >
        <Heading as="h1" className={styles.title}>
          {arrangement.name}
        </Heading>
        <div
          aria-label="Arrangement actions"
          className={styles.actions}
          role="group"
        >
          <IconButton
            aria-keyshortcuts={
              transport.isActive ? "Space Escape Shift+Space" : "Shift+Space"
            }
            aria-label={
              transport.isActive ? "Stop Arrangement" : "Play Arrangement"
            }
            disabled={!transport.canPlay}
            icon={transport.isActive ? <Square /> : <Play />}
            selected={transport.isActive}
            size="lg"
            onClick={transport.togglePlayback}
          />
          <Button
            aria-haspopup="dialog"
            aria-label={`Set arrangement tempo. Current tempo: ${arrangement.tempoBpm} BPM`}
            className={styles.tempo}
            disabled={arrangement.entries.length === 0}
            label={
              <>
                {arrangement.tempoBpm}
                <span className={styles.tempoUnit}> BPM</span>
              </>
            }
            size="lg"
            onClick={() => {
              if (transport.isActive) partSequenceCoordinator.stop();
              setTempoOpen(true);
            }}
          />
          <IconButton
            aria-label={`Loop arrangement. ${loops ? "On" : "Off"}`}
            icon={<Infinity />}
            selected={loops}
            size="lg"
            onClick={() =>
              setPlaybackMode(arrangementId, loops ? "once" : "loop")
            }
          />
          <OverflowMenuButton
            ref={menuButtonRef}
            aria-label="Arrangement menu"
            size="lg"
            onClick={() => {
              setMenuDestination(undefined);
              setOpenMenuItem(undefined);
              setMenuOpen(true);
            }}
          />
        </div>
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
          <ArrangementEndingDisclosure
            arrangementId={arrangementId}
            isOpen={openMenuItem === "ending"}
            isPlaybackActive={transport.isActive}
            onToggle={() => toggleMenuItem("ending")}
          />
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
            isOpen={openMenuItem === "rename"}
            label="Rename Arrangement"
            shouldFocusInput
            value={arrangement.name}
            onClose={() => setOpenMenuItem(undefined)}
            onRename={(name) => renameArrangement(arrangementId, name)}
            onToggle={() => toggleMenuItem("rename")}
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
          <DisclosureListAction
            icon={<GalleryThumbnails />}
            label="Previous Interface"
            onClick={onUsePreviousInterface}
          />
        </DisclosureListGroup>
      </ObjectMenuDialog>
      <Dialog
        isOpen={tempoOpen}
        size="standard"
        onClose={() => setTempoOpen(false)}
      >
        <ArrangementTempoDialog
          arrangementId={arrangementId}
          onClose={() => setTempoOpen(false)}
        />
      </Dialog>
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
