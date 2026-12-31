// Counts visits for the Telegram summaries (jaywhynot-server, repo kinsppl/data). Nothing is loaded, saved or sent before the
// guest agrees to the Privacy Policy. Never sends names, song titles or messages: only which kind of step was done.
const DATA = process.env.NEXT_PUBLIC_VISITS_URL || "https://jaywhynot-server.kinsppl.workers.dev";
const KEY = "visit_music"; // written by v.js
const OFF = "visit_off";

export type VisitStep = "play" | "search" | "request" | "voice" | "support";

/** Call only after the guest agreed. v.js counts one visit, and is empty where the law wants a separate yes. */
export function startVisits() {
  if (document.querySelector("script[data-site=music]")) return;
  const s = document.createElement("script");
  s.src = DATA + "/v.js";
  s.dataset.site = "music";
  document.body.appendChild(s);
}

/** One thing the guest did. Without a counted visit there is no number, so nothing is sent. */
export function countStep(step: VisitStep) {
  try {
    if (localStorage.getItem(OFF)) return;
    const id = (JSON.parse(localStorage.getItem(KEY) || "null") as { id?: string } | null)?.id;
    if (!id) return;
    fetch(DATA + "/step", { method: "POST", mode: "no-cors", keepalive: true, body: JSON.stringify({ site: "music", id, step }) }).catch(() => {});
  } catch {}
}

export function visitsOff(): boolean {
  try {
    return Boolean(localStorage.getItem(OFF));
  } catch {
    return false;
  }
}

export function setVisitsOff(off: boolean) {
  try {
    if (off) {
      localStorage.setItem(OFF, "1");
      localStorage.removeItem(KEY);
    } else localStorage.removeItem(OFF);
  } catch {}
}
