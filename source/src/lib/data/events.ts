/*
 * Custom events: a multi-stop plan someone designs with a host ("Uptown Night
 * Out"). Sample data for the demo. Every venue stop is a public place, and the
 * plan always ends at one: nobody is taken to a private address.
 */

export type EventStop =
  | {
      kind: "venue";
      /** Time label, e.g. "8:00pm". */
      at: string;
      name: string;
      address: string;
      /** Per-person cost range in whole CAD dollars. */
      cost: readonly [min: number, max: number];
      /** Venue photo in /public/artwork. */
      image: string;
      /** Which part of a shared picture to show: see stopImageStyle. */
      focus?: { x: number; bubble: readonly [number, number]; zoom: number };
    }
  | {
      kind: "ride";
      at: string;
      name: string;
      note: string;
      cost: readonly [min: number, max: number];
    };

/** Someone on the plan. No photo → a gray circle with their initial. */
export interface EventPerson {
  name: string;
  photo?: string;
  shape: "circle" | "square";
  verified?: boolean;
}

export interface CustomEvent {
  id: string;
  title: string;
  hostSlug: string;
  /** Who is going (the host first). Shown at the bottom of each experience card. */
  people: EventPerson[];
  /** Short date label for cards. */
  when: string;
  /** "8:00pm – 2:30am" style span. */
  span: string;
  /** Estimated total cost per person in whole CAD dollars, shown on cards and the plan page. */
  estimate: number;
  stops: EventStop[];
}

/** One illustration of the whole night; each stop zooms in on its own bubble. */
const PLAN_ART = "/music/artwork/night-out-plan.jpg";

export const customEvents: CustomEvent[] = [
  {
    id: "uptown-night-out",
    title: "Toronto Culture Night",
    hostSlug: "maya-patel",
    people: [
      { name: "Maya", photo: "/music/kinspeople/maya-patel.jpg", shape: "square", verified: true },
    ],
    when: "Tonight",
    span: "8:00pm – 2:30am",
    estimate: 180,
    stops: [
      { kind: "venue", at: "8:00pm", name: "Toronto Culture Night", address: "4866 Yonge St, North York, ON M2N 5N2", cost: [20, 30], image: PLAN_ART, focus: { x: 0, bubble: [25, 25], zoom: 1.7 } },
      { kind: "ride", at: "9:30pm", name: "Uber", note: "Ride sharing", cost: [5, 5] },
      { kind: "venue", at: "10:00pm", name: "The Fifth Social", address: "225 Richmond St W Ste 100, Toronto, ON M5V 1W2", cost: [20, 70], image: PLAN_ART, focus: { x: 100, bubble: [72, 55], zoom: 1.7 } },
      { kind: "ride", at: "1:30am", name: "Uber", note: "Ride sharing", cost: [5, 5] },
      { kind: "venue", at: "2:00am", name: "Late-night diner", address: "20 Carlton St, Toronto, ON M5B 2H5", cost: [10, 20], image: PLAN_ART, focus: { x: 100, bubble: [82, 82], zoom: 1.8 } },
    ],
  },
];

export function findCustomEvent(id: string): CustomEvent | undefined {
  return customEvents.find((e) => e.id === id);
}

export function venueStops(event: CustomEvent) {
  return event.stops.filter((s): s is Extract<EventStop, { kind: "venue" }> => s.kind === "venue");
}

/** Lowest and highest total per person across every stop. */
export function estimatedCost(event: CustomEvent): [min: number, max: number] {
  return event.stops.reduce<[number, number]>((t, s) => [t[0] + s.cost[0], t[1] + s.cost[1]], [0, 0]);
}

export const costLabel = ([min, max]: readonly [number, number]) => (min === max ? `$${min}` : `$${min} - $${max}`);


/**
 * Style for a stop's <Image fill className="object-cover">. With `focus` the
 * shared picture is zoomed in on that stop's part of it. `x` is the horizontal
 * crop (0 = left edge, 100 = right edge) and `bubble` is where the part sits
 * in the full picture, as percentages.
 */
export function stopImageStyle(stop: Extract<EventStop, { kind: "venue" }>) {
  const f = stop.focus;
  if (!f) return undefined;
  // A portrait card shows about two thirds of a square picture's width.
  const visible = 2 / 3;
  const start = (f.x / 100) * (1 - visible) * 100;
  const cardX = ((f.bubble[0] - start) / (visible * 100)) * 100;
  return {
    objectPosition: `${f.x}% 50%`,
    transform: `scale(${f.zoom})`,
    transformOrigin: `${cardX}% ${f.bubble[1]}%`,
  } as const;
}
