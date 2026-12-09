import type { Activity, CurrentUser, Kinsperson, Place, WeeklyAvailability } from "@/lib/types";

/**
 * Mock data — the single source of truth until Supabase is connected.
 * People, copy and places come from the "Kinsperson Phase 1 Screens" design,
 * written in the same voice.
 *
 * Photos live in /public/kinspeople/ (captured from the Phase 1 design);
 * a person without `photo` falls back to initials.
 */

//                           Sun       Mon       Tue       Wed       Thu       Fri       Sat
const EVENINGS: WeeklyAvailability = [null, [17, 21], [17, 21], [17, 21], [17, 21], [17, 21], [10, 18]];
const DAYTIME: WeeklyAvailability = [[12, 18], [12, 20], [12, 20], [12, 20], [12, 20], [12, 20], [10, 16]];
const WEEKENDS: WeeklyAvailability = [[10, 18], null, null, [16, 21], [16, 21], [16, 22], [10, 20]];
const FLEXIBLE: WeeklyAvailability = [[11, 19], [9, 21], [9, 21], [9, 21], [9, 21], [9, 21], [9, 21]];

export const kinspeople: Kinsperson[] = [
  {
    id: "kin-maya",
    slug: "maya-patel",
    headline: "Museum regular and library-cafe fan · Hindi, Gujarati, English",
    age: 28,
    photo: "/music/kinspeople/maya-patel.jpg",
    name: "Maya Patel",
    pronouns: "she/her",
    area: "The Annex",
    areaLong: "The Annex, Toronto",
    areaSlug: "toronto",
    price: 38,
    rating: 5.0,
    reviewCount: 61,
    kinshipCount: 140,
    languages: ["English", "Hindi", "Gujarati"],
    about:
      "Museum regular, library cafe fan and the friend who always has a book recommendation. I keep things calm and curious, and I love helping people feel at home in a new city.",
    goodFor: ["Museums", "Coffee and chat", "Walks"],
    availability: DAYTIME,
    replyTime: "Replies within an hour",
    verified: true,
    reviews: [
      { id: "r-m1", author: "Jordan P.", city: "Toronto", rating: 5, when: "4 days ago", text: "Maya showed me her favourite rooms at the ROM. Thoughtful, warm and great at conversation." },
      { id: "r-m2", author: "Grace H.", city: "Markham", rating: 5, when: "2 weeks ago", text: "Coffee turned into a long walk through the Annex. I left feeling lighter." },
    ],
    palette: ["#E9B7C4", "#A24B68"],
  },
  {
    id: "kin-priya",
    slug: "priya-nair",
    headline: "Board game teacher · Tamil and Malayalam practice",
    age: 34,
    photo: "/music/people/priya-nair.jpg",
    name: "Priya Nair",
    pronouns: "she/her",
    area: "Scarborough",
    areaLong: "Scarborough, Toronto",
    areaSlug: "scarborough",
    price: 42,
    rating: 4.8,
    reviewCount: 33,
    kinshipCount: 70,
    languages: ["English", "Malayalam", "Tamil"],
    about:
      "Board game collector and patient teacher of every rule. I'm happiest at a busy cafe table with a new game and good conversation.",
    goodFor: ["Board games", "Coffee and chat", "Language practice"],
    availability: WEEKENDS,
    replyTime: "Replies within a day",
    verified: true,
    reviews: [
      { id: "r-p1", author: "Kevin S.", city: "Scarborough", rating: 5, when: "3 weeks ago", text: "Priya taught me three new games in an hour. Fun, kind and very easy to talk to." },
      { id: "r-p2", author: "Leila M.", city: "Toronto", rating: 4, when: "1 month ago", text: "Lovely afternoon. Relaxed and respectful the whole time." },
    ],
    palette: ["#F2CFA0", "#B07433"],
  },
  {
    id: "kin-leah",
    slug: "leah-brooks",
    headline: "Morning walks and French practice · Leslieville local",
    age: 36,
    photo: "/music/kinspeople/leah-brooks.jpg",
    name: "Leah Brooks",
    pronouns: "she/her",
    area: "Leslieville",
    areaLong: "Leslieville, Toronto",
    areaSlug: "toronto",
    price: 35,
    rating: 4.7,
    reviewCount: 22,
    kinshipCount: 41,
    languages: ["English", "French"],
    about:
      "Morning walker, brunch enthusiast and happy to practise French with you. I like easy plans and honest conversation.",
    goodFor: ["Walks", "Coffee and chat", "Language practice"],
    availability: FLEXIBLE,
    replyTime: "Replies within a few hours",
    verified: true,
    reviews: [
      { id: "r-l1", author: "Sophie D.", city: "Toronto", rating: 5, when: "1 week ago", text: "A gentle walk along the Beach and great French practice. Highly recommend Leah." },
      { id: "r-l2", author: "Ben A.", city: "Etobicoke", rating: 4, when: "1 month ago", text: "Friendly and on time. We had a nice coffee and chat." },
    ],
    palette: ["#BFD8C4", "#4C7A58"],
  },
  {
    id: "kin-omar",
    slug: "omar-haddad",
    headline: "Patient conversation partner · English, Arabic, French",
    age: 38,
    photo: "/music/people/omar-haddad.jpg",
    name: "Omar Haddad",
    pronouns: "he/him",
    area: "North York",
    areaLong: "North York, Toronto",
    areaSlug: "north-york",
    price: 40,
    rating: 4.9,
    reviewCount: 39,
    kinshipCount: 88,
    languages: ["English", "Arabic", "French"],
    about:
      "Calm, curious and a big fan of library cafes. Happy to help you practise English, Arabic or French over coffee, or keep you company at a game night.",
    goodFor: ["Language practice", "Board games", "Coffee and chat"],
    availability: EVENINGS,
    replyTime: "Replies within a few hours",
    verified: true,
    reviews: [
      { id: "r-o1", author: "Mina K.", city: "North York", rating: 5, when: "5 days ago", text: "Omar is a patient listener. My English conversation confidence went way up." },
      { id: "r-o2", author: "Tom W.", city: "Richmond Hill", rating: 5, when: "3 weeks ago", text: "Great board game partner. Respectful and fun." },
    ],
    palette: ["#C9C3E6", "#5B4BA6"],
  },
  {
    id: "kin-chloe",
    slug: "chloe-martin",
    headline: "Lakeshore walks and small galleries · bilingual",
    age: 29,
    photo: "/music/people/chloe-martin.jpg",
    name: "Chloe Martin",
    pronouns: "she/her",
    area: "Etobicoke",
    areaLong: "Etobicoke, Toronto",
    areaSlug: "etobicoke",
    price: 36,
    rating: 4.8,
    reviewCount: 27,
    kinshipCount: 52,
    languages: ["English", "French"],
    about:
      "Lakeshore walks, small galleries and long talks. I'm bilingual, easygoing and always happy to try somewhere new.",
    goodFor: ["Walks", "Museums"],
    availability: DAYTIME,
    replyTime: "Replies within a few hours",
    verified: true,
    reviews: [
      { id: "r-c1", author: "Nadia F.", city: "Etobicoke", rating: 5, when: "2 weeks ago", text: "A beautiful walk at Humber Bay. Chloe is warm and a great listener." },
      { id: "r-c2", author: "Chris L.", city: "Mississauga", rating: 5, when: "1 month ago", text: "We visited a gallery and grabbed tea after. Easy company." },
    ],
    palette: ["#B9D3E8", "#3C7298"],
  },
  {
    id: "kin-daniel",
    slug: "daniel-osei",
    headline: "Strategy games and good coffee · Mississauga",
    age: 33,
    photo: "/music/kinspeople/daniel-osei.jpg",
    name: "Daniel Osei",
    pronouns: "he/him",
    area: "Mississauga",
    areaLong: "Mississauga",
    areaSlug: "mississauga",
    price: 39,
    rating: 4.6,
    reviewCount: 18,
    kinshipCount: 30,
    languages: ["English", "Twi"],
    about:
      "Strategy games, waterfront walks at Port Credit and good coffee. Laid-back, friendly and always on time.",
    goodFor: ["Board games", "Walks", "Coffee and chat"],
    availability: WEEKENDS,
    replyTime: "Replies within a day",
    verified: true,
    reviews: [
      { id: "r-d1", author: "Aisha B.", city: "Mississauga", rating: 5, when: "1 week ago", text: "Daniel made a quiet Saturday fun. Very respectful." },
      { id: "r-d2", author: "Ryan O.", city: "Oakville", rating: 4, when: "1 month ago", text: "Good chat and a nice walk by the lake." },
    ],
    palette: ["#D8C7A8", "#7A5C2E"],
  },
  {
    id: "kin-sam",
    slug: "sam-rivera",
    headline: "Museums, vintage markets and Spanish practice",
    age: 26,
    photo: "/music/kinspeople/sam-rivera.jpg",
    name: "Sam Rivera",
    pronouns: "they/them",
    area: "Kensington",
    areaLong: "Kensington Market, Toronto",
    areaSlug: "toronto",
    price: 34,
    rating: 4.9,
    reviewCount: 44,
    kinshipCount: 97,
    languages: ["English", "Spanish"],
    about:
      "Museums, vintage markets and long conversations about everything. Warm, a little goofy and always respectful of your pace.",
    goodFor: ["Museums", "Board games", "Coffee and chat"],
    availability: FLEXIBLE,
    replyTime: "Replies within an hour",
    verified: true,
    reviews: [
      { id: "r-s1", author: "Hana Y.", city: "Toronto", rating: 5, when: "3 days ago", text: "Sam is so easy to talk to. We wandered Kensington and lost track of time." },
      { id: "r-s2", author: "Luis G.", city: "Toronto", rating: 5, when: "2 weeks ago", text: "Spanish practice and a museum visit. Perfect afternoon." },
    ],
    palette: ["#D6CCF2", "#62509E"],
  },
];

/** Approved public meeting places (the design's list plus GTA coverage). */
export const places: Place[] = [
  { id: "harbourfront", name: "Harbourfront Centre", address: "235 Queens Quay W", kind: "Waterfront", hours: "Open until 10 pm", x: 52, y: 78 },
  { id: "union", name: "Union Station food hall", address: "65 Front St W", kind: "Transit hub", hours: "Open until 9 pm", x: 55, y: 66 },
  { id: "reference-library", name: "Toronto Reference Library cafe", address: "789 Yonge St", kind: "Library", hours: "Open until 8 pm", x: 58, y: 40 },
  { id: "trinity-bellwoods", name: "Trinity Bellwoods Park entrance", address: "790 Queen St W", kind: "Park", hours: "Open until dusk", x: 40, y: 60 },
  { id: "high-park", name: "High Park, main entrance", address: "1873 Bloor St W", kind: "Park", hours: "Open until midnight", x: 18, y: 46 },
  { id: "scarborough-tc", name: "Scarborough Town Centre", address: "300 Borough Dr", kind: "Mall food court", hours: "Open until 9 pm", x: 90, y: 22 },
  { id: "mel-lastman", name: "Mel Lastman Square", address: "5100 Yonge St, North York", kind: "Public square", hours: "Open until 11 pm", x: 60, y: 8 },
  { id: "square-one", name: "Square One food court", address: "100 City Centre Dr, Mississauga", kind: "Mall food court", hours: "Open until 9 pm", x: 4, y: 30 },
];

export const currentUser: CurrentUser = {
  id: "user-sofia",
  name: "Sofia",
  city: "Toronto, ON",
  email: "sofia@example.com",
  card: { brand: "Visa", last4: "4242", expires: "08/28" },
};

export const ACTIVITY_CATEGORIES = ["Coffee and chat", "Walks", "Language practice", "Board games", "Museums"] as const;

/** What people book. Two per Kinsperson for the preview. */
export const activities: Activity[] = [
  { id: "rom-afternoon", kinspersonSlug: "maya-patel", title: "ROM afternoon and a coffee chat", category: "Museums", minutes: 150, placeId: "reference-library", summary: "Meet at the library cafe, walk over to the ROM and explore a couple of favourite galleries together, then talk it over." },
  { id: "library-cafe-chat", kinspersonSlug: "maya-patel", title: "Library cafe chat", category: "Coffee and chat", minutes: 60, placeId: "reference-library", summary: "A calm hour of good conversation and book recommendations at the Toronto Reference Library cafe." },
  { id: "board-game-cafe-evening", kinspersonSlug: "priya-nair", title: "Board game cafe evening", category: "Board games", minutes: 150, placeId: "scarborough-tc", summary: "Learn two or three new games with a patient teacher. Great if you've wanted to try board games but don't know where to start." },
  { id: "tamil-malayalam-practice", kinspersonSlug: "priya-nair", title: "Tamil or Malayalam practice", category: "Language practice", minutes: 60, placeId: "scarborough-tc", summary: "Conversation practice for heritage speakers and beginners, at a busy food court table." },
  { id: "trinity-bellwoods-morning-walk", kinspersonSlug: "leah-brooks", title: "Morning walk in Trinity Bellwoods", category: "Walks", minutes: 90, placeId: "trinity-bellwoods", summary: "A gentle loop through the park and along Queen West, with a coffee stop on the way." },
  { id: "french-over-brunch", kinspersonSlug: "leah-brooks", title: "French practice over brunch", category: "Language practice", minutes: 90, placeId: "union", summary: "Casual French conversation over brunch. Beginners welcome; Leah keeps it slow and friendly." },
  { id: "english-conversation-practice", kinspersonSlug: "omar-haddad", title: "English conversation practice", category: "Language practice", minutes: 60, placeId: "mel-lastman", summary: "Build confidence speaking English about everyday life, work and the city. Arabic and French support if you need it." },
  { id: "north-york-game-night", kinspersonSlug: "omar-haddad", title: "Board game night in North York", category: "Board games", minutes: 120, placeId: "mel-lastman", summary: "Classic and new games at a busy spot near Mel Lastman Square. Easy to join, easy to win at least once." },
  { id: "high-park-walk", kinspersonSlug: "chloe-martin", title: "High Park walk", category: "Walks", minutes: 120, placeId: "high-park", summary: "Trails, the pond and Grenadier Cafe. A slow, chatty walk through Toronto's biggest park." },
  { id: "queen-west-gallery-hop", kinspersonSlug: "chloe-martin", title: "Gallery hop on Queen West", category: "Museums", minutes: 120, placeId: "trinity-bellwoods", summary: "Two or three small galleries along Queen West, with time to talk about what you saw." },
  { id: "strategy-games-and-coffee", kinspersonSlug: "daniel-osei", title: "Strategy games and coffee", category: "Board games", minutes: 120, placeId: "square-one", summary: "Chess, Catan or something new, over good coffee. Daniel adjusts to how competitive you want to be." },
  { id: "mississauga-coffee-chat", kinspersonSlug: "daniel-osei", title: "Coffee and a long chat", category: "Coffee and chat", minutes: 60, placeId: "square-one", summary: "An hour of easy conversation in Mississauga, for anyone new to the area or just wanting company." },
  { id: "museum-day", kinspersonSlug: "sam-rivera", title: "Museum day with good conversation", category: "Museums", minutes: 180, placeId: "union", summary: "Pick a museum together, wander at your own pace, and talk about everything along the way." },
  { id: "spanish-over-coffee", kinspersonSlug: "sam-rivera", title: "Spanish practice over coffee", category: "Language practice", minutes: 60, placeId: "union", summary: "Friendly Spanish conversation for any level, from travel phrases to keeping up a long-lost language." },
  { id: "harbourfront-waterfront-walk", kinspersonSlug: "sam-rivera", title: "Harbourfront waterfront walk", category: "Walks", minutes: 90, placeId: "harbourfront", summary: "An easy stroll along the lake and the boardwalk, with a stop to watch the boats. Good for first-timers and for chatting at your own pace." },
];

export function findKinsperson(slug: string): Kinsperson | undefined {
  return kinspeople.find((k) => k.slug === slug);
}

export function findActivity(id: string): Activity | undefined {
  return activities.find((a) => a.id === id);
}

export function activitiesFor(slug: string): Activity[] {
  return activities.filter((a) => a.kinspersonSlug === slug);
}

export function findPlace(id: string): Place | undefined {
  return places.find((p) => p.id === id);
}
