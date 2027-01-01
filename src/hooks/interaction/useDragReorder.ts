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

/** How near an edge a held item starts to scroll the list, and how fast. */
const SCROLL_EDGE_PX = 48;
const SCROLL_MAX_STEP_PX = 12;

const ITEM_SELECTOR = "[data-reorder-id]";
const IGNORE_SELECTOR = "[data-reorder-ignore]";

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

/** How far an item moves aside while the item at `from` is held over `to`. */
export function getShift(
  slots: readonly ReorderSlot[],
  index: number,
  from: number,
  to: number,
) {
  const shiftedIndex = getShiftedIndex(index, from, to);
  const home = slots[index]!;
  const isColumn = slots.every(({ left }) => left === home.left);
  if (!isColumn || shiftedIndex === index) {
    const slot = slots[shiftedIndex]!;
    return { x: slot.left - home.left, y: slot.top - home.top };
  }

  // Items in a column can differ in height, so they make way for the held one.
  const held = slots[from]!;
  const gap = slots[1]!.top - slots[0]!.top - slots[0]!.height;
  return { x: 0, y: (shiftedIndex - index) * (held.height + gap) };
}

/** What scrolls the list, where that is not the page itself. */
function getScroller(list: HTMLElement) {
  let element = list.parentElement;
  while (element && element !== document.body) {
    const { overflowY } = getComputedStyle(element);
    if (
      (overflowY === "auto" || overflowY === "scroll") &&
      element.scrollHeight > element.clientHeight
    ) {
      return element;
    }
    element = element.parentElement;
  }
  return undefined;
}

/**
 * Drag-to-reorder for a list, in rows or a column, built on Pointer Events so that mouse,
 * pen, and touch share one path. Children opt in with `data-reorder-id`, and
 * leave out parts of themselves with `data-reorder-ignore`. A list that scrolls
 * inside something else follows an item held near its edge.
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
    if ((event.target as Element).closest(IGNORE_SELECTOR)) return;
    if (!event.isPrimary || event.button !== 0) return;
    cancelRef.current?.();

    const { pointerId } = event;
    const isTouch = event.pointerType === "touch";
    const scroller = getScroller(list);
    const getScrollTop = () => scroller?.scrollTop ?? 0;
    const startX = event.pageX;
    const startY = event.pageY + getScrollTop();
    let pointer = { clientY: event.clientY, x: event.pageX, y: event.pageY };
    const items = Array.from(list.querySelectorAll<HTMLElement>(ITEM_SELECTOR));
    const from = items.indexOf(item);
    const listeners = new AbortController();
    let slots: ReorderSlot[] = [];
    let to = from;
    let scrollFrame: number | undefined;

    const follow = () => {
      const x = pointer.x;
      const y = pointer.y + getScrollTop();
      to = getNearestSlotIndex(slots, x, y);
      items.forEach((element, index) => {
        const shift =
          index === from
            ? { x: x - startX, y: y - startY }
            : getShift(slots, index, from, to);
        element.style.transform = `translate(${shift.x}px, ${shift.y}px)`;
      });
    };
    const startScrolling = (scrolled: HTMLElement) => {
      // The held item can hang below the list, which must not make it longer.
      const maxScrollTop = scrolled.scrollHeight - scrolled.clientHeight;
      const scroll = () => {
        scrollFrame = requestAnimationFrame(scroll);
        const { bottom, top } = scrolled.getBoundingClientRect();
        const beyond =
          Math.max(0, pointer.clientY - (bottom - SCROLL_EDGE_PX)) -
          Math.max(0, top + SCROLL_EDGE_PX - pointer.clientY);
        const step =
          Math.max(-1, Math.min(1, beyond / SCROLL_EDGE_PX)) *
          SCROLL_MAX_STEP_PX;
        const next = Math.max(
          0,
          Math.min(maxScrollTop, scrolled.scrollTop + step),
        );
        if (next === scrolled.scrollTop) return;
        scrolled.scrollTop = next;
        follow();
      };
      scrollFrame = requestAnimationFrame(scroll);
    };
    const begin = () => {
      isDraggingRef.current = true;
      slots = items.map((element) => {
        const { height, left, top, width } = element.getBoundingClientRect();
        return {
          height,
          left: left + window.scrollX,
          top: top + window.scrollY + getScrollTop(),
          width,
        };
      });
      list.dataset.reordering = "";
      item.dataset.dragging = "";
      if (scroller) startScrolling(scroller);
    };
    const finish = () => {
      listeners.abort();
      globalThis.clearTimeout(holdTimer);
      if (scrollFrame !== undefined) cancelAnimationFrame(scrollFrame);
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
      pointer = {
        clientY: moveEvent.clientY,
        x: moveEvent.pageX,
        y: moveEvent.pageY,
      };
      if (!isDraggingRef.current) {
        const distance = Math.hypot(
          pointer.x - startX,
          pointer.y + getScrollTop() - startY,
        );
        if (isTouch) {
          if (distance > TOUCH_HOLD_TOLERANCE_PX) finish();
          return;
        }
        if (distance < MOUSE_DRAG_DISTANCE_PX) return;
        begin();
      }

      follow();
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
