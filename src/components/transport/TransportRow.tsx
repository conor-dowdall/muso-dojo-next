import { type ReactNode, type RefObject } from "react";
import { Infinity, Play, Square } from "lucide-react";
import { Button } from "@/components/ui/buttons/Button";
import { IconButton } from "@/components/ui/buttons/IconButton";
import { OverflowMenuButton } from "@/components/ui/object-menu";
import { TEMPO_UNIT } from "@/utils/formatTempo";
import styles from "./TransportRow.module.css";

/**
 * A named thing that can be played, and the four controls every such thing
 * can have. On a phone the menu sits below with the settings, so the name has
 * room beside Play. The title says what the controls act on, so the controls never have
 * to: the same icon means the same job at every level.
 *
 * - Play is the only control that starts sound.
 * - Loop is always a setting: go round again instead of carrying on.
 * - Tempo shows the number in force; muted means it is inherited.
 */
export function TransportRow({
  actionsLabel,
  children,
  loop,
  menu,
  menuButtonRef,
  play,
  tempo,
  title,
}: {
  actionsLabel: string;
  /** Controls only this level has. They drop below the name when narrow. */
  children?: ReactNode;
  loop?: {
    disabled?: boolean;
    isOn: boolean;
    label: string;
    onToggle: () => void;
  };
  menu?: { disabled?: boolean; label: string; onOpen: () => void };
  menuButtonRef?: RefObject<HTMLButtonElement | null>;
  play: {
    disabled: boolean;
    isPlaying: boolean;
    keyShortcuts?: string;
    label: string;
    onToggle: () => void;
  };
  tempo?: {
    bpm: number;
    disabled?: boolean;
    isInherited?: boolean;
    label: string;
    onOpen: () => void;
  };
  title: ReactNode;
}) {
  return (
    <div className={styles.row} data-has-extras={children ? true : undefined}>
      <div className={styles.title}>{title}</div>
      {children ? <div className={styles.extras}>{children}</div> : null}
      <div aria-label={actionsLabel} className={styles.actions} role="group">
        <IconButton
          aria-keyshortcuts={play.keyShortcuts}
          aria-label={play.label}
          disabled={play.disabled}
          icon={play.isPlaying ? <Square /> : <Play />}
          selected={play.isPlaying}
          selectionSemantics="visual"
          size="lg"
          onClick={play.onToggle}
        />
        {tempo ? (
          <Button
            aria-haspopup="dialog"
            aria-label={tempo.label}
            className={styles.tempo}
            data-inherited={tempo.isInherited || undefined}
            disabled={tempo.disabled}
            label={
              <>
                {tempo.bpm}
                <span className={styles.tempoUnit}>{TEMPO_UNIT}</span>
              </>
            }
            size="lg"
            onClick={tempo.onOpen}
          />
        ) : null}
        {loop ? (
          <IconButton
            aria-label={loop.label}
            disabled={loop.disabled}
            icon={<Infinity />}
            selected={loop.isOn}
            size="lg"
            onClick={loop.onToggle}
          />
        ) : null}
      </div>
      {menu ? (
        <div className={styles.menu}>
          <OverflowMenuButton
            ref={menuButtonRef}
            aria-label={menu.label}
            disabled={menu.disabled}
            size="lg"
            onClick={menu.onOpen}
          />
        </div>
      ) : null}
    </div>
  );
}
