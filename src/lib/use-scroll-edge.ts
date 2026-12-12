"use client";

import { useEffect, useRef, useState } from "react";

export type ScrollEdge = "none" | "start" | "end";

/** Track horizontal scroll overflow edges on a wrapped table container. */
export function useScrollEdge(
  dep: number,
  initial: ScrollEdge = "none",
  { onlyEnd = false }: { onlyEnd?: boolean } = {},
) {
  const [scrollEdge, setScrollEdge] = useState<ScrollEdge>(initial);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;

    const updateScrollEdge = () => {
      const maxScrollLeft = wrap.scrollWidth - wrap.clientWidth;

      if (maxScrollLeft <= 1) {
        setScrollEdge("none");
        return;
      }

      const table = wrap.querySelector("table");
      if (!table) {
        setScrollEdge("none");
        return;
      }

      const isRtl = getComputedStyle(wrap).direction === "rtl";
      const wrapBounds = wrap.getBoundingClientRect();
      const contentBounds = table.getBoundingClientRect();
      const viewportStart = wrapBounds.left + wrap.clientLeft;
      const viewportEnd = viewportStart + wrap.clientWidth;
      const atStart = isRtl
        ? Math.abs(contentBounds.right - viewportEnd) <= 1
        : Math.abs(contentBounds.left - viewportStart) <= 1;
      const atEnd = isRtl
        ? Math.abs(contentBounds.left - viewportStart) <= 1
        : Math.abs(contentBounds.right - viewportEnd) <= 1;

      if (atStart) {
        setScrollEdge("end");
      } else if (!onlyEnd && atEnd) {
        setScrollEdge("start");
      } else {
        setScrollEdge("none");
      }
    };

    updateScrollEdge();
    wrap.addEventListener("scroll", updateScrollEdge, { passive: true });

    const resizeObserver = new ResizeObserver(updateScrollEdge);
    resizeObserver.observe(wrap);
    const table = wrap.querySelector("table");
    if (table) resizeObserver.observe(table);

    return () => {
      wrap.removeEventListener("scroll", updateScrollEdge);
      resizeObserver.disconnect();
    };
  }, [dep, onlyEnd]);

  return { wrapRef, scrollEdge } as const;
}
