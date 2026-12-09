import type { ActivityCategory } from "@/lib/types";

/*
 * Activity topic pages (/activities/[topic]): one per category, each aimed at
 * how people actually search ("find a walking buddy in Toronto", "someone to
 * hang out with"). Rules in docs/marketing-copy-guide.md: the H1 is the search
 * phrase, the title is at most 47 characters before " · Kinspeople", the
 * description at most 155, and no dashes in any sentence.
 */

export interface Topic {
  slug: "coffee-and-chat" | "walks" | "language-exchange" | "board-games" | "museums";
  category: ActivityCategory;
  /** Short name for nav, cards and breadcrumbs. */
  name: string;
  /** One line for the topic card on the cover page. */
  card: string;
  title: string;
  description: string;
  h1: string;
  intro: string;
  goodFor: string[];
  faqs: Array<{ question: string; answer: string }>;
}

export const TOPICS: Topic[] = [
  {
    slug: "language-exchange",
    category: "Language practice",
    name: "Language exchange",
    card: "Practise French, Spanish, Arabic, Hindi, Tamil and more with a patient local.",
    title: "Language Exchange Partner in Toronto",
    description:
      "Find a language exchange partner in Toronto. Practise English, French, Spanish, Arabic, Hindi and more with a local at a café or library near you.",
    h1: "Find a language exchange partner in Toronto",
    intro:
      "Apps teach you words, but conversation makes them stick. Meet a local who speaks the language for an hour of relaxed practice at a busy café or library in Toronto and the GTA. No classroom and no pressure, just talking.",
    goodFor: [
      "Newcomers practising English before a job interview",
      "Heritage speakers getting their Hindi, Tamil or Malayalam back",
      "Travellers brushing up on French or Spanish before a trip",
    ],
    faqs: [
      {
        question: "Which languages can I practise?",
        answer:
          "It depends on who hosts near you. Hosts in the GTA speak {languages}. Each host's languages are listed on their profile.",
      },
      {
        question: "Is this tutoring?",
        answer:
          "No. Hosts aren't teachers. It's conversation practice with a fluent speaker. For structured lessons, a qualified tutor is a better fit.",
      },
    ],
  },
  {
    slug: "coffee-and-chat",
    category: "Coffee and chat",
    name: "Coffee and chat",
    card: "An unhurried hour at a busy café with someone who's actually listening.",
    title: "Someone to Grab Coffee With in Toronto",
    description:
      "Looking for someone to grab coffee with in Toronto? Meet a friendly local for an hour of conversation at a busy café near you. Prices shown upfront in CAD.",
    h1: "Find someone to grab coffee with in Toronto",
    intro:
      "Sometimes you just want to talk to someone new. Meet a friendly local at a busy café in Toronto and the GTA to swap stories, get a local's take on the city, or simply enjoy an hour of good conversation.",
    goodFor: [
      "People new to Toronto who don't know anyone yet",
      "Remote workers who want a break from talking to a screen",
      "Anyone who'd like a fresh perspective over a coffee",
    ],
    faqs: [
      {
        question: "Who pays for the coffee?",
        answer: "The booking covers the host's time. Most people buy their own drinks, which keeps things simple.",
      },
      {
        question: "What do we talk about?",
        answer:
          "Whatever you like: the city, work, books, travel. Hosts list their interests on their activities, so you can pick someone you'll click with.",
      },
    ],
  },
  {
    slug: "walks",
    category: "Walks",
    name: "Walks",
    card: "The waterfront, a park loop or a neighbourhood you've never explored.",
    title: "Find a Walking Buddy in Toronto",
    description:
      "Find a walking buddy in Toronto. Daytime walks along the waterfront, ravines and parks with a friendly local, on busy public routes across the GTA.",
    h1: "Find a walking buddy in Toronto",
    intro:
      "Toronto has some of the best city walks in Canada: the waterfront, High Park, the Bluffs and the ravines. They're better with company. Meet a local for a daytime walk on a busy public route, at your pace.",
    goodFor: [
      "Getting outside more without walking alone",
      "Exploring a neighbourhood with someone who knows it",
      "Light exercise with good conversation",
    ],
    faqs: [
      {
        question: "Where do walks start and end?",
        answer:
          "At the public place listed in the activity, usually a park entrance or a landmark, and along busy public routes.",
      },
      {
        question: "What if the weather is bad?",
        answer:
          "Message your host in the app to pick another time, or switch to coffee at a nearby café if you both prefer.",
      },
    ],
  },
  {
    slug: "board-games",
    category: "Board games",
    name: "Board games",
    card: "Learn a new game at a café table with someone patient.",
    title: "Board Game Partner in Toronto",
    description:
      "Find someone to play board games with in Toronto. Meet a friendly host at a board game café who already knows the rules, or bring your favourite game.",
    h1: "Find someone to play board games with in Toronto",
    intro:
      "Board game cafés are more fun with someone to play with. Meet a local host at a café in Toronto and the GTA. They'll teach you a new game or happily lose to you at your favourite.",
    goodFor: [
      "Trying new games without reading a rulebook alone",
      "An easy way to meet someone new",
      "Rainy afternoons and winter weekends",
    ],
    faqs: [
      {
        question: "Do I need to know how to play?",
        answer: "Not at all. Hosts pick games that are easy to learn and teach as you go.",
      },
      {
        question: "Who pays the café's game fee?",
        answer:
          "The booking covers the host's time. Café cover charges and drinks are separate, and the activity says if a café charges one.",
      },
    ],
  },
  {
    slug: "museums",
    category: "Museums",
    name: "Museums",
    card: "The ROM, the AGO or a small gallery, and someone to talk it over with.",
    title: "Museum Buddy in Toronto: ROM, AGO and More",
    description:
      "Find someone to go to the ROM, the AGO or a small Toronto gallery with. Meet a friendly local who loves museums as much as you do. Prices upfront in CAD.",
    h1: "Find someone to go to a museum with in Toronto",
    intro:
      "Museums are better when you can turn to someone and say \"look at this\". Visit the ROM, the AGO or a smaller gallery in the GTA with a local who loves them as much as you do.",
    goodFor: [
      "Seeing the exhibition everyone's talking about",
      "Visitors who want a local's take on the collections",
      "Art and history fans who like to talk about what they see",
    ],
    faqs: [
      {
        question: "Who pays for admission?",
        answer:
          "The booking covers the host's time. Museum tickets are separate, so check the museum's free or discounted days to save.",
      },
      {
        question: "Are hosts professional guides?",
        answer: "No. Hosts are locals who enjoy museums, not licensed guides. Think of a knowledgeable friend, not a tour.",
      },
    ],
  },
];

export function getTopic(slug: string): Topic | undefined {
  return TOPICS.find((t) => t.slug === slug);
}

export function topicFor(category: ActivityCategory): Topic {
  return TOPICS.find((t) => t.category === category)!;
}
