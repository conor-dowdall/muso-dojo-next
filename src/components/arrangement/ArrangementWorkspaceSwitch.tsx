"use client";

import { useState } from "react";
import { ArrangementUnifiedWorkspace } from "./ArrangementUnifiedWorkspace";
import { ArrangementWorkspace } from "./ArrangementWorkspace";

/**
 * Temporary comparison switch. The unified workspace is always the starting
 * point; the previous two-view interface stays reachable from the Arrangement
 * Menu until it is retired. The choice is deliberately not persisted, so no
 * saved Arrangement or backup data depends on it.
 */
export function ArrangementWorkspaceSwitch({
  arrangementId,
  onOpenLibrary,
}: {
  arrangementId: string;
  onOpenLibrary: (returnFocusTo?: HTMLElement | null) => void;
}) {
  const [showPrevious, setShowPrevious] = useState(false);

  return showPrevious ? (
    <ArrangementWorkspace
      arrangementId={arrangementId}
      onOpenLibrary={onOpenLibrary}
      onUseUnifiedInterface={() => setShowPrevious(false)}
    />
  ) : (
    <ArrangementUnifiedWorkspace
      arrangementId={arrangementId}
      onOpenLibrary={onOpenLibrary}
      onUsePreviousInterface={() => setShowPrevious(true)}
    />
  );
}
