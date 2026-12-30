import { useState } from "react";
import {
  Copy,
  Ellipsis,
  ListEnd,
  ListMusic,
  ListStart,
  Replace,
  Trash2,
} from "lucide-react";
import {
  DisclosureListAction,
  DisclosureListGroup,
} from "@/components/ui/disclosure-list/DisclosureList";
import { InlineRenameActionItem } from "@/components/ui/inline-rename/InlineRenameActionItem";
import { ObjectMenuDialog } from "@/components/ui/object-menu";

/** The Section edits that are only needed now and then. */
export function ArrangementSectionMenu({
  entryIndex,
  isOpen,
  progression,
  sectionCount,
  statusLabel,
  title,
  onChangeSession,
  onClose,
  onDuplicate,
  onMove,
  onRemove,
}: {
  entryIndex: number;
  isOpen: boolean;
  /** For a Section made in the song, which has no Session to change. */
  progression?: {
    onChange: () => void;
    onRename: (name: string) => void;
  };
  sectionCount: number;
  statusLabel?: string;
  title: string;
  onChangeSession: () => void;
  onClose: () => void;
  onDuplicate: () => void;
  onMove: (direction: "earlier" | "later") => void;
  onRemove: () => void;
}) {
  const sectionLabel = `Section ${entryIndex + 1}`;
  const [isRenameOpen, setIsRenameOpen] = useState(false);
  const close = () => {
    setIsRenameOpen(false);
    onClose();
  };
  const position = `${entryIndex + 1} of ${sectionCount}`;

  return (
    <ObjectMenuDialog
      icon={<Ellipsis />}
      isOpen={isOpen}
      title={title}
      onClose={close}
    >
      <DisclosureListGroup>
        {progression ? (
          <>
            <InlineRenameActionItem
              ariaLabel={`Rename ${sectionLabel}. Current name: ${title}`}
              fieldLabel="Section Name"
              isNameAvailable={() => true}
              isOpen={isRenameOpen}
              shouldFocusInput
              value={title}
              onClose={() => setIsRenameOpen(false)}
              onRename={progression.onRename}
              onToggle={() => setIsRenameOpen((open) => !open)}
            />
            <DisclosureListAction
              aria-label={`Change Chord Progression for ${sectionLabel}`}
              icon={<ListMusic />}
              label="Change Chord Progression"
              onClick={() => {
                setIsRenameOpen(false);
                progression.onChange();
              }}
            />
          </>
        ) : (
          <DisclosureListAction
            aria-label={`Change Session for ${sectionLabel}. Current: ${title}.${statusLabel ? ` Session ${statusLabel.toLowerCase()}.` : ""}`}
            icon={<Replace />}
            label="Change Session"
            preview={statusLabel}
            onClick={onChangeSession}
          />
        )}
      </DisclosureListGroup>
      <DisclosureListGroup>
        <DisclosureListAction
          aria-label={`Move ${sectionLabel} earlier`}
          disabled={entryIndex === 0}
          icon={<ListStart />}
          label="Move Earlier"
          preview={position}
          onClick={() => onMove("earlier")}
        />
        <DisclosureListAction
          aria-label={`Move ${sectionLabel} later`}
          disabled={entryIndex === sectionCount - 1}
          icon={<ListEnd />}
          label="Move Later"
          preview={position}
          onClick={() => onMove("later")}
        />
      </DisclosureListGroup>
      <DisclosureListGroup>
        <DisclosureListAction
          aria-label={`Duplicate ${sectionLabel}`}
          icon={<Copy />}
          label="Duplicate"
          preventConcurrentClicks
          onClick={onDuplicate}
        />
        <DisclosureListAction
          aria-label={`Remove ${sectionLabel} from Arrangement`}
          icon={<Trash2 />}
          label="Remove"
          preventConcurrentClicks
          tone="danger"
          onClick={onRemove}
        />
      </DisclosureListGroup>
    </ObjectMenuDialog>
  );
}
