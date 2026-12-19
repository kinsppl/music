"use client";
import { useEffect } from "react";

/*
 * The old playback page. Music now plays on the homepage: anyone taps Play in the banner.
 * This page only sends people there, keeping a ?session= name if the link had one.
 */
export default function Playback() {
  useEffect(() => {
    location.replace("/" + location.search);
  }, []);
  return (
    <main className="mx-auto max-w-lg p-6">
      <p>
        Music now plays on the <a href="/" className="underline">Kinsmusic homepage</a>. Tap Play in the banner.
      </p>
    </main>
  );
}
