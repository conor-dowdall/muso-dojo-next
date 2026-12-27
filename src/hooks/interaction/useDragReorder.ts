"use client";

import {
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useEffect,
  useRef,
} from "react";

/** Movement that turns a mouse press into a drag, so clicks still select. */
const MOUSE_DRAG_DISTANCE_PX = 6;
/** Touch drags start from a hold, so a swipe over the items still scrolls. */
const TOUCH_HOLD_MS = 280;
const TOUCH_HOLD_TOLERANCE_PX = 8;

const ITEM_SELECTOR = "[data-reorder-id]";

export interface ReorderSlot {
  height: number;
  left: number;
  top: number;
  width: number;
}

/** The slot whose center is nearest to a point; grids and rows both work. */
export function getNearestSlotIndex(
  slots: readonly ReorderSlot[],
  x: number,
  y: number,
) {
  let nearestIndex = 0;
  let nearestDistance = Infinity;
  slots.forEach((slot, index) => {
    const distance = Math.hypot(
      slot.left + slot.width / 2 - x,
      slot.top + slot.height / 2 - y,
    );
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestIndex = index;
    }
  });
  return nearestIndex;
}

/** Where an item sits while the item at `from` is held over `to`. */
export function getShiftedIndex(index: number, from: number, to: number) {
  if (index === from) return to;
  if (from < index && index <= to) return index - 1;
  if (to <= index && index < from) return index + 1;
  return index;
}

/**
 * Drag-to-reorder for a wrapping list, built on Pointer Events so that mouse,
 * pen, and touch share one path. Children opt in with `data-reorder-id`.
 *
 * Dragging only moves items visually with transforms. The DOM and the store
 * stay as they were until the drop, so letting go in place, Escape, or an
 * interrupted touch leaves nothing to undo. Style with `[data-reordering]` on
 * the list and `[data-dragging]` on the held item.
 */
export function useDragReorder({
  enabled,
  listRef,
  onReorder,
}: {
  enabled: boolean;
  listRef: RefObject<HTMLElement | null>;
  onReorder: (id: string, index: number) => void;
}) {
  const cancelRef = useRef<(() => void) | undefined>(undefined);
  const isDraggingRef = useRef(false);
  const suppressClickRef = useRef(false);

  useEffect(() => {
    const list = listRef.current;
    if (!enabled || !list) return;
    // Browsers decide whether a touch may be stopped from scrolling before the
    // hold completes, so this listener has to be in place beforehand.
    const holdPageStill = (event: TouchEvent) => {
      if (isDraggingRef.current && event.cancelable) event.preventDefault();
    };
    list.addEventListener("touchmove", holdPageStill, { passive: false });
    return () => {
      list.removeEventListener("touchmove", holdPageStill);
      cancelRef.current?.();
    };
  }, [enabled, listRef]);

  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    suppressClickRef.current = false;
    const list = listRef.current;
    const item =
      event.target instanceof Element
        ? event.target.closest<HTMLElement>(ITEM_SELECTOR)
        : null;
    const id = item?.dataset.reorderId;
    if (!enabled || !list || !item || !id) return;
    if (!event.isPrimary || event.button !== 0) return;
    cancelRef.current?.();

    const { pointerId } = event;
    const isTouch = event.pointerType === "touch";
    const startX = event.pageX;
    const startY = event.pageY;
    const items = Array.from(list.querySelectorAll<HTMLElement>(ITEM_SELECTOR));
    const from = items.indexOf(item);
    const listeners = new AbortController();
    let slots: ReorderSlot[] = [];
    let to = from;

    const begin = () => {
      isDraggingRef.current = true;
      slots = items.map((element) => {
        const { height, left, top, width } = element.getBoundingClientRect();
        return {
          height,
          left: left + window.scrollX,
          top: top + window.scrollY,
          width,
        };
      });
      list.dataset.reordering = "";
      item.dataset.dragging = "";
    };
    const finish = () => {
      listeners.abort();
      globalThis.clearTimeout(holdTimer);
      cancelRef.current = undefined;
      if (!isDraggingRef.current) return;
      isDraggingRef.current = false;
      delete list.dataset.reordering;
      delete item.dataset.dragging;
      items.forEach((element) => {
        element.style.transform = "";
      });
    };
    const holdTimer = isTouch
      ? globalThis.setTimeout(begin, TOUCH_HOLD_MS)
      : undefined;
    cancelRef.current = finish;

    const handleMove = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== pointerId) return;
      const deltaX = moveEvent.pageX - startX;
      const deltaY = moveEvent.pageY - startY;
      if (!isDraggingRef.current) {
        const distance = Math.hypot(deltaX, deltaY);
        if (isTouch) {
          if (distance > TOUCH_HOLD_TOLERANCE_PX) finish();
          return;
        }
        if (distance < MOUSE_DRAG_DISTANCE_PX) return;
        begin();
      }

      to = getNearestSlotIndex(slots, moveEvent.pageX, moveEvent.pageY);
      items.forEach((element, index) => {
        const home = slots[index]!;
        const slot = slots[getShiftedIndex(index, from, to)]!;
        element.style.transform =
          index === from
            ? `translate(${deltaX}px, ${deltaY}px)`
            : `translate(${slot.left - home.left}px, ${slot.top - home.top}px)`;
      });
    };
    const handleUp = (upEvent: PointerEvent) => {
      if (upEvent.pointerId !== pointerId) return;
      const dragged = isDraggingRef.current;
      finish();
      if (!dragged) return;
      suppressClickRef.current = true;
      if (to !== from) onReorder(id, to);
    };
    const handleKeyDown = (keyEvent: KeyboardEvent) => {
      if (keyEvent.key !== "Escape" || !isDraggingRef.current) return;
      keyEvent.preventDefault();
      keyEvent.stopPropagation();
      suppressClickRef.current = true;
      finish();
    };

    const { signal } = listeners;
    window.addEventListener("pointermove", handleMove, { signal });
    window.addEventListener("pointerup", handleUp, { signal });
    window.addEventListener("pointercancel", finish, { signal });
    window.addEventListener("keydown", handleKeyDown, {
      capture: true,
      signal,
    });
  };

  return {
    /** A drop also ends in a click on the held item; it must not count. */
    onClickCapture: (event: ReactMouseEvent) => {
      if (!suppressClickRef.current) return;
      suppressClickRef.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
    /** Some browsers answer a touch hold with a context menu. */
    onContextMenu: (event: ReactMouseEvent) => {
      if (isDraggingRef.current) event.preventDefault();
    },
    onPointerDown,
  };
}
