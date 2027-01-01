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
import { CustomChordProgressionList } from "./CustomChordProgressionList";

/** The musician's own progressions, to write, edit and delete. */
export function CustomChordProgressionsDialog({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog isOpen={isOpen} onClose={onClose} size="wide">
      <DialogHeader icon={<List />} title="My Progressions" onClose={onClose} />
      <DialogContent menuRhythm="standard">
        <DialogContentSection ariaLabel="Manage custom progressions">
          <DisclosureList grouped groupGap="section">
            <CustomChordProgressionList />
          </DisclosureList>
        </DialogContentSection>
      </DialogContent>
      <DialogCloseFooter onClose={onClose} />
    </Dialog>
  );
}
