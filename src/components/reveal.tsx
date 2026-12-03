"use client";

import { useEffect, useRef } from "react";

/** Longest reveal in globals.css (cliff draw plus its last line's delay), with margin. */
const DONE_AFTER = 2600;
/** A section plays once its top passes this share of the viewport above the bottom edge. */
const LINE = 0.12;

/**
 * Plays a section's reveal once, when it scrolls into view. The server renders the final state; this only
 * arms sections that start below that line, so nothing on screen at load ever blinks, and with reduced
 * motion (or no JavaScript) nothing is armed at all. After the reveal the attribute is removed, so hover
 * transitions run without the reveal's delays.
 */
export function Reveal({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Arm only what starts below the line the observer fires at, so it can never fire before it is armed.
    if (el.getBoundingClientRect().top < window.innerHeight * (1 - LINE)) return;
    el.dataset.reveal = "armed";
    let timer = 0;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        el.dataset.reveal = "in";
        timer = window.setTimeout(() => delete el.dataset.reveal, DONE_AFTER);
      },
      { rootMargin: `0px 0px -${LINE * 100}% 0px` },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      window.clearTimeout(timer);
      delete el.dataset.reveal;
    };
  }, []);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
