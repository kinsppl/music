/**
 * One motion for every bottom sheet: it slides up from the bottom edge when it opens and slides back down when it
 * closes, while the dimmed page behind it fades in and out. Apple's sheets move this way, so the sheet feels like one
 * piece that comes up and goes back where it came from.
 *
 * Opening eases out (fast start, soft landing); closing eases in and is a little quicker, so leaving never feels slow.
 * With "Reduce Motion" turned on in the phone's settings, sheets appear and disappear without moving.
 */
const OPEN = { duration: 320, easing: "cubic-bezier(0.22, 1, 0.36, 1)" };
const CLOSE = { duration: 240, easing: "cubic-bezier(0.4, 0, 1, 1)" };

const still = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Slides an open sheet up into place and fades in the dimmed page behind it. */
export function slideUp(el: HTMLDialogElement) {
  if (still()) return;
  el.animate([{ transform: "translateY(100%)" }, { transform: "translateY(0)" }], OPEN);
  try {
    el.animate([{ opacity: 0 }, { opacity: 1 }], { ...OPEN, pseudoElement: "::backdrop" });
  } catch {}
}

/**
 * Makes `el.close()` slide the sheet down first, wherever it is called from (the X, a Close button, a tap outside,
 * Escape, or code that closes the sheet after an action). Returns a function that puts the plain close back.
 */
export function slideDownOnClose(el: HTMLDialogElement) {
  const plain = HTMLDialogElement.prototype.close;
  let leaving = false;
  el.close = function (value?: string) {
    if (!el.open || leaving) return;
    // Already dragged off the screen by the finger: nothing left to move.
    if (still() || el.style.transform.includes("100%")) return plain.call(el, value);
    leaving = true;
    const now = getComputedStyle(el).transform;
    const moves = [el.animate([{ transform: now === "none" ? "translateY(0)" : now }, { transform: "translateY(100%)" }], { ...CLOSE, fill: "forwards" })];
    try {
      moves.push(el.animate([{ opacity: 1 }, { opacity: 0 }], { ...CLOSE, fill: "forwards", pseudoElement: "::backdrop" }));
    } catch {}
    moves[0].finished
      .catch(() => {})
      .then(() => {
        plain.call(el, value);
        moves.forEach((m) => m.cancel());
        leaving = false;
      });
  };
  // Escape: slide down too, instead of the browser closing the sheet at once.
  const onCancel = (e: Event) => {
    if (e.defaultPrevented) return;
    e.preventDefault();
    el.close();
  };
  el.addEventListener("cancel", onCancel);
  return () => {
    el.removeEventListener("cancel", onCancel);
    el.close = plain;
  };
}
