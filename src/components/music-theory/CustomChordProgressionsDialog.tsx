"use client";

import { Copy, List, Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogContentSection,
  DialogCloseFooter,
  DialogHeader,
} from "@/components/ui/dialog/Dialog";
import {
  DisclosureList,
  DisclosureListAction,
  DisclosureListConfirmAction,
  DisclosureListGroup,
} from "@/components/ui/disclosure-list/DisclosureList";
import { SelectableOverflowRow } from "@/components/ui/selectable-overflow-row";
import { useAppStore } from "@/stores/appStore";
import { createUniqueEntityName } from "@/stores/app-store/entityIds";
import {
  type SavedChordProgression,
  type SavedChordProgressionInput,
} from "@/types/custom-chord-progression";
import {
  CHORD_PROGRESSION_BAR_SEPARATOR,
  getChordProgressionRomanBarLabels,
} from "@/utils/music-theory/chordProgressions";
import {
  DEFAULT_CHORD_PROGRESSION_NAME,
  formatBarMeters,
  savedChordProgressionNameIsAvailable,
} from "@/utils/music-theory/customChordProgressions";
import { DISPLAY_VALUE_SEPARATOR } from "@/utils/valueSummary";
import { CustomChordProgressionEditor } from "./CustomChordProgressionEditor";
import styles from "./CustomChordProgressionsDialog.module.css";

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

function formatProgressionSummary({
  barMeters,
  progression,
}: SavedChordProgression) {
  return [
    formatBarMeters(barMeters),
    getChordProgressionRomanBarLabels(progression).join(
      CHORD_PROGRESSION_BAR_SEPARATOR,
    ),
  ].join(DISPLAY_VALUE_SEPARATOR);
}

export function CustomChordProgressionsDialog({
  isOpen,
  mode,
  selectedId,
  onClose,
  onDeleteSelected,
  onSelect,
}: CustomChordProgressionsDialogProps) {
  const allProgressions = useAppStore(
    (state) => state.dojoSettings.customChordProgressions,
  );
  const addProgression = useAppStore(
    (state) => state.addCustomChordProgression,
  );
  const cloneProgression = useAppStore(
    (state) => state.cloneCustomChordProgression,
  );
  const updateProgression = useAppStore(
    (state) => state.updateCustomChordProgression,
  );
  const removeProgression = useAppStore(
    (state) => state.removeCustomChordProgression,
  );
  // Kept after closing, so the editor stays whole while it animates away.
  const [editor, setEditor] = useState<{
    initialName: string;
    isOpen: boolean;
    progression?: SavedChordProgression;
    version: number;
  }>();
  const [openProgressionId, setOpenProgressionId] = useState<string | null>(
    null,
  );
  const [deleteProgressionId, setDeleteProgressionId] = useState<string | null>(
    null,
  );
  const progressions = useMemo(
    () =>
      [...(allProgressions ?? [])].sort((left, right) =>
        left.name.localeCompare(right.name),
      ),
    [allProgressions],
  );

  const openEditor = (progression?: SavedChordProgression) => {
    setEditor((current) => ({
      initialName:
        progression?.name ??
        createUniqueEntityName(
          DEFAULT_CHORD_PROGRESSION_NAME,
          (allProgressions ?? []).map(({ name }) => name),
        ),
      isOpen: true,
      progression,
      version: (current?.version ?? 0) + 1,
    }));
    setDeleteProgressionId(null);
  };

  const closeEditor = () =>
    setEditor((current) => current && { ...current, isOpen: false });

  const saveProgression = (input: SavedChordProgressionInput) => {
    if (editor?.progression) {
      if (!updateProgression(editor.progression.id, input)) return;
      closeEditor();
      return;
    }

    const id = addProgression(input);
    if (!id) return;
    closeEditor();

    if (mode === "choose") {
      onSelect?.({ id, ...input });
      onClose();
    }
  };

  return (
    <>
      <Dialog isOpen={isOpen} onClose={onClose} size="wide">
        <DialogHeader
          icon={<List />}
          title="My Progressions"
          onClose={onClose}
        />
        <DialogContent menuRhythm="standard">
          <DialogContentSection
            ariaLabel={
              mode === "choose"
                ? "Custom progression choices"
                : "Manage custom progressions"
            }
          >
            <DisclosureList grouped groupGap="section">
              <DisclosureListGroup>
                <DisclosureListAction
                  aria-label="Create a custom progression"
                  icon={<Plus />}
                  label="New Progression"
                  onClick={() => {
                    setOpenProgressionId(null);
                    openEditor();
                  }}
                />
              </DisclosureListGroup>

              {progressions.length > 0 ? (
                <DisclosureListGroup aria-label="Saved custom progressions">
                  {progressions.map((progression) => {
                    const selected =
                      mode === "choose" && selectedId === progression.id;
                    const isActionsOpen = openProgressionId === progression.id;
                    const toggleActions = () => {
                      setOpenProgressionId((current) =>
                        current === progression.id ? null : progression.id,
                      );
                      setDeleteProgressionId(null);
                    };

                    return (
                      <SelectableOverflowRow
                        key={progression.id}
                        actionsLabel={`${isActionsOpen ? "Close" : "Open"} actions for ${progression.name}`}
                        isActionsOpen={isActionsOpen}
                        label={progression.name}
                        selected={selected}
                        selectAriaLabel={
                          mode === "choose"
                            ? `Use ${progression.name}`
                            : `Manage ${progression.name}`
                        }
                        selectedAriaLabel={`Current progression: ${progression.name}`}
                        subtitle={
                          <span className={styles.summary}>
                            {formatProgressionSummary(progression)}
                          </span>
                        }
                        onSelect={() => {
                          if (mode === "manage") {
                            toggleActions();
                            return;
                          }

                          onSelect?.(progression);
                          setOpenProgressionId(null);
                          setDeleteProgressionId(null);
                          onClose();
                        }}
                        onToggleActions={toggleActions}
                      >
                        <DisclosureList grouped groupGap="section">
                          <DisclosureListGroup>
                            <DisclosureListAction
                              aria-label={`Edit ${progression.name}`}
                              icon={<Pencil />}
                              label="Edit"
                              onClick={() => openEditor(progression)}
                            />
                          </DisclosureListGroup>
                          <DisclosureListGroup>
                            <DisclosureListAction
                              aria-label={`Duplicate ${progression.name}`}
                              icon={<Copy />}
                              label="Duplicate"
                              preventConcurrentClicks
                              onClick={() => {
                                cloneProgression(progression.id);
                                setOpenProgressionId(null);
                                setDeleteProgressionId(null);
                              }}
                            />
                            <DisclosureListConfirmAction
                              actionAriaLabel={`Delete ${progression.name}`}
                              confirmAriaLabel={`Confirm deleting ${progression.name}. This cannot be undone.`}
                              confirmButtonLabel="Delete"
                              confirmLabel={`Delete ${progression.name}?`}
                              icon={<Trash2 />}
                              isConfirming={
                                deleteProgressionId === progression.id
                              }
                              label="Delete"
                              tone="danger"
                              onCancel={() => setDeleteProgressionId(null)}
                              onConfirm={() => {
                                removeProgression(progression.id);
                                if (selected) onDeleteSelected?.();
                                setOpenProgressionId(null);
                                setDeleteProgressionId(null);
                              }}
                              onRequestConfirm={() => {
                                setDeleteProgressionId(progression.id);
                              }}
                            />
                          </DisclosureListGroup>
                        </DisclosureList>
                      </SelectableOverflowRow>
                    );
                  })}
                </DisclosureListGroup>
              ) : null}
            </DisclosureList>
          </DialogContentSection>
        </DialogContent>
        <DialogCloseFooter onClose={onClose} />
      </Dialog>
      {editor ? (
        <CustomChordProgressionEditor
          key={editor.version}
          initialName={editor.initialName}
          initialProgression={editor.progression}
          isNameAvailable={(name) =>
            savedChordProgressionNameIsAvailable(
              allProgressions ?? [],
              name,
              editor.progression?.id,
            )
          }
          isOpen={editor.isOpen}
          onClose={closeEditor}
          onSave={saveProgression}
        />
      ) : null}
    </>
  );
}
