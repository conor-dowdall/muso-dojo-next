import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
  type ReactNode,
} from "react";
import { X } from "lucide-react";
import styles from "./Dialog.module.css";
import { Button, type ButtonProps } from "@/components/ui/buttons/Button";
import { IconButton } from "@/components/ui/buttons/IconButton";
import { Heading } from "@/components/ui/typography/Heading";

function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

let lockedDialogCount = 0;
let previousBodyOverflow = "";
let previousBodyPaddingInlineEnd = "";
let dialogHandoffPending = false;
const DialogTitleIdContext = createContext<string | undefined>(undefined);

function supportsStableScrollbarGutter() {
  return typeof CSS !== "undefined" && CSS.supports("scrollbar-gutter: stable");
}

function lockBodyScroll() {
  if (lockedDialogCount === 0) {
    const scrollbarWidth =
      window.innerWidth - document.documentElement.clientWidth;

    previousBodyOverflow = document.body.style.overflow;
    previousBodyPaddingInlineEnd = document.body.style.paddingInlineEnd;

    if (scrollbarWidth > 0 && !supportsStableScrollbarGutter()) {
      document.body.style.paddingInlineEnd = previousBodyPaddingInlineEnd
        ? `calc(${previousBodyPaddingInlineEnd} + ${scrollbarWidth}px)`
        : `${scrollbarWidth}px`;
    }

    document.body.style.overflow = "hidden";
  }

  lockedDialogCount += 1;

  return () => {
    lockedDialogCount = Math.max(0, lockedDialogCount - 1);

    if (lockedDialogCount === 0) {
      document.body.style.overflow = previousBodyOverflow;
      document.body.style.paddingInlineEnd = previousBodyPaddingInlineEnd;
      previousBodyOverflow = "";
      previousBodyPaddingInlineEnd = "";
    }
  };
}

/**
 * Dialog width convention:
 * - compact: single small picker or tiny action surface.
 * - standard: settings, options, libraries, and ordinary menus.
 * - wide: creation/composition flows with several configuration sections.
 */
export type DialogSize = "compact" | "standard" | "wide";

interface DialogProps {
  isOpen: boolean;
  onClose: () => void;
  children: ReactNode;
  size?: DialogSize;
  className?: string;
  /** Close the native modal without an exit animation during a dialog handoff. */
  closeImmediately?: boolean;
  onAfterClose?: () => void;
  restoreFocusOnClose?: boolean;
  returnFocusRef?: RefObject<HTMLElement | null>;
  returnFocusTo?: HTMLElement | null;
}

export function Dialog({
  isOpen,
  onClose,
  children,
  size = "standard",
  className = "",
  closeImmediately = false,
  onAfterClose,
  restoreFocusOnClose = true,
  returnFocusRef,
  returnFocusTo,
}: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const dialogTitleId = useId();
  const dialogWasOpenedRef = useRef(false);
  const focusReturnElementRef = useRef<HTMLElement | null>(null);
  const unlockBodyScrollRef = useRef<(() => void) | null>(null);

  // We persist the children to ensure the dialog stays "full" during
  // its final frame on screen, before the exit animation closes it.
  const [persistedChildren, setPersistedChildren] =
    useState<ReactNode>(children);
  const [persistedSize, setPersistedSize] = useState(size);

  // We only update the persisted "memory" while the dialog is open. When
  // closing, we keep the last valid content and size so it doesn't collapse.
  if (isOpen && children && children !== persistedChildren) {
    setPersistedChildren(children);
  }

  if (isOpen && size !== persistedSize) {
    setPersistedSize(size);
  }

  const finishClose = useCallback(() => {
    if (!dialogWasOpenedRef.current) {
      return;
    }

    dialogWasOpenedRef.current = false;
    unlockBodyScrollRef.current?.();
    unlockBodyScrollRef.current = null;
    onAfterClose?.();

    if (restoreFocusOnClose && focusReturnElementRef.current?.isConnected) {
      focusReturnElementRef.current.focus();
    }
  }, [onAfterClose, restoreFocusOnClose]);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        const inactiveDialogs = document.querySelectorAll<HTMLDialogElement>(
          "dialog[open][inert]",
        );
        const isHandoff = inactiveDialogs.length > 0 || dialogHandoffPending;
        dialog.toggleAttribute("data-handoff", isHandoff);
        inactiveDialogs.forEach((inactiveDialog) => inactiveDialog.close());
        dialogHandoffPending = false;
        focusReturnElementRef.current =
          returnFocusRef?.current ??
          returnFocusTo ??
          (document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null);
        dialog.showModal();
        dialogWasOpenedRef.current = true;
        unlockBodyScrollRef.current ??= lockBodyScroll();
      }
      return;
    }

    if (
      dialog.open &&
      (closeImmediately ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    ) {
      if (closeImmediately) {
        dialogHandoffPending = true;
      }
      dialog.close();
    }
  }, [closeImmediately, isOpen, returnFocusRef, returnFocusTo]);

  useEffect(
    () => () => {
      unlockBodyScrollRef.current?.();
      unlockBodyScrollRef.current = null;
    },
    [],
  );

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={dialogTitleId}
      className={cx(styles.dialog, className)}
      inert={isOpen ? undefined : true}
      onClose={(event) => {
        event.stopPropagation();
        if (isOpen) {
          onClose();
        }
        finishClose();
      }}
      onCancel={(event) => {
        event.stopPropagation();
        event.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === dialogRef.current) {
          onClose();
        }
      }}
      onAnimationEnd={(e) => {
        if (
          e.target === dialogRef.current &&
          !isOpen &&
          dialogRef.current?.open
        ) {
          dialogRef.current?.close();
        }
      }}
      data-state={isOpen ? undefined : "closing"}
      data-size={isOpen ? size : persistedSize}
    >
      <DialogTitleIdContext.Provider value={dialogTitleId}>
        {isOpen ? children : persistedChildren}
      </DialogTitleIdContext.Provider>
    </dialog>
  );
}

interface DialogHeaderProps {
  /**
   * Dialog titles are headings. Prefer Title Case for app-authored titles and
   * preserve user-authored names as supplied.
   */
  title: ReactNode;
  /** A stable identity mark for the dialog, not an interactive control. */
  icon?: ReactNode;
  onClose?: () => void;
  className?: string;
}

export function DialogHeader({
  title,
  icon,
  onClose,
  className = "",
}: DialogHeaderProps) {
  const dialogTitleId = useContext(DialogTitleIdContext);

  return (
    <header className={cx(styles.dialogHeader, className)}>
      <Heading
        as="h2"
        className={styles.dialogTitle}
        id={dialogTitleId}
        leading="none"
      >
        <span className={styles.dialogIdentity}>
          {icon !== undefined ? (
            <span aria-hidden="true" className={styles.dialogIdentityIcon}>
              {icon}
            </span>
          ) : null}
          <span>{title}</span>
        </span>
      </Heading>
      {onClose ? (
        <IconButton
          aria-label="Close dialog"
          icon={<X />}
          size="sm"
          variant="ghost"
          onClick={onClose}
          shouldYield={false}
        />
      ) : null}
    </header>
  );
}

type DialogContentLayout = "plain" | "stack";
type DialogMenuRhythm = "standard" | "compact";

interface DialogContentProps {
  children: ReactNode;
  className?: string;
  /** For contents that a switch replaces, so that switching moves nothing. */
  keepsHeight?: boolean;
  layout?: DialogContentLayout;
  menuRhythm?: DialogMenuRhythm;
}

/**
 * Use menuRhythm for DisclosureList-based dialog surfaces so menu spacing is
 * chosen at the dialog boundary instead of recreated in local CSS modules.
 */
export function DialogContent({
  children,
  className = "",
  keepsHeight = false,
  layout = "plain",
  menuRhythm,
}: DialogContentProps) {
  return (
    <div
      className={cx(styles.content, className)}
      data-keeps-height={keepsHeight ? true : undefined}
      data-layout={layout === "plain" ? undefined : layout}
      data-menu-rhythm={menuRhythm}
    >
      {children}
    </div>
  );
}

interface DialogContentSectionProps {
  ariaLabel?: string;
  children: ReactNode;
  className?: string;
  /** Uses the standard heading-to-content gap and separates adjacent groups. */
  menuGroup?: boolean;
}

export function DialogContentSection({
  ariaLabel,
  children,
  className = "",
  menuGroup = false,
}: DialogContentSectionProps) {
  return (
    <section
      className={cx(styles.contentSection, className)}
      aria-label={ariaLabel}
      data-menu-group={menuGroup ? true : undefined}
    >
      {children}
    </section>
  );
}

interface DialogFooterProps {
  children: ReactNode;
  className?: string;
}

/**
 * DialogFooter is for dialog-level decisions. Local inline editor actions
 * belong in DisclosureListPanelActions.
 */
export function DialogFooter({ children, className = "" }: DialogFooterProps) {
  return (
    <footer className={cx(styles.dialogFooter, className)}>{children}</footer>
  );
}

interface DialogFooterActionBarProps {
  ariaLabel?: string;
  children: ReactNode;
  className?: string;
}

export function DialogFooterActionBar({
  ariaLabel = "Dialog actions",
  children,
  className = "",
}: DialogFooterActionBarProps) {
  return (
    <section
      className={cx(styles.dialogFooterActionBar, className)}
      aria-label={ariaLabel}
    >
      {children}
    </section>
  );
}

interface DialogFooterActionGroupProps {
  children: ReactNode;
  className?: string;
  placement?: "primary" | "secondary";
}

export function DialogFooterActionGroup({
  children,
  className = "",
  placement = "primary",
}: DialogFooterActionGroupProps) {
  return (
    <div
      className={cx(styles.dialogFooterActionGroup, className)}
      data-placement={placement}
    >
      {children}
    </div>
  );
}

interface DialogCloseFooterProps {
  buttonSize?: ButtonProps["size"];
  className?: string;
  onClose: () => void;
}

/**
 * Standard footer for dialogs whose changes are applied immediately. Use an
 * explicit action footer instead when closing commits staged work.
 */
export function DialogCloseFooter({
  buttonSize = "lg",
  className = "",
  onClose,
}: DialogCloseFooterProps) {
  return (
    <DialogFooter className={className}>
      <section
        className={styles.dialogFooterActions}
        aria-label="Dialog actions"
      >
        <Button label="Close" size={buttonSize} onClick={onClose} />
      </section>
    </DialogFooter>
  );
}
