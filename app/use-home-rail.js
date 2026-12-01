"use client";

import { useEffect, useRef, useState } from "react";

export default function useHomeRail() {
  const rail = useRef(null);
  const [scrollable, setScrollable] = useState(false);

  function move(direction) {
    const element = rail.current;
    const [first, second] = element.children;
    if (!second) return;
    const end = element.scrollWidth - element.clientWidth;
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth";
    const step = second.offsetLeft - first.offsetLeft;
    const atEdge = direction > 0 ? element.scrollLeft >= end - 2 : element.scrollLeft <= 2;
    const left = atEdge ? (direction > 0 ? 0 : end) : element.scrollLeft + direction * step;
    element.scrollTo({ left, behavior });
  }

  useEffect(() => {
    const element = rail.current;
    const measure = () => setScrollable(element.scrollWidth - element.clientWidth > 2);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return { rail, scrollable, move };
}
