"use client";

import { useEffect, useRef, useState } from "react";

const heading = "Estimate My ";
const emphasis = "Refund";
const fullHeading = heading + emphasis;
const revealThreshold = 0.25;

export function RefundIntro({ year }: { year: number }) {
  const introRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [typedCount, setTypedCount] = useState(fullHeading.length);

  useEffect(() => {
    const intro = introRef.current;
    const title = headingRef.current;
    if (!intro || !title || !("IntersectionObserver" in window)) return;

    let typingTimer: number | undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio >= revealThreshold && intro.dataset.reveal !== "visible") {
        intro.dataset.reveal = "visible";
        let nextCount = 0;
        setTypedCount(0);
        typingTimer = window.setInterval(() => {
          nextCount += 1;
          setTypedCount(nextCount);
          if (nextCount === fullHeading.length) window.clearInterval(typingTimer);
        }, 65);
      } else if (!entry.isIntersecting) {
        window.clearInterval(typingTimer);
        setTypedCount(0);
        intro.dataset.reveal = "pending";
      }
    }, { threshold: [0, revealThreshold] });
    observer.observe(title);

    return () => {
      observer.disconnect();
      window.clearInterval(typingTimer);
      delete intro.dataset.reveal;
    };
  }, []);

  return (
    <div className="refund-intro" ref={introRef}>
      <span className="refund-year">{year} tax year</span>
      <h1 id="refund-title" ref={headingRef} aria-label={fullHeading}>
        <span className="refund-title-placeholder" aria-hidden="true">
          {heading}<em>{emphasis}</em>
        </span>
        <span className="refund-title-typed" aria-hidden="true">
          {heading.slice(0, typedCount)}
          <em>{emphasis.slice(0, Math.max(0, typedCount - heading.length))}</em>
          {typedCount < fullHeading.length && <span className="refund-typing-cursor" />}
        </span>
      </h1>
      <p>Estimate your federal refund or balance due using your W-2 wages, Schedule C business income, and eligible tax credits.</p>
    </div>
  );
}
