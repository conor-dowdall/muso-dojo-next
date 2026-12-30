"use client";

import { List } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogContentSection,
  DialogCloseFooter,
  DialogHeader,
} from "@/components/ui/dialog/Dialog";
import { DisclosureList } from "@/components/ui/disclosure-list/DisclosureList";
import { type SavedChordProgression } from "@/types/custom-chord-progression";
import { CustomChordProgressionList } from "./CustomChordProgressionList";

interface CustomChordProgressionsDialogBaseProps {
  isOpen: boolean;
  onClose: () => void;
}

interface CustomChordProgressionsChooseDialogProps extends CustomChordProgressionsDialogBaseProps {
  mode: "choose";
  selectedId?: string;
  onDeleteSelected: () => void;
  onSelect: (progression: SavedChordProgression) => void;
}

interface CustomChordProgressionsManageDialogProps extends CustomChordProgressionsDialogBaseProps {
  mode: "manage";
  selectedId?: never;
  onDeleteSelected?: never;
  onSelect?: never;
}

type CustomChordProgressionsDialogProps =
  | CustomChordProgressionsChooseDialogProps
  | CustomChordProgressionsManageDialogProps;

export function CustomChordProgressionsDialog({
  isOpen,
  mode,
  selectedId,
  onClose,
  onDeleteSelected,
  onSelect,
}: CustomChordProgressionsDialogProps) {
  return (
    <Dialog isOpen={isOpen} onClose={onClose} size="wide">
      <DialogHeader icon={<List />} title="My Progressions" onClose={onClose} />
      <DialogContent menuRhythm="standard">
        <DialogContentSection
          ariaLabel={
            mode === "choose"
              ? "Custom progression choices"
              : "Manage custom progressions"
          }
        >
          <DisclosureList grouped groupGap="section">
            <CustomChordProgressionList
              selectedId={selectedId}
              onDeleteSelected={onDeleteSelected}
              onSelect={
                mode === "choose"
                  ? (progression) => {
                      onSelect(progression);
                      onClose();
                    }
                  : undefined
              }
            />
          </DisclosureList>
        </DialogContentSection>
      </DialogContent>
      <DialogCloseFooter onClose={onClose} />
    </Dialog>
  );
}
