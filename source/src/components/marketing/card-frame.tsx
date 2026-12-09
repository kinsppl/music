"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import { cn } from "@/lib/format";

/*
 * The outside of a marketing activity card: the picture, plus its animated
 * version that fades in on hover with a mouse (like the app's Home cards).
 * Phones and tablets show the still only, so the marketing pages stay light.
 * The card's text is passed in as children and stays server rendered.
 */
export function CardFrame({
  still,
  animated,
  className,
  children,
}: {
  still: string;
  /** Animated version, played on hover. */
  animated?: string;
  className?: string;
  children: ReactNode;
}) {
  const [hovering, setHovering] = useState(false);
  const [loaded, setLoaded] = useState(false);

  return (
    <article
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") setHovering(true);
      }}
      onPointerLeave={() => {
        setHovering(false);
        setLoaded(false);
      }}
      className={className}
    >
      <Image src={still} alt="" fill sizes="(max-width: 640px) 50vw, 280px" className="object-cover" />
      {animated && hovering ? (
        <Image
          src={animated}
          alt=""
          fill
          unoptimized
          sizes="(max-width: 640px) 50vw, 280px"
          onLoad={() => setLoaded(true)}
          className={cn("object-cover transition-opacity duration-300", loaded ? "opacity-100" : "opacity-0")}
        />
      ) : null}
      {children}
    </article>
  );
}
