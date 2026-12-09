"use client";

import {
  ArrowRight,
  ChevronDown,
  Earth,
  MapPin,
  Plus,
  X,
} from "@/components/icons";
import { useMemo, useState } from "react";
import { cn } from "@/lib/format";
import type { Activity, ActivityCategory, Kinsperson } from "@/lib/types";
import { customEvents, venueStops } from "@/lib/data/events";
import { ActivityCard, CATEGORY_STYLE } from "./activity-card";
import { Carousel, CAROUSEL_ITEM } from "./carousel";
import { VenueCard } from "./venue-card";
import { PersonCard } from "./person-card";
import { MeetInPublicCard } from "./safety-card";
import { setHomeTab, useHomeTab } from "./app-header";

/*
 * Home. People book an activity (the service), not a person, so Activities is
 * the first tab; People is a LinkedIn-style list of hosts. Filters are about
 * what you want to do — category, language, area — not who someone is.
 */


/**
 * Card backgrounds in /public/artwork: a still picture by default and the
 * animated version that plays on hover (or automatically on touch screens).
 * The red one has no GIF, so it gets a slow drift and zoom instead.
 */
const CARD_ART: Array<{ still: string; gif?: string }> = [
  // Blue first, green second, then red and purple.
  { still: "/music/artwork/card-04.jpg", gif: "/music/artwork/bg-07.webp" },
  { still: "/music/artwork/card-03.jpg", gif: "/music/artwork/bg-01.webp" },
  { still: "/music/artwork/card-01.jpg" },
  { still: "/music/artwork/card-02.jpg", gif: "/music/artwork/bg-02.webp" },
  { still: "/music/artwork/card-05.jpg", gif: "/music/artwork/bg-06.webp" },
  { still: "/music/artwork/card-06.jpg", gif: "/music/artwork/bg-03.webp" },
  { still: "/music/artwork/card-07.jpg", gif: "/music/artwork/bg-09.webp" },
  { still: "/music/artwork/card-08.jpg", gif: "/music/artwork/bg-04.webp" },
];

const CATEGORIES = Object.keys(CATEGORY_STYLE) as ActivityCategory[];

/** Title of a carousel row, with an optional round arrow beside it. */
function RowHeading({
  id,
  title,
  onOpen,
}: {
  id: string;
  title: string;
  onOpen?: () => void;
}) {
  return (
    <div className="flex items-center gap-3">
      <h2
        id={id}
        className="text-[22px] leading-7 font-semibold tracking-[-0.02em] md:text-[26px] md:leading-8"
      >
        {title}
      </h2>
      {onOpen ? (
        <button
          type="button"
          aria-label={`See all ${title}`}
          onClick={onOpen}
          className="lit-pill grid size-10 shrink-0 place-items-center rounded-full active:scale-95"
        >
          <ArrowRight className="size-6" aria-hidden />
        </button>
      ) : null}
    </div>
  );
}

const FLAGS: Record<string, string> = { Korean: "🇰🇷" };
/** Demo "Nearby": the downtown core, where the demo user is. */
const NEARBY = /Downtown|Annex|Kensington|Leslieville/;

/** Best match: rating, then experience. */
function bestMatch(a: Kinsperson, b: Kinsperson) {
  return b.rating - a.rating || b.kinshipCount - a.kinshipCount;
}

export function HomeView({
  kinspeople,
  activities,
}: {
  kinspeople: Kinsperson[];
  activities: Activity[];
}) {
  // The selected section is shared with the top bar (app-header.tsx), which lives in the layout.
  const tab = useHomeTab();
  const setTab = setHomeTab;
  const [category, setCategory] = useState<"" | ActivityCategory>("");
  const [nearby, setNearby] = useState(false);
  const [language, setLanguage] = useState("");

  const bySlug = useMemo(
    () => new Map(kinspeople.map((k) => [k.slug, k])),
    [kinspeople],
  );
  const languages = useMemo(
    () => [...new Set(kinspeople.flatMap((k) => k.languages))].sort(),
    [kinspeople],
  );

  const hostMatches = (k: Kinsperson | undefined): k is Kinsperson =>
    Boolean(k) &&
    (!nearby || NEARBY.test(k!.areaLong)) &&
    (!language || k!.languages.includes(language));

  const activityResults = activities
    .filter((a) => !category || a.category === category)
    .filter((a) => hostMatches(bySlug.get(a.kinspersonSlug)))
    .toSorted((a, b) =>
      bestMatch(bySlug.get(a.kinspersonSlug)!, bySlug.get(b.kinspersonSlug)!),
    );

  const peopleResults = kinspeople.filter(hostMatches).toSorted(bestMatch);

  const showsExperiences = tab === "all" || tab === "activities";
  const count = showsExperiences
    ? activityResults.length
    : peopleResults.length;
  const noun = showsExperiences
    ? count === 1
      ? "experience"
      : "experiences"
    : count === 1
      ? "person"
      : "people";

  function clearAll() {
    setCategory("");
    setNearby(false);
    setLanguage("");
  }

  /** The filter pills. "center" puts them in the middle of their row; "right" pushes them to the right edge. */
  const quickFilters = (align: "center" | "right") => (
    <div
      role="group"
      aria-label="Quick filters"
      className={cn(
        "no-scrollbar flex gap-2 overflow-x-auto md:gap-2.5",
        align === "center" &&
          "-mx-4 px-4 md:mx-0 md:px-0 [&>:first-child]:ml-auto [&>:last-child]:mr-auto",
        align === "right" && "[&>:first-child]:ml-auto",
      )}
    >
      <button
        type="button"
        aria-label="Clear filters"
        onClick={clearAll}
        className="filter-pill lit-pill size-11 shrink-0"
      >
        <X className="size-[22px]" strokeWidth={3} aria-hidden />
      </button>
      <label
        aria-pressed={Boolean(language)}
        className="filter-pill lit-pill relative h-11 shrink-0 gap-3 px-5 text-[17px] leading-[22px] whitespace-nowrap focus-within:outline-2 focus-within:outline-accent"
      >
        {FLAGS[language] ? (
          <span aria-hidden className="text-[20px]">
            {FLAGS[language]}
          </span>
        ) : (
          <Earth className="size-6" />
        )}
        {language || "Any language"}
        <ChevronDown
          className="ml-2 size-[20px]"
          strokeWidth={2.6}
          aria-hidden
        />
        <select
          aria-label="Language"
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
          className="absolute inset-0 cursor-pointer opacity-0"
        >
          <option value="">Any language</option>
          {languages.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        aria-pressed={nearby}
        onClick={() => setNearby(!nearby)}
        className="filter-pill lit-pill h-11 shrink-0 gap-3 px-5 text-[17px] leading-[22px] whitespace-nowrap"
      >
        <MapPin className="size-[22px]" strokeWidth={2} aria-hidden />
        Nearby
      </button>
      <button
        type="button"
        aria-label="More filters"
        className="filter-pill size-11 shrink-0 !border-black/25 !bg-[#8e8e93] !text-white"
      >
        <Plus className="size-[22px]" strokeWidth={2.4} aria-hidden />
      </button>
    </div>
  );

  const experiencesHeading = (
    <div className="flex items-center gap-3">
      <h2
        id="custom-experiences"
        className="text-[22px] leading-7 font-semibold tracking-[-0.02em] md:text-[26px] md:leading-8"
      >
        Custom Experiences
      </h2>
      {/* Opens the Experiences tab (also shown there, so the heading looks the same on both tabs); there's no trip plan page (bookings follow Samira's flow). */}
      <button
        type="button"
        aria-label="See all Custom Experiences"
        onClick={() => setTab("activities")}
        className="lit-pill grid size-10 shrink-0 cursor-pointer place-items-center rounded-full active:scale-95"
      >
        <ArrowRight className="size-6" aria-hidden />
      </button>
    </div>
  );

  return (
    <>
      <h1 className="sr-only">Find something to do together</h1>

      {/* Breathing room between the top bar and the first row. */}
      <div aria-hidden className="h-0.5 md:h-1.5" />

      {!showsExperiences ? quickFilters("center") : null}

      <p aria-live="polite" className="sr-only">
        {count} {noun} in Toronto and the GTA
      </p>

      {showsExperiences ? (
        <div className="flex flex-col gap-8">
          <section
            aria-labelledby="custom-experiences"
            className="flex flex-col gap-3.5"
          >
            {count === 0 ? (
              <>
                {experiencesHeading}
                <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center">
                  <p className="text-[15px] font-semibold">
                    Nothing matches those filters.
                  </p>
                  <button
                    type="button"
                    onClick={clearAll}
                    className="ios-btn ios-tinted h-11 px-5 text-[15px]"
                  >
                    Clear filters
                  </button>
                </div>
              </>
            ) : (
              <Carousel label="Custom Experiences" header={experiencesHeading}>
                {/* One card per picture; each takes the next stop of the plan. */}
                {customEvents.slice(0, 1).flatMap((e) => {
                  const stops = venueStops(e);
                  return CARD_ART.map((art, i) => (
                    <VenueCard
                      key={art.still}
                      className={CAROUSEL_ITEM}
                      event={e}
                      stop={stops[i % stops.length]!}
                      still={art.still}
                      gif={art.gif}
                      priority={i < 4}
                      onAddPeople={() => setTab("people")}
                    />
                  ));
                })}
                <MeetInPublicCard className={CAROUSEL_ITEM} />
              </Carousel>
            )}
          </section>


          {/* The experiences by category live in the Experiences tab; All just shows the Experiences row and the Kinspeople row. */}
          {tab === "activities" ? CATEGORIES.map((c) => {
            const items = activityResults.filter((a) => a.category === c);
            if (!items.length) return null;
            const id = `row-${c.toLowerCase().replace(/[^a-z]+/g, "-")}`;
            return (
              <section
                key={c}
                aria-labelledby={id}
                className="flex flex-col gap-3.5"
              >
                <Carousel
                  label={c}
                  header={
                    <RowHeading
                      id={id}
                      title={c}
                      onOpen={category === c ? undefined : () => setCategory(c)}
                    />
                  }
                >
                  {items.map((a) => (
                    <ActivityCard
                      key={a.id}
                      activity={a}
                      onAddPeople={() => setTab("people")}
                      className={CAROUSEL_ITEM}
                    />
                  ))}
                </Carousel>
              </section>
            );
          }) : null}

          {/* The Kinspeople catalog comes last on the All tab. */}
          {tab === "all" && peopleResults.length ? (
            <section
              aria-labelledby="row-kinspeople"
              className="flex flex-col gap-3.5"
            >
              <Carousel
                label="Kinspeople"
                header={
                  <RowHeading
                    id="row-kinspeople"
                    title="Kinspeople"
                    onOpen={() => setTab("people")}
                  />
                }
              >
                {peopleResults.map((k, i) => (
                  <PersonCard
                    key={k.id}
                    kin={k}
                    priority={i < 4}
                    className={CAROUSEL_ITEM}
                  />
                ))}
              </Carousel>
            </section>
          ) : null}
        </div>
      ) : count === 0 ? (
        <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center">
          <p className="text-[15px] font-semibold">
            Nothing matches those filters.
          </p>
          <button
            type="button"
            onClick={clearAll}
            className="ios-btn ios-tinted h-11 px-5 text-[15px]"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-5 xl:grid-cols-4">
          {peopleResults.map((k, i) => (
            <PersonCard key={k.id} kin={k} priority={i < 4} />
          ))}
          <MeetInPublicCard />
        </div>
      )}
    </>
  );
}
