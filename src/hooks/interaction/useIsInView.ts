"use client";

import { type RefObject, useEffect, useState } from "react";

/** Whether an element is on screen. Assumed visible until measured. */
export function useIsInView(ref: RefObject<HTMLElement | null>) {
  const [isInView, setIsInView] = useState(true);

  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => setIsInView(entries.at(-1)?.isIntersecting ?? true),
      { threshold: 0.75 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);

  return isInView;
}
