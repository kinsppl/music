"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/format";

/*
 * The Kinsppl ring button (ws-cta), the same one as the "Get started" button on kinsppl.com.
 * Its border colour comes from a recording stored as a picture: each row is one frame, each
 * column one degree around the ring. This plays it back, like kinsppl.com does, but only
 * 30 times a second and only while the button is on screen, so it doesn't slow the phone.
 */

const FPS = 60; // the recording's own speed
const DRAW_FPS = 15; // how often we repaint the ring (lower = smoother page on phones)
const FADE = 0.4; // seconds of cross-fade from the last frame back to the first

type Ring = { data: Uint8ClampedArray; w: number; h: number };
let ring: Promise<Ring> | null = null;

function loadRing(): Promise<Ring> {
  ring ??= new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = img.width;
      c.height = img.height;
      const x = c.getContext("2d");
      if (!x) return reject(new Error("No canvas"));
      x.drawImage(img, 0, 0);
      resolve({ data: x.getImageData(0, 0, img.width, img.height).data, w: img.width, h: img.height });
    };
    img.onerror = () => reject(new Error("Ring picture missing"));
    img.src = "/preview/brand/ring.png";
  });
  return ring;
}

function gradient({ data, w, h }: Ring, seconds: number) {
  const row = (i: number, out: Float32Array) => {
    i = ((i % h) + h) % h;
    const o = i * w * 4;
    for (let a = 0; a < w; a++) {
      const k = o + a * 4;
      out[a * 3] = data[k];
      out[a * 3 + 1] = data[k + 1];
      out[a * 3 + 2] = data[k + 2];
    }
  };
  const A = new Float32Array(w * 3);
  const B = new Float32Array(w * 3);
  const length = h / FPS;
  let t = ((seconds % (length + FADE)) + (length + FADE)) % (length + FADE);
  let mix = 0;
  if (t <= (h - 1) / FPS) {
    const f = t * FPS;
    const i = Math.floor(f);
    mix = f - i;
    row(i, A);
    row(i + 1, B);
  } else {
    t = (t - (h - 1) / FPS) / (FADE + 1 / FPS);
    mix = Math.min(1, t);
    row(h - 1, A);
    row(0, B);
  }
  // Every 4th degree is plenty for a 3px ring and a quarter of the work.
  let s = "conic-gradient(from 0deg";
  for (let a = 0; a <= w; a += 4) {
    const k = (a % w) * 3;
    const r = A[k] + (B[k] - A[k]) * mix;
    const g = A[k + 1] + (B[k + 1] - A[k + 1]) * mix;
    const b = A[k + 2] + (B[k + 2] - A[k + 2]) * mix;
    s += `,rgb(${r | 0},${g | 0},${b | 0}) ${(a * 360) / w}deg`;
  }
  return s + ")";
}

/** Plays the ring's moving colours into --ring on any element, so a circle or a picture can use the same iridescent colours. */
export function useRing(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let stopped = false;
    let frame = 0;
    let visible = true;
    let last = 0;
    const start = performance.now();
    const seen = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
    seen.observe(el);
    void loadRing()
      .then((data) => {
        if (stopped) return;
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          el.style.setProperty("--ring", gradient(data, 0));
          return;
        }
        const tick = (now: number) => {
          if (stopped) return;
          if (visible && !document.hidden && now - last >= 1000 / DRAW_FPS) {
            last = now;
            el.style.setProperty("--ring", gradient(data, (now - start) / 1000));
          }
          frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      })
      .catch(() => {});
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      seen.disconnect();
    };
  }, []);
}

export function RingButton({ children, onClick, href, className, label, box = false }: { children: ReactNode; onClick?: () => void; href?: string; className?: string; label?: string; box?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  useRing(ref);
  const cls = cn("ws-cta cta-md", className);
  if (box) return <div ref={ref as React.RefObject<HTMLDivElement>} className={cls}>{children}</div>;
  return href ? (
    <a ref={ref as React.RefObject<HTMLAnchorElement>} href={href} aria-label={label} className={cls}>
      {children}
    </a>
  ) : (
    <button ref={ref as React.RefObject<HTMLButtonElement>} type="button" onClick={onClick} aria-label={label} className={cls}>
      {children}
    </button>
  );
}
