/**
 * GTA launch areas: one keyword landing page each (/rent-a-friend/[area]).
 *
 * Every area has its own copy and local ideas so the pages aren't
 * near-duplicates of each other (search engines rank thin, templated city
 * pages poorly). Add an area here and it gets a page, a sitemap entry and
 * links from the cover page and footer.
 *
 * Copy rules (so nobody misreads what Kinspeople is): people book an
 * activity, not a person. Every idea is platonic, at a public place, and
 * fits a category the app offers (coffee and chat, walks, language
 * practice, board games, museums). No nights out, bars, private rooms,
 * dinners for two or "plus one" framing. No dashes in sentences
 * (docs/marketing-copy-guide.md).
 */

export interface AreaIdea {
  title: string;
  body: string;
}

export interface Area {
  slug: string;
  name: string;
  /** Shown under the name, e.g. "Peel Region". */
  region: string;
  /** One-line hook for cards and the meta description. */
  tagline: string;
  intro: string;
  ideas: AreaIdea[];
  /** Slugs of neighbouring areas, for internal links. */
  nearby: string[];
}

export const AREAS: Area[] = [
  {
    slug: "toronto",
    name: "Toronto",
    region: "Old Toronto & Downtown",
    tagline: "Gallery visits, market walks and café chats with a local who knows the city.",
    intro:
      "New to the city, visiting for a week, or just want company for something you've been meaning to do? Meet a friendly local at a public place, from a walk through Kensington Market to an afternoon at the AGO.",
    ideas: [
      {
        title: "Kensington Market walk",
        body: "A daytime walk through the market with a coffee stop, hosted by someone who knows the stalls.",
      },
      {
        title: "An afternoon at the AGO",
        body: "Walk the galleries together and talk about what you see.",
      },
      {
        title: "Language practice at the Reference Library",
        body: "Practise English, French, Korean and more in the library's busy café.",
      },
      {
        title: "Harbourfront walk",
        body: "Along the water to the Music Garden on a weekend afternoon.",
      },
    ],
    nearby: ["north-york", "etobicoke", "scarborough"],
  },
  {
    slug: "north-york",
    name: "North York",
    region: "City of Toronto",
    tagline: "Board game cafés, Edwards Gardens and coffee along Yonge.",
    intro:
      "North York's stretch of Yonge Street is full of cafés, and its parks are some of the calmest in the city. Locals here host board game afternoons, language practice over bubble tea and slow walks through Edwards Gardens.",
    ideas: [
      {
        title: "Board game café afternoon",
        body: "Learn a new game with a patient host who already knows the rules.",
      },
      {
        title: "Edwards Gardens walk",
        body: "Garden paths and easy conversation on a daytime loop.",
      },
      {
        title: "Korean conversation over bubble tea",
        body: "Practise Korean, or English, at a busy café on Yonge.",
      },
    ],
    nearby: ["toronto", "richmond-hill", "vaughan"],
  },
  {
    slug: "scarborough",
    name: "Scarborough",
    region: "City of Toronto",
    tagline: "The Bluffs, Rouge Park trails and café chats close to home.",
    intro:
      "Scarborough has some of Toronto's best nature. Find someone to walk the Bluffs with, take an easy trail in the Rouge, or practise a language over coffee.",
    ideas: [
      {
        title: "Scarborough Bluffs walk",
        body: "A daytime walk at Bluffer's Park, with the cliffs on one side and the lake on the other.",
      },
      {
        title: "Rouge National Urban Park trail",
        body: "An easy hike on a busy trail, with someone who doesn't mind stopping for photos.",
      },
      {
        title: "Tamil or English practice over coffee",
        body: "Relaxed conversation practice at a café near Scarborough Town Centre.",
      },
    ],
    nearby: ["toronto", "markham", "north-york"],
  },
  {
    slug: "etobicoke",
    name: "Etobicoke",
    region: "City of Toronto",
    tagline: "Lakeshore walks, Humber Bay views and unhurried café chats.",
    intro:
      "Etobicoke is made for unhurried plans: a walk along the lake at Humber Bay, or an hour of coffee and conversation in the Kingsway. Good company makes it something to look forward to.",
    ideas: [
      {
        title: "Humber Bay Park walk",
        body: "Skyline views across the lake on a daytime loop.",
      },
      {
        title: "Coffee and chat in the Kingsway",
        body: "An unhurried hour at a café on Bloor West, with someone who's actually listening.",
      },
      {
        title: "French practice in Mimico",
        body: "Brush up on your French at a busy café by the lake.",
      },
    ],
    nearby: ["toronto", "mississauga", "oakville"],
  },
  {
    slug: "mississauga",
    name: "Mississauga",
    region: "Peel Region",
    tagline: "Celebration Square, Riverwood trails and the Port Credit waterfront.",
    intro:
      "Mississauga has plenty of room for easy, public plans: a walk through the Riverwood Conservancy, language practice at the Central Library or an afternoon by the lighthouse in Port Credit, each with a friendly local.",
    ideas: [
      {
        title: "Language practice at the Central Library",
        body: "Conversation practice in one of the GTA's biggest public libraries, next to Celebration Square.",
      },
      {
        title: "Riverwood Conservancy walk",
        body: "Gardens and forest trails on a daytime walk.",
      },
      {
        title: "Port Credit waterfront walk",
        body: "The lighthouse, the pier and a coffee on Lakeshore Road.",
      },
    ],
    nearby: ["etobicoke", "brampton", "oakville"],
  },
  {
    slug: "brampton",
    name: "Brampton",
    region: "Peel Region",
    tagline: "Gage Park, Heart Lake trails and chai with good conversation.",
    intro:
      "Brampton has a strong sense of community, but it can still be hard to find someone free on a Saturday afternoon. Meet a local for a walk in Gage Park, an easy trail at Heart Lake or Punjabi and Hindi practice over chai.",
    ideas: [
      {
        title: "Gage Park and downtown Brampton",
        body: "The gardens in summer, the rink in winter, and chai afterwards.",
      },
      {
        title: "Heart Lake Conservation Area",
        body: "Busy trails around the lake on a daytime walk.",
      },
      {
        title: "Punjabi or Hindi practice over chai",
        body: "Relaxed conversation practice at a café downtown.",
      },
    ],
    nearby: ["mississauga", "vaughan"],
  },
  {
    slug: "markham",
    name: "Markham",
    region: "York Region",
    tagline: "Bubble tea chats, Main Street Unionville and Toogood Pond.",
    intro:
      "Markham is the GTA's capital of bubble tea. Hosts here run Mandarin and Cantonese practice over tea, walks along historic Main Street Unionville and card game afternoons at busy cafés.",
    ideas: [
      {
        title: "Mandarin or Cantonese practice over bubble tea",
        body: "Practise with a patient native speaker at a café you'd never find alone.",
      },
      {
        title: "Main Street Unionville and Toogood Pond",
        body: "A historic main street and an easy loop around the pond.",
      },
      {
        title: "Card game café afternoon",
        body: "Relaxed, friendly and much more fun than scrolling at home.",
      },
    ],
    nearby: ["richmond-hill", "scarborough", "north-york"],
  },
  {
    slug: "vaughan",
    name: "Vaughan",
    region: "York Region",
    tagline: "The McMichael gallery, Kortright trails and Woodbridge cafés.",
    intro:
      "Some plans just need someone to go with: an afternoon at the McMichael Canadian Art Collection in Kleinburg, or a walk on the Kortright Centre trails. A local in Vaughan is happy to come along.",
    ideas: [
      {
        title: "A visit to the McMichael",
        body: "Group of Seven paintings, then a walk around the grounds.",
      },
      {
        title: "Kortright Centre trails",
        body: "Forest walks and fresh air on marked trails.",
      },
      {
        title: "Italian practice over espresso",
        body: "Conversation practice at a busy café in Woodbridge.",
      },
    ],
    nearby: ["north-york", "richmond-hill", "brampton"],
  },
  {
    slug: "richmond-hill",
    name: "Richmond Hill",
    region: "York Region",
    tagline: "Mill Pond walks, library chats and Yonge Street cafés.",
    intro:
      "Richmond Hill is quieter than downtown, which makes it a good place for relaxed plans: a walk around Mill Pond, language practice at the Central Library or a long coffee on Yonge with a friendly local.",
    ideas: [
      {
        title: "Mill Pond Park loop",
        body: "An easy walk around the pond and through the old village.",
      },
      {
        title: "Farsi or Mandarin practice at the library",
        body: "Conversation practice at the Richmond Hill Central Library.",
      },
      {
        title: "Coffee and chat on Yonge",
        body: "An unhurried hour at a café, with someone who's actually listening.",
      },
    ],
    nearby: ["markham", "vaughan", "north-york"],
  },
  {
    slug: "oakville",
    name: "Oakville",
    region: "Halton Region",
    tagline: "Downtown Oakville, Bronte Harbour and lakefront parks.",
    intro:
      "Oakville's lakefront is made for slow afternoons. Book a stroll through downtown Oakville, a walk at Bronte Harbour or a gallery visit at Gairloch Gardens with someone who knows the area.",
    ideas: [
      {
        title: "Downtown Oakville stroll",
        body: "Cafés on Lakeshore Road, then the waterfront park.",
      },
      {
        title: "Bronte Harbour walk",
        body: "Boats, the pier and a daytime walk along the water.",
      },
      {
        title: "Oakville Galleries at Gairloch Gardens",
        body: "A small gallery in a lakeside garden, and someone to talk it over with.",
      },
    ],
    nearby: ["mississauga", "etobicoke"],
  },
];

export function getArea(slug: string): Area | undefined {
  return AREAS.find((a) => a.slug === slug);
}
