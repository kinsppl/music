"use client";

import type { AnchorHTMLAttributes, MouseEvent } from "react";

/**
 * A link to a spot further down the same page that slides there smoothly
 * (instantly if the visitor prefers less motion). Without JavaScript it still
 * works as a normal jump link.
 */
export function ScrollLink({ target, onClick, ...props }: { target: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  function go(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event);
    const el = document.getElementById(target);
    if (!el || event.defaultPrevented) return;
    event.preventDefault();
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
    // Keep the address in sync (#booking) without adding a history step or a second jump.
    history.replaceState(null, "", `#${target}`);
  }

  return <a href={`#${target}`} onClick={go} {...props} />;
}
