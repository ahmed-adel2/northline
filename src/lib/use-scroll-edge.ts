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
      } else if (wrap.scrollLeft <= 1) {
        setScrollEdge("end");
      } else if (!onlyEnd && maxScrollLeft - wrap.scrollLeft <= 1) {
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
