import { Speaker } from "lucide-react"; // no design-system icon for a speaker yet

/**
 * A drawn map of the place where the music is playing: soft blue blocks and
 * streets, a green park, and a pin with rings spreading out of it like sound.
 * It is a picture in our own colours, not a real map, so it matches the app.
 */
export function VenueMap({ venue }: { venue: string }) {
  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden bg-[#0e2250]">
      <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full">
        {/* City blocks */}
        <g fill="#17316e">
          <rect x="-10" y="-10" width="120" height="70" rx="10" />
          <rect x="130" y="-10" width="90" height="70" rx="10" />
          <rect x="300" y="-10" width="120" height="70" rx="10" />
          <rect x="-10" y="170" width="100" height="70" rx="10" />
          <rect x="300" y="170" width="120" height="70" rx="10" />
          <rect x="-10" y="255" width="150" height="60" rx="10" />
          <rect x="170" y="255" width="250" height="60" rx="10" />
        </g>
        {/* Parks */}
        <g fill="#1c5a70">
          <rect x="-10" y="80" width="80" height="70" rx="14" />
          <rect x="350" y="80" width="70" height="70" rx="14" />
        </g>
        {/* Streets */}
        <g stroke="#2c4f9e" strokeLinecap="round" fill="none">
          <path d="M-10 205 H410" strokeWidth="9" />
          <path d="M-10 24 H410" strokeWidth="6" />
          <path d="M-10 246 H410" strokeWidth="6" />
          <path d="M130 -10 V310" strokeWidth="6" />
          <path d="M262 -10 C262 120 296 200 314 310" strokeWidth="9" />
          <path d="M334 -10 V310" strokeWidth="5" />
        </g>
        {/* Street names */}
        <g fill="#a9c2f5" fontSize="8" fontWeight="600" letterSpacing="0.5" textAnchor="middle">
          <text x="34" y="21">Empress Ave</text>
          <text x="368" y="202">Sheppard Ave</text>
          <text x="40" y="202">Sheppard Ave</text>
          <text x="368" y="243">Elmwood Ave</text>
          <text transform="translate(124 100) rotate(-90)">Beecroft Rd</text>
          <text transform="translate(281 60) rotate(-90)">Yonge St</text>
          <text transform="translate(328 100) rotate(-90)">Doris Ave</text>
        </g>
        {/* The square itself */}
        <rect x="162" y="122" width="76" height="68" rx="12" fill="#3a6fd8" opacity="0.55" />
        <ellipse cx="200" cy="156" rx="24" ry="16" fill="none" stroke="#bcd3ff" strokeWidth="1.5" opacity="0.7" />
      </svg>
      {/* The pin, with rings that spread out like sound */}
      <div className="absolute top-[52%] left-1/2 -translate-x-1/2 -translate-y-1/2">
        <span className="absolute -inset-5 animate-ping rounded-full bg-[#7fa8ff]/50 [animation-duration:2.4s]" />
        <span className="absolute -inset-9 animate-ping rounded-full bg-[#7fa8ff]/30 [animation-delay:0.8s] [animation-duration:2.4s]" />
        {/* The place where the music plays: a speaker box in the same blue circle with a white outline. */}
        <span className="relative grid size-8 place-items-center rounded-full border-[3px] border-white bg-[#5b8cff] text-white shadow-[0_0_14px_rgb(127_168_255/0.9)]">
          <Speaker className="size-[18px]" strokeWidth={2.25} />
        </span>
      </div>
      <span className="absolute top-[52%] left-1/2 -mt-[52px] -translate-x-1/2 rounded-full bg-white/95 px-3 py-1 text-[12px] leading-4 font-semibold whitespace-nowrap text-[#0e2250] shadow-[0_2px_8px_rgb(0_0_0/0.25)]">
        {venue}
      </span>
    </div>
  );
}
