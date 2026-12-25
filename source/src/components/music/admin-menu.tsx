"use client";

import { useMyPlay } from "@/components/music/my-queue";
import { slideDownOnClose, slideUp } from "@/components/music/sheet-motion";
import { ListenButton, useRadio } from "@/components/music/radio";
import { PauseFilled, PlayFilled } from "@/components/icons";
import { T, TR, tr, useLang } from "@/lib/i18n";
// Owner controls on the website: a 3-dot menu on each waiting song, the History sheet (guest
// requests by day, and archived auto songs). Every change asks for the admin password, which only
// the server knows (Worker secret ADMIN_PASSWORD); the page never stores it.

import { BottomSheetTile, SheetHeader, SheetClose, SheetFooter, SheetTitle } from "@/components/music/bottom-sheet";
import { RingButton } from "@/components/music/ring-button";
import { setMode } from "@/lib/mode";
import Link from "next/link";
import { Archive, EllipsisVertical, ListPlus, Pause, Play, RotateCcw, SkipForward, Trash2 } from "lucide-react"; // no design-system icons for these yet
import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode, type Ref } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/format";
import { musicApi, refreshQueue, sessionSlug, useGuestAccount, useLiveQueue } from "./live-api";

type Action = "remove" | "archive" | "restore" | "skip" | "pause" | "resume" | "erase" | "requeue" | "add_default" | "purge";
const words = (): Record<Action, { title: string; button: string; done: string }> => ({
  remove: { title: tr("admin.remove"), button: "Remove", done: "Song removed" },
  archive: { title: tr("admin.hide"), button: "Hide", done: "Song hidden" },
  restore: { title: tr("admin.bringBack"), button: "Bring back", done: "Song is back in the auto playlist" },
  skip: { title: tr("admin.skip"), button: "Skip", done: "Song skipped" },
  pause: { title: tr("admin.pause"), button: "Pause queue", done: "Queue paused for everyone" },
  resume: { title: tr("admin.start"), button: "Start queue", done: "Queue started for everyone" },
  erase: { title: tr("admin.delete"), button: "Delete data", done: "Request and its message deleted" },
  requeue: { title: tr("hist.requeue"), button: "Add to queue", done: tr("hist.requeued") },
  add_default: { title: tr("hist.toAuto"), button: "Add to auto songs", done: tr("hist.addedAuto") },
  purge: { title: tr("hist.deleteForever"), button: "Delete forever", done: tr("hist.deleted") },
});

/** A round icon button for History (one icon, its name for screen readers and as a tooltip). */
function RoundIcon({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick} className="filter-pill lit-pill size-10 shrink-0 cursor-pointer p-0! text-ink disabled:opacity-40">
      {children}
    </button>
  );
}

/**
 * Host mode: once the admin PIN works on this phone, it is kept for this tab only (sessionStorage, cleared when the tab closes),
 * so the host's big round button controls the show for everyone. The server still checks the PIN on every action.
 */
const HOST = "kinsmusic_host_pin";
function rememberHost(pw: string) {
  try {
    sessionStorage.setItem(HOST, pw);
  } catch {}
  window.dispatchEvent(new Event(HOST));
}
function forgetHost() {
  try {
    sessionStorage.removeItem(HOST);
  } catch {}
  window.dispatchEvent(new Event(HOST));
}
export function useHostPin() {
  const [pin, setPin] = useState<string | null>(null);
  useEffect(() => {
    const read = () => {
      try {
        setPin(sessionStorage.getItem(HOST));
      } catch {
        setPin(null);
      }
    };
    read();
    window.addEventListener(HOST, read);
    return () => window.removeEventListener(HOST, read);
  }, []);
  return pin;
}

/**
 * While the host is in host mode, this phone tells the server where the show is, so guests see the real place.
 * Safari asks once for permission. It sends when it starts, when the phone moves about 100 m, and every 5 minutes
 * so the "updated" time stays fresh. It stops when host mode ends or the tab closes.
 */
function useShareSpot(pin: string | null) {
  useEffect(() => {
    if (!pin || !("geolocation" in navigator)) return;
    let last: { lat: number; lng: number; at: number } | null = null;
    const id = navigator.geolocation.watchPosition(
      (p) => {
        const lat = p.coords.latitude, lng = p.coords.longitude, now = Date.now();
        const moved = !last || metres(lat, lng, last.lat, last.lng) > 100;
        if (!moved && last && now - last.at < 5 * 60_000) return;
        last = { lat, lng, at: now };
        adminAction(pin, "location", "", { lat, lng }).then(() => refreshQueue()).catch(() => {});
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 60_000, timeout: 30_000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [pin]);
}
/**
 * Admin's text link under the place name: one tap sends where this phone is now, without waiting for the automatic update above.
 * It says what happened for a few seconds, then goes back to being the link.
 */
export function UpdateLocation() {
  useLang();
  const pin = useHostPin();
  const [state, setState] = useState<"idle" | "busy" | "done" | "blocked" | "failed">("idle");
  useEffect(() => {
    if (state !== "done") return;
    const t = window.setTimeout(() => setState("idle"), 4000);
    return () => window.clearTimeout(t);
  }, [state]);
  function update() {
    if (!pin || state === "busy") return;
    if (!("geolocation" in navigator)) return setState("blocked");
    setState("busy");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        adminAction(pin, "location", "", { lat: p.coords.latitude, lng: p.coords.longitude })
          .then(() => {
            refreshQueue();
            setState("done");
          })
          .catch(() => setState("failed"));
      },
      (e) => setState(e.code === e.PERMISSION_DENIED ? "blocked" : "failed"),
      // A reading up to 10 seconds old is still where the host is, and it answers at once.
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 20_000 },
    );
  }
  const text = ({ idle: "place.update", busy: "place.updating", done: "place.updated", blocked: "place.blocked", failed: "place.failed" } as const)[state];
  // The tap area is bigger than the small text: it reaches down to the edge of the card.
  return (
    <button type="button" data-update-location onClick={update} aria-live="polite" className={cn("relative -mt-1 w-max cursor-pointer text-start text-[12px] leading-4 font-medium text-white/80 after:absolute after:-inset-x-2 after:-top-1 after:-bottom-3", (state === "idle" || state === "failed") && "underline underline-offset-2")}>
      {tr(text)}
    </button>
  );
}

/** The word Mine as a text link, wherever the page says "Tap Mine": it opens the Mine tab. The tap area is bigger than the small word. */
export function MineLink({ onOpen }: { onOpen?: () => void }) {
  useLang();
  return (
    <button
      type="button"
      data-mine-link
      onClick={() => {
        onOpen?.();
        setMode("mine");
      }}
      className="relative cursor-pointer font-semibold text-white underline underline-offset-2 after:absolute after:-inset-x-3 after:-top-2 after:-bottom-3"
    >
      {tr("mode.mine")}
    </button>
  );
}

/** Opens when a guest taps play while the host has Live paused: why it is quiet, and their own queue as the next step. */
function PausedSheet({ opener, paused }: { opener: Ref<HTMLButtonElement>; paused: boolean }) {
  useLang();
  const { token, signIn } = useGuestAccount();
  const box = useRef<HTMLDivElement>(null);
  // The show is on again while the sheet is open: what it says is no longer true, so it closes.
  useEffect(() => {
    if (!paused) box.current?.closest("dialog")?.close();
  }, [paused]);
  return (
    <BottomSheetTile
      navy
      triggerRef={opener}
      label={tr("paused.title")}
      className="hidden"
      sheet={
        // Built like the welcome sheet: navy, the moving bunny, the title, then the animated button.
        <div ref={box} className="flex flex-col items-center gap-3 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element -- animated bunny */}
          <img src="/music/dj-bunny-cut.webp" alt="" className="-mt-1 h-auto w-[150px] [@media(max-height:500px)]:w-[84px]" />
          <SheetTitle className="text-white">{tr("paused.title")}</SheetTitle>
          <p className="-mt-2 text-[15px] leading-[22px] text-white/70">
            <span className="block"><TR k="paused.body" parts={{ mine: <MineLink onOpen={() => box.current?.closest("dialog")?.close()} /> }} /></span>
            {!token && <span className="block">{tr("paused.free")}</span>}
          </p>
          {/* One under the other; side by side on a phone held sideways, so the words above stay in view. */}
          <div className="grid w-full gap-3 [@media(max-height:500px)]:grid-cols-2">
            {/* Mine first, so a guest is already in their own queue when they come back from signing up. */}
            <RingButton
              onClick={() => {
                box.current?.closest("dialog")?.close();
                setMode("mine");
                if (!token) signIn();
              }}
              className="h-[53px]! w-full min-w-0 cursor-pointer text-[16px] font-semibold text-ink"
            >
              {tr("paused.start")}
            </RingButton>
            <SheetClose navy />
          </div>
        </div>
      }
    >
      {null}
    </BottomSheetTile>
  );
}
function metres(a1: number, o1: number, a2: number, o2: number) {
  const r = Math.PI / 180, x = Math.sin((a2 - a1) * r / 2) ** 2 + Math.cos(a1 * r) * Math.cos(a2 * r) * Math.sin((o2 - o1) * r / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(x));
}

/**
 * The round button on the bunny card.
 * Host (PIN entered on this phone): play and pause the show for everyone; hold it to go back to the guest view.
 * Everyone else in Live: play and pause, to hear the show on this phone. Holding it for a moment opens the host PIN,
 * so the host has a way in without a button that guests would see. In Mine: the play button; a guest's tap opens sign-up.
 */
export function HeroControl({ mine }: { mine: boolean }) {useLang();
  const pin = useHostPin();
  const { queue } = useLiveQueue();
  const paused = Boolean(queue?.playback?.paused_at);
  const [asking, setAsking] = useState<Action | null>(null);
  // True while the PIN sheet is only the way into Admin (from holding the button), not a pause or start.
  const [entering, setEntering] = useState(false);
  const [busy, setBusy] = useState(false);
  const pausedSheet = useRef<HTMLButtonElement>(null);
  const { listening, toggle } = useRadio();
  const hold = useRef<number | null>(null);
  const held = useRef(false);
  useShareSpot(pin);
  const { token, signIn } = useGuestAccount();
  const own = useMyPlay();
  // Mine: the same round play button. A guest's tap opens sign-up, the same as Get started; signed in, it plays their own queue.
  if (mine)
    return (
      <button
        type="button"
        aria-label={!token ? tr("top.getStarted") : own.playing ? tr("mine.pause") : tr("mine.play")}
        onClick={() => {
          if (!token) signIn();
          else own.play();
        }}
        data-on={(Boolean(token) && own.playing) || undefined}
        className="neu-key grid size-12 shrink-0 cursor-pointer place-items-center rounded-full"
      >
        {token && own.playing ? <PauseFilled aria-hidden className="size-[45%]" /> : <PlayFilled aria-hidden className="size-[45%] translate-x-[6%]" />}
      </button>
    );
  if (pin)
    return (
      <button
        type="button"
        aria-label={paused || !listening ? tr("host.start") : tr("host.pause")}
        disabled={busy}
        // Holding the host's button for 0.7 s leaves host mode: back to the guest's headphones.
        onPointerDown={() => {
          held.current = false;
          if (hold.current) window.clearTimeout(hold.current);
          hold.current = window.setTimeout(() => {
            held.current = true;
            // Clear any PIN sheet left from entering host mode, so going back to the guest view opens nothing.
            setAsking(null);
            forgetHost();
          }, 700);
        }}
        onPointerUp={() => hold.current && window.clearTimeout(hold.current)}
        onPointerLeave={() => hold.current && window.clearTimeout(hold.current)}
        onContextMenu={(e) => e.preventDefault()}
        onClick={async () => {
          if (held.current) return;
          // This phone is the one on the speaker. If it isn't playing sound yet, the tap starts the sound here
          // (inside the tap, as phones require), and starts the show too if it was paused. It never pauses
          // the show just because the sound was off here.
          if (!listening) {
            toggle();
            if (!paused) return;
          }
          setBusy(true);
          try {
            await adminAction(pin, paused ? "resume" : "pause", "");
            refreshQueue();
          } catch {
            // A wrong or changed PIN: leave host mode and ask again.
            forgetHost();
            setEntering(false);
            setAsking(paused ? "resume" : "pause");
          } finally {
            setBusy(false);
          }
        }}
        data-on={(!paused && listening) || undefined}
        className="neu-key grid size-12 shrink-0 cursor-pointer place-items-center rounded-full select-none [-webkit-touch-callout:none] disabled:opacity-70"
      >
        {paused || !listening ? <PlayFilled aria-hidden className="size-[45%] translate-x-[6%]" /> : <PauseFilled aria-hidden className="size-[45%]" />}
      </button>
    );
  return (
    <>
      <PausedSheet opener={pausedSheet} paused={paused} />
      <ListenButton className="size-12" onPlay={() => { if (!paused) return false; pausedSheet.current?.click(); return true; }} onHold={() => { setEntering(true); setAsking(paused ? "pause" : "resume"); }} />
      {/* Entering Admin leaves the music alone: the PIN goes with the state the show is already in, which changes nothing. */}
      {asking && <PasswordSheet action={asking} heading={entering ? tr("hero.admin") : undefined} id="" title={entering ? "" : "Everyone's queue and speakers follow this."} onClose={() => setAsking(null)} onDone={() => {}} />}
    </>
  );
}

async function adminAction(password: string, action: Action | "location", id: string, extra: Record<string, number> = {}) {
  return musicApi("/api/admin/action", { password, action, id, slug: sessionSlug(), ...extra });
}

/** A bottom sheet that asks for the admin password, then does the action. */
function PasswordSheet({ action, heading, title, id, onClose, onDone }: { action: Action; /** Used in place of the action's own title. */ heading?: string; title: string; id: string; onClose: () => void; onDone: () => void }) {useLang();
  const dialog = useRef<HTMLDialogElement>(null);
  const [password, setPassword] = useState("");
  const pin = useRef("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    d.showModal();
    d.focus({ preventScroll: true });
    // The same motion as every bottom sheet: up when it opens, back down when it closes.
    slideUp(d);
    const plain = slideDownOnClose(d);
    return () => {
      plain();
      d.close();
    };
  }, []);
  async function submit(e: FormEvent) {
    e.preventDefault();
    await send(password);
  }
  // The 4-digit PIN is the admin password (the Worker secret ADMIN_PASSWORD).
  async function send(pw: string) {
    if (!pw || busy) return;
    setBusy(true);
    setError("");
    try {
      await adminAction(pw, action, id);
      rememberHost(pw);
      refreshQueue();
      onDone();
      dialog.current?.close();
    } catch (err) {
      setError(err instanceof Error ? err.message : tr("admin.failed"));
      pin.current = "";
      setPassword("");
    } finally {
      setBusy(false);
    }
  }
  const w = { ...words()[action], ...(heading ? { title: heading } : {}) };
  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialog.current) dialog.current?.close();
      }}
      aria-label={w.title}
      tabIndex={-1}
      className="fixed inset-x-0 top-auto bottom-0 m-0 w-full max-w-none rounded-t-[28px] outline-none bg-app p-0 text-ink shadow-[0_-8px_40px_rgb(0_0_0/0.25)] backdrop:bg-black/55 backdrop:backdrop-blur-[10px] md:inset-0 md:m-auto md:h-fit md:max-w-[480px] md:rounded-[28px]"
    >
      {/* The same top as every bottom sheet: grabber (drag down to close) and X. */}
      <SheetHeader onClose={() => dialog.current?.close()} />
      <form onSubmit={submit} className="flex flex-col gap-4 px-4 pt-2 pb-[max(24px,env(safe-area-inset-bottom))]">
        <div>
          <SheetTitle>{w.title}</SheetTitle>
          {title && <p className="mt-1 line-clamp-2 text-[14px] leading-5 text-muted">{title}</p>}
        </div>
        <p className="kp-label text-center"><T k="admin.pin" /></p>
        {/* The number pad is already on screen, so the phone keyboard never opens. */}
        <div role="status" aria-label={`PIN, ${password.length} of 4 digits`} className="flex justify-center gap-4 py-1">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={cn("size-3.5 rounded-full border-2 transition-colors", error ? "border-bad" : "border-ink", i < password.length ? (error ? "bg-bad" : "bg-ink") : "bg-transparent")} />
          ))}
        </div>
        {error && (
          <p role="alert" className="m-0 text-center text-[13px] leading-[18px] text-bad">
            {error}
          </p>
        )}
        <div className="mx-auto grid w-full max-w-[300px] grid-cols-3 gap-3">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"].map((k, i) =>
            k === "" ? (
              <span key={i} />
            ) : (
              <button
                key={i}
                type="button"
                disabled={busy}
                aria-label={k === "del" ? "Delete" : k}
                onClick={() => {
                  // The PIN so far lives in a ref too, so quick taps never read an old value.
                  if (k === "del") {
                    pin.current = pin.current.slice(0, -1);
                    setPassword(pin.current);
                    return;
                  }
                  if (pin.current.length >= 4) return;
                  pin.current += k;
                  setPassword(pin.current);
                  setError("");
                  if (pin.current.length === 4) void send(pin.current);
                }}
                className={cn("grid h-16 cursor-pointer place-items-center rounded-full leading-none font-medium text-ink select-none active:bg-black/10 disabled:opacity-50", k === "del" ? "text-[15px] font-semibold text-muted" : "bg-black/5 text-[26px]")}
              >
                {k === "del" ? "Delete" : k}
              </button>
            ),
          )}
        </div>
        <p className="m-0 text-center text-[13px] leading-[18px] text-muted">{busy ? "One moment…" : "It goes through as soon as the 4th number is in."}</p>
      </form>
    </dialog>
  );
}

/** The 3-dot button on a waiting song, with its one-item menu. */
export function SongMenu({ kind, id, title, onDark = false }: { kind: "request" | "auto" | "playing"; id: string; title: string; onDark?: boolean }) {useLang();
  // Only the host sees the ⋮ on each song: guests can't skip, remove or archive, so they never see it.
  const pin = useHostPin();
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const [done, setDone] = useState("");
  const root = useRef<HTMLDivElement>(null);
  // Playing song: skip it for everyone. Waiting guest request: remove it. Auto song: archive it (kept, can come back).
  const action: Action = kind === "playing" ? "skip" : kind === "auto" ? "archive" : "remove";
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  useEffect(() => {
    if (!done) return;
    const t = window.setTimeout(() => setDone(""), 2600);
    return () => window.clearTimeout(t);
  }, [done]);
  if (!pin) return null;
  return (
    <div ref={root} className="absolute top-1.5 end-1.5 z-20">
      <button type="button" aria-label={`More options for ${title}`} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)} className={cn("grid size-8 cursor-pointer place-items-center rounded-full active:opacity-60", onDark ? "text-white/80" : "text-muted")}>
        <EllipsisVertical className="size-5" aria-hidden />
      </button>
      {open && (
        <div role="menu" className="absolute top-9 end-0 min-w-[190px] overflow-hidden rounded-2xl bg-white py-1 shadow-[0_10px_30px_rgb(0_13_51/0.18)] ring-1 ring-black/5">
          <button
            type="button"
            role="menuitem"
            onClick={async () => {
              setOpen(false);
              // The host's PIN is already on this phone, so the action runs right away (the menu tap is the confirmation).
              try {
                await adminAction(pin, action, id);
                refreshQueue();
                setDone(words()[action].done);
              } catch {
                forgetHost();
                setAsking(true);
              }
            }}
            className={cn("flex w-full cursor-pointer items-center gap-2.5 px-4 py-3 text-start text-[15px] leading-5 font-medium whitespace-nowrap", action === "remove" ? "text-bad" : "text-ink")}
          >
            {action === "remove" ? <Trash2 className="size-4" aria-hidden /> : action === "skip" ? <SkipForward className="size-4" aria-hidden /> : <Archive className="size-4" aria-hidden />}
            {words()[action].title}
          </button>
        </div>
      )}
      {asking && <PasswordSheet action={action} id={id} title={title} onClose={() => setAsking(false)} onDone={() => setDone(words()[action].done)} />}
      {done && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(134px+env(safe-area-inset-bottom))] z-50 flex justify-center px-4">
          <p role="status" className="rounded-full bg-ink px-5 py-3 text-[15px] leading-5 font-medium text-white shadow-[0_8px_24px_rgb(0_0_0/0.28)]">
            {done}
          </p>
        </div>
      )}
    </div>
  );
}

type Row = { id: string; video_id: string | null; title: string; channel_title: string; thumbnail_url: string | null; duration_seconds: number | null; status?: string; created_at?: string; archived_at?: string };
const status = (): Record<string, string> => ({ queued: tr("st.waiting"), playing: tr("st.playing"), played: tr("st.played"), removed: tr("st.removed"), skipped: tr("st.skipped"), failed: tr("st.didntPlay") });
const dayLabel = (iso: string) => {
  const zone = "America/Toronto";
  const key = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: zone });
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(Date.now() - 864e5);
  if (key(d) === key(today)) return tr("hist.today");
  if (key(d) === key(yesterday)) return tr("hist.yesterday");
  return d.toLocaleDateString("en-CA", { timeZone: zone, weekday: "long", month: "long", day: "numeric" });
};
const timeLabel = (iso: string) => new Date(iso).toLocaleTimeString("en-CA", { timeZone: "America/Toronto", hour: "numeric", minute: "2-digit" });

function Thumb({ row }: { row: Row }) {useLang();
  return (
    <span className="relative block aspect-video w-[88px] shrink-0 overflow-hidden rounded-xl bg-accent-tint">
      {row.video_id || row.thumbnail_url ? (
        // eslint-disable-next-line @next/next/no-img-element -- YouTube's own pictures
        <img src={row.thumbnail_url || `https://i.ytimg.com/vi/${row.video_id}/mqdefault.jpg`} alt="" loading="lazy" className="size-full object-cover" />
      ) : null}
    </span>
  );
}

/** The day a request is deleted by the daily clean-up: 30 days after it, at 4 a.m. Toronto. */
function deleteDay(iso: string) {
  const d = new Date(Date.parse(iso) + 31 * 86400000);
  return d.toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "America/Toronto" });
}

/** Old requests are removed automatically, so there is nothing to do; the link explains it. */
function CleanupCard() {useLang();
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-accent-tint px-3 py-2.5">
      <p className="text-[14px] leading-5 font-semibold text-ink"><T k="hist.clears" /></p>
      <Link href="/privacy#retention-and-deletion" className="shrink-0 text-[14px] leading-5 font-medium text-accent underline underline-offset-2">
        <T k="hist.how" />
      </Link>
    </div>
  );
}

/** History: guest requests by day (no auto songs), and the archived auto songs with Bring back. */
export function HistoryContent() {
  useLang();
  // Only the host (admin PIN on this phone) sees the Hidden auto songs tab and the admin buttons.
  const pin = useHostPin();
  const [note, setNote] = useState("");
  const [working, setWorking] = useState("");
  const [tab, setTab] = useState<"requests" | "archived">("requests");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const [asking, setAsking] = useState<{ row: Row; action: "restore" | "purge" } | null>(null);
  const [round, setRound] = useState(0);
  const reload = () => {
    setRows(null);
    setError("");
    setRound((v) => v + 1);
  };
  useEffect(() => {
    let alive = true;
    const path = tab === "requests" ? "/api/sessions/" + encodeURIComponent(sessionSlug()) + "/history" : "/api/defaults/archived";
    musicApi(path)
      .then((d) => alive && setRows(Array.isArray(d?.songs) ? d.songs : []))
      .catch((e) => {
        if (!alive) return;
        setError(e instanceof Error ? e.message : tr("hist.loadFail"));
        setRows([]);
      });
    return () => {
      alive = false;
    };
  }, [tab, round]);
  async function hostDo(action: "requeue" | "add_default", r: Row) {
    if (!pin) return;
    setWorking(r.id);
    setNote("");
    setError("");
    try {
      const d = await adminAction(pin, action, r.id);
      setNote(action === "add_default" && d?.result === "already" ? tr("hist.alreadyAuto") : words()[action].done);
      if (action === "requeue") refreshQueue();
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("admin.failed"));
    } finally {
      setWorking("");
    }
  }
  function requestAgain(r: Row) {
    if (!r.video_id) return;
    const song = { video_id: r.video_id, title: r.title, channel_title: r.channel_title, thumbnail_url: r.thumbnail_url, duration_seconds: r.duration_seconds ?? 0 };
    document.querySelector<HTMLDialogElement>("dialog[open]")?.close();
    window.setTimeout(() => window.dispatchEvent(new CustomEvent("kinsmusic:request-again", { detail: song })), 280);
  }
  const groups: { day: string; items: Row[] }[] = [];
  if (tab === "requests")
    for (const r of rows || []) {
      const day = r.created_at ? dayLabel(r.created_at) : tr("hist.earlier");
      const g = groups.find((x) => x.day === day);
      if (g) g.items.push(r);
      else groups.push({ day, items: [r] });
    }
  return (
    <div className="flex flex-col gap-4">
      <SheetTitle><T k="queue.history" /></SheetTitle>
      {pin && <div role="tablist" aria-label={tr("queue.history")} className="grid grid-cols-2 gap-1 rounded-full bg-black/5 p-1">
        {(["requests", "archived"] as const).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => {
              if (t !== tab) {
                setRows(null);
                setError("");
                setTab(t);
              }
            }} className={cn("cursor-pointer rounded-full py-2 text-[14px] leading-5 font-semibold", tab === t ? "bg-white text-ink shadow-sm" : "text-muted")}>
            {t === "requests" ? "Added songs" : "Hidden auto songs"}
          </button>
        ))}
      </div>}
      {note && <p role="status" className="m-0 rounded-xl bg-[#e3f5e8] px-3 py-2 text-[14px] leading-5 font-semibold text-[#1d6b34]">{note}</p>}
      {tab === "requests" && <CleanupCard />}
      {error && <p role="alert" className="m-0 text-[14px] text-bad">{error}</p>}
      {rows === null ? (
        <ListGhost thumb="w-[88px] rounded-xl!" tile="card p-2.5" />
      ) : tab === "requests" ? (
        rows.length === 0 ? (
          <p className="text-[14px] text-muted"><T k="hist.none" /></p>
        ) : (
          groups.map((g) => (
            <section key={g.day} className="flex flex-col gap-2">
              <h3 className="text-[13px] leading-[18px] font-semibold tracking-[0.06em] text-muted uppercase">
                {g.day} · {g.items.length} {g.items.length === 1 ? "song" : "songs"}
              </h3>
              <ul className="flex flex-col gap-2">
                {g.items.map((r) => (
                  <li key={r.id} className="card flex items-center gap-3 p-2.5">
                    <Thumb row={r} />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="line-clamp-2 text-[14px] leading-[18px] font-semibold">{r.title}</span>
                      <span className="truncate text-[12px] leading-4 text-muted">
                        {r.created_at ? timeLabel(r.created_at) : ""} · {status()[r.status || ""] || r.status}
                      </span>
                      {r.created_at && <span className="truncate text-[12px] leading-4 text-muted">Clears {deleteDay(r.created_at)}</span>}
                    </span>
                    {r.video_id && (pin ? (
                      <>
                        {/* Host: straight back into the queue, or into the auto songs. */}
                        <RoundIcon label={tr("hist.requeue")} disabled={working === r.id} onClick={() => void hostDo("requeue", r)}>
                          <RotateCcw className="size-[18px]" aria-hidden />
                        </RoundIcon>
                        <RoundIcon label={tr("hist.toAuto")} disabled={working === r.id} onClick={() => void hostDo("add_default", r)}>
                          <ListPlus className="size-[18px]" aria-hidden />
                        </RoundIcon>
                      </>
                    ) : (
                      // Guest: request it again, through the same steps (and the 4-second ad) as any request.
                      <RoundIcon label={tr("hist.again")} onClick={() => requestAgain(r)}>
                        <RotateCcw className="size-[18px]" aria-hidden />
                      </RoundIcon>
                    ))}
                  </li>
                ))}
              </ul>
            </section>
          ))
        )
      ) : rows.length === 0 ? (
        <p className="text-[14px] text-muted"><T k="hist.noneHidden" /></p>
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((r) => (
            <li key={r.id} className="card flex items-center gap-3 p-2.5">
              <Thumb row={r} />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="line-clamp-2 text-[14px] leading-[18px] font-semibold">{r.title}</span>
                <span className="truncate text-[12px] leading-4 text-muted">{r.channel_title}</span>
                {/* The same AUTO label as in the queue, so it is clear these are auto songs. */}
                <span className="mt-0.5 self-start rounded-full bg-accent-tint px-2 py-0.5 text-[11px] leading-4 font-semibold tracking-[0.04em] text-accent uppercase"><T k="tag.auto" /></span>
              </span>
              <RoundIcon label={tr("admin.bringBack")} onClick={() => setAsking({ row: r, action: "restore" })}>
                <RotateCcw className="size-[18px]" aria-hidden />
              </RoundIcon>
              {/* Delete forever: asks for the PIN again, because it can't be undone. */}
              <RoundIcon label={tr("hist.deleteForever")} onClick={() => setAsking({ row: r, action: "purge" })}>
                <Trash2 className="size-[18px] text-bad" aria-hidden />
              </RoundIcon>
            </li>
          ))}
        </ul>
      )}
      {asking && <PasswordSheet action={asking.action} id={asking.row.id} title={asking.row.title} onClose={() => setAsking(null)} onDone={reload} />}
      {/* Stays at the bottom of the sheet: closes it, the same as the X at the top. */}
      <SheetFooter>
        <SheetClose />
      </SheetFooter>
    </div>
  );
}

/**
 * The ⋮ on the bunny card: start or pause the official queue for everyone (password). This is not
 * the round play button, which only turns the sound on or off on that one phone.
 */
export function RoomMenu() {useLang();
  const { queue } = useLiveQueue();
  const paused = Boolean(queue?.playback?.paused_at);
  const [open, setOpen] = useState(false);
  // The card clips what spills over its corners, so the menu is pinned to the screen under the ⋮.
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  const [asking, setAsking] = useState<Action | null>(null);
  const [done, setDone] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node) && !menu.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  useEffect(() => {
    if (!done) return;
    const t = window.setTimeout(() => setDone(""), 2600);
    return () => window.clearTimeout(t);
  }, [done]);
  const item = (action: "resume" | "pause", now: boolean) => (
    <button
      type="button"
      role="menuitem"
      onClick={() => {
        setOpen(false);
        setAsking(action);
      }}
      className="flex w-full cursor-pointer items-center gap-2.5 px-4 py-3 text-start text-[15px] leading-5 font-medium whitespace-nowrap text-ink active:bg-black/5"
    >
      {action === "resume" ? <Play className="size-4" aria-hidden /> : <Pause className="size-4" aria-hidden />}
      {words()[action].title}
      {now && <span className="ms-auto text-[12px] font-semibold text-accent">Now</span>}
    </button>
  );
  return (
    <div ref={root} className="absolute top-2 end-2 z-20">
      <button type="button" aria-label="Queue controls for the host" aria-haspopup="menu" aria-expanded={open} onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setPos({ top: r.bottom + 4, right: Math.max(8, window.innerWidth - r.right) });
          setOpen((v) => !v);
        }} className="grid size-9 cursor-pointer place-items-center rounded-full text-white drop-shadow-[0_1px_3px_rgb(0_0_0/0.6)] active:opacity-60">
        <EllipsisVertical className="size-5" aria-hidden />
      </button>
      {open && pos &&
        createPortal(
        <div ref={menu} role="menu" style={{ top: pos.top, right: pos.right }} className="fixed z-50 min-w-[260px] overflow-hidden rounded-2xl bg-white py-1 shadow-[0_10px_30px_rgb(0_13_51/0.25)] ring-1 ring-black/5">
          {item("resume", !paused)}
          {item("pause", paused)}
          <p className="border-t border-black/5 px-4 pt-2 pb-2.5 text-[12px] leading-4 text-muted">For the host. Asks for the admin password.</p>
        </div>
          ,
          document.body,
        )}
      {asking && <PasswordSheet action={asking} id="" title="Everyone's queue and speakers follow this." onClose={() => setAsking(null)} onDone={() => setDone(words()[asking].done)} />}
      {done && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(134px+env(safe-area-inset-bottom))] z-50 flex justify-center px-4">
          <p role="status" className="rounded-full bg-ink px-5 py-3 text-[15px] leading-5 font-medium text-white shadow-[0_8px_24px_rgb(0_0_0/0.28)]">
            {done}
          </p>
        </div>
      )}
    </div>
  );
}

/**
 * A list of songs while it loads: grey ghosts for each picture, title and line under it, in the same sizes as the real rows.
 * The light starts on the top row and each row starts 0.15 s later.
 */
export function ListGhost({ thumb, tile, rows = 4 }: { thumb: string; tile: string; rows?: number }) {useLang();
  const widths = [["90%", "55%"], ["75%", "45%"], ["84%", "52%"], ["68%", "40%"]];
  return (
    <ul role="status" aria-label="Loading songs" className="flex flex-col gap-2">
      {widths.slice(0, rows).map(([title, line], i) => (
        <li key={i} aria-hidden className={cn("flex items-center gap-3", tile)} style={{ "--d": `${i * 0.15}s` } as CSSProperties}>
          <span className={cn("kp-ghost aspect-video shrink-0", thumb)} />
          <span className="flex min-w-0 flex-1 flex-col gap-2">
            <span className="kp-ghost h-3.5" style={{ width: title }} />
            <span className="kp-ghost h-[11px]" style={{ width: line }} />
          </span>
        </li>
      ))}
    </ul>
  );
}
