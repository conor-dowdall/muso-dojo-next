"use client";

import { type ReactNode, useRef } from "react";
import { useIsInView } from "@/hooks/interaction/useIsInView";
import styles from "./ArrangementWorkspace.module.css";

/**
 * Holds the controls for whatever the Sections row has selected. It is the same
 * box whether the song is stopped or playing, so Play never moves the page, and
 * it stays in reach once a long chart scrolls.
 */
export function ArrangementControlBar({ children }: { children: ReactNode }) {
  const restingPlaceRef = useRef<HTMLDivElement>(null);
  const isPinned = !useIsInView(restingPlaceRef);

  return (
    <>
      <div
        ref={restingPlaceRef}
        aria-hidden="true"
        className={styles.controlBarRestingPlace}
      />
      <div className={styles.controlBar} data-pinned={isPinned || undefined}>
        {children}
      </div>
    </>
  );
}
