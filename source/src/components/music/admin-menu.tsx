"use client";

// Owner controls on the website: a 3-dot menu on each waiting song, the History sheet (guest
// requests by day, and archived auto songs). Every change asks for the admin password, which only
// the server knows (Worker secret ADMIN_PASSWORD); the page never stores it.

import { Archive, EllipsisVertical, Pause, Play, RotateCcw, SkipForward, Trash2, X } from "lucide-react"; // no design-system icons for these yet
import { useEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/format";
import { musicApi, refreshQueue, sessionSlug, useLiveQueue } from "./live-api";

type Action = "remove" | "archive" | "restore" | "skip" | "pause" | "resume" | "erase";
const WORDS: Record<Action, { title: string; button: string; done: string }> = {
  remove: { title: "Remove from queue", button: "Remove", done: "Song removed" },
  archive: { title: "Archive song", button: "Archive", done: "Song archived" },
  restore: { title: "Bring song back", button: "Bring back", done: "Song is back in the auto playlist" },
  skip: { title: "Skip song", button: "Skip", done: "Song skipped" },
  pause: { title: "Pause the queue for everyone", button: "Pause queue", done: "Queue paused for everyone" },
  resume: { title: "Start the queue for everyone", button: "Start queue", done: "Queue started for everyone" },
  erase: { title: "Delete this request's data", button: "Delete data", done: "Request and its message deleted" },
};

async function adminAction(password: string, action: Action, id: string) {
  return musicApi("/api/admin/action", { password, action, id, slug: sessionSlug() });
}

/** A bottom sheet that asks for the admin password, then does the action. */
function PasswordSheet({ action, title, id, onClose, onDone }: { action: Action; title: string; id: string; onClose: () => void; onDone: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [password, setPassword] = useState("");
  const pin = useRef("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const d = dialog.current;
    d?.showModal();
    return () => d?.close();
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
      refreshQueue();
      onDone();
      dialog.current?.close();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That didn't work, try again");
      pin.current = "";
      setPassword("");
    } finally {
      setBusy(false);
    }
  }
  const w = WORDS[action];
  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialog.current) dialog.current?.close();
      }}
      aria-label={w.title}
      className="fixed inset-x-0 top-auto bottom-0 m-0 w-full max-w-none rounded-t-[28px] bg-app p-0 text-ink shadow-[0_-8px_40px_rgb(0_0_0/0.25)] backdrop:bg-black/45 md:inset-0 md:m-auto md:h-fit md:max-w-[480px] md:rounded-[28px]"
    >
      <form onSubmit={submit} className="flex flex-col gap-4 px-4 pt-3 pb-[max(24px,env(safe-area-inset-bottom))]">
        <div className="relative flex justify-center pb-1">
          <span aria-hidden className="h-1.5 w-10 rounded-full bg-black/20" />
          <button type="button" onClick={() => dialog.current?.close()} aria-label="Close" className="absolute -top-1 right-0 grid size-9 cursor-pointer place-items-center text-ink active:opacity-60">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <div>
          <p className="text-[20px] leading-[26px] font-semibold">{w.title}</p>
          <p className="mt-1 line-clamp-2 text-[14px] leading-5 text-muted">{title}</p>
        </div>
        <p className="kp-label text-center">Enter your 4-digit PIN</p>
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
export function SongMenu({ kind, id, title, onDark = false }: { kind: "request" | "auto" | "playing"; id: string; title: string; onDark?: boolean }) {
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
  return (
    <div ref={root} className="absolute top-1.5 right-1.5 z-20">
      <button type="button" aria-label={`More options for ${title}`} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)} className={cn("grid size-8 cursor-pointer place-items-center rounded-full active:opacity-60", onDark ? "text-white/80" : "text-muted")}>
        <EllipsisVertical className="size-5" aria-hidden />
      </button>
      {open && (
        <div role="menu" className="absolute top-9 right-0 min-w-[190px] overflow-hidden rounded-2xl bg-white py-1 shadow-[0_10px_30px_rgb(0_13_51/0.18)] ring-1 ring-black/5">
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              setAsking(true);
            }}
            className={cn("flex w-full cursor-pointer items-center gap-2.5 px-4 py-3 text-left text-[15px] leading-5 font-medium whitespace-nowrap", action === "remove" ? "text-bad" : "text-ink")}
          >
            {action === "remove" ? <Trash2 className="size-4" aria-hidden /> : action === "skip" ? <SkipForward className="size-4" aria-hidden /> : <Archive className="size-4" aria-hidden />}
            {WORDS[action].title}
          </button>
        </div>
      )}
      {asking && <PasswordSheet action={action} id={id} title={title} onClose={() => setAsking(false)} onDone={() => setDone(WORDS[action].done)} />}
      {done && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(96px+env(safe-area-inset-bottom))] z-50 flex justify-center px-4">
          <p role="status" className="rounded-full bg-ink px-5 py-3 text-[15px] leading-5 font-medium text-white shadow-[0_8px_24px_rgb(0_0_0/0.28)]">
            {done}
          </p>
        </div>
      )}
    </div>
  );
}

type Row = { id: string; video_id: string | null; title: string; channel_title: string; thumbnail_url: string | null; duration_seconds: number | null; status?: string; created_at?: string; archived_at?: string };
const STATUS: Record<string, string> = { queued: "Waiting", playing: "Playing", played: "Played", removed: "Removed", skipped: "Skipped", failed: "Didn't play" };
const dayLabel = (iso: string) => {
  const zone = "America/Toronto";
  const key = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: zone });
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(Date.now() - 864e5);
  if (key(d) === key(today)) return "Today";
  if (key(d) === key(yesterday)) return "Yesterday";
  return d.toLocaleDateString("en-CA", { timeZone: zone, weekday: "long", month: "long", day: "numeric" });
};
const timeLabel = (iso: string) => new Date(iso).toLocaleTimeString("en-CA", { timeZone: "America/Toronto", hour: "numeric", minute: "2-digit" });

function Thumb({ row }: { row: Row }) {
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

/** Explains the automatic 30-day clean-up, with the next run time. Nothing to press. */
function CleanupCard() {
  const now = new Date();
  // Next 4:00 a.m. in Toronto (the server runs it at 9:00 UTC, which is 4 a.m. in winter, 5 a.m. in summer).
  const next = new Date(now);
  next.setUTCHours(9, 0, 0, 0);
  if (next <= now) next.setUTCDate(next.getUTCDate() + 1);
  const when = next.toLocaleString("en-CA", { weekday: "short", hour: "numeric", minute: "2-digit", timeZone: "America/Toronto" });
  return (
    <div className="flex flex-col gap-1 rounded-xl bg-accent-tint px-3 py-2.5">
      <p className="text-[14px] leading-5 font-semibold text-ink">Automatic clean-up</p>
      <p className="text-[13px] leading-[18px] text-body">
        Every day the server deletes requests older than 30 days, with their messages. Nothing to press. Next clean-up: {when}
      </p>
      <p className="text-[13px] leading-[18px] text-body">If someone emails to delete their data, tap Delete on their song.</p>
    </div>
  );
}

/** History: guest requests by day (no auto songs), and the archived auto songs with Bring back. */
export function HistoryContent() {
  const [tab, setTab] = useState<"requests" | "archived">("requests");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const [asking, setAsking] = useState<Row | null>(null);
  // A guest asked by email to delete their data: Delete data erases that request and its message.
  const [erasing, setErasing] = useState<Row | null>(null);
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
        setError(e instanceof Error ? e.message : "Couldn't load this list");
        setRows([]);
      });
    return () => {
      alive = false;
    };
  }, [tab, round]);
  const groups: { day: string; items: Row[] }[] = [];
  if (tab === "requests")
    for (const r of rows || []) {
      const day = r.created_at ? dayLabel(r.created_at) : "Earlier";
      const g = groups.find((x) => x.day === day);
      if (g) g.items.push(r);
      else groups.push({ day, items: [r] });
    }
  return (
    <div className="flex flex-col gap-4">
      <p className="text-[20px] leading-[26px] font-semibold">History</p>
      <div role="tablist" aria-label="History" className="grid grid-cols-2 gap-1 rounded-full bg-black/5 p-1">
        {(["requests", "archived"] as const).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => {
              if (t !== tab) {
                setRows(null);
                setError("");
                setTab(t);
              }
            }} className={cn("cursor-pointer rounded-full py-2 text-[14px] leading-5 font-semibold", tab === t ? "bg-white text-ink shadow-sm" : "text-muted")}>
            {t === "requests" ? "Requests" : "Archived"}
          </button>
        ))}
      </div>
      {tab === "requests" && <CleanupCard />}
      {error && <p role="alert" className="m-0 text-[14px] text-bad">{error}</p>}
      {rows === null ? (
        <p className="text-[14px] text-muted">Loading…</p>
      ) : tab === "requests" ? (
        rows.length === 0 ? (
          <p className="text-[14px] text-muted">No requests in the last 2 weeks.</p>
        ) : (
          groups.map((g) => (
            <section key={g.day} className="flex flex-col gap-2">
              <h3 className="text-[13px] leading-[18px] font-semibold tracking-[0.06em] text-muted uppercase">
                {g.day} · {g.items.length} {g.items.length === 1 ? "request" : "requests"}
              </h3>
              <ul className="flex flex-col gap-2">
                {g.items.map((r) => (
                  <li key={r.id} className="card flex items-center gap-3 p-2.5">
                    <Thumb row={r} />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="line-clamp-2 text-[14px] leading-[18px] font-semibold">{r.title}</span>
                      <span className="truncate text-[12px] leading-4 text-muted">
                        {r.created_at ? timeLabel(r.created_at) : ""} · {STATUS[r.status || ""] || r.status}
                      </span>
                      {r.created_at && <span className="truncate text-[12px] leading-4 text-muted">Deletes {deleteDay(r.created_at)}</span>}
                    </span>
                    <button type="button" onClick={() => setErasing(r)} aria-label={`Delete the data of ${r.title}`} className="b secondary compact shrink-0 cursor-pointer gap-1.5">
                      <Trash2 className="size-4" aria-hidden />
                      Delete
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )
      ) : rows.length === 0 ? (
        <p className="text-[14px] text-muted">No archived songs. Archive an auto song from its ⋮ menu in the queue.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((r) => (
            <li key={r.id} className="card flex items-center gap-3 p-2.5">
              <Thumb row={r} />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="line-clamp-2 text-[14px] leading-[18px] font-semibold">{r.title}</span>
                <span className="truncate text-[12px] leading-4 text-muted">{r.channel_title}</span>
              </span>
              <button type="button" onClick={() => setAsking(r)} className="b secondary compact shrink-0 cursor-pointer gap-1.5">
                <RotateCcw className="size-4" aria-hidden />
                Bring back
              </button>
            </li>
          ))}
        </ul>
      )}
      {asking && <PasswordSheet action="restore" id={asking.id} title={asking.title} onClose={() => setAsking(null)} onDone={reload} />}
      {erasing && <PasswordSheet action="erase" id={erasing.id} title={erasing.title} onClose={() => setErasing(null)} onDone={reload} />}
    </div>
  );
}

/**
 * The ⋮ on the bunny card: start or pause the official queue for everyone (password). This is not
 * the round play button, which only turns the sound on or off on that one phone.
 */
export function RoomMenu() {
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
      className="flex w-full cursor-pointer items-center gap-2.5 px-4 py-3 text-left text-[15px] leading-5 font-medium whitespace-nowrap text-ink active:bg-black/5"
    >
      {action === "resume" ? <Play className="size-4" aria-hidden /> : <Pause className="size-4" aria-hidden />}
      {WORDS[action].title}
      {now && <span className="ml-auto text-[12px] font-semibold text-accent">Now</span>}
    </button>
  );
  return (
    <div ref={root} className="absolute top-2 right-2 z-20">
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
      {asking && <PasswordSheet action={asking} id="" title="Everyone's queue and speakers follow this." onClose={() => setAsking(null)} onDone={() => setDone(WORDS[asking].done)} />}
      {done && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(96px+env(safe-area-inset-bottom))] z-50 flex justify-center px-4">
          <p role="status" className="rounded-full bg-ink px-5 py-3 text-[15px] leading-5 font-medium text-white shadow-[0_8px_24px_rgb(0_0_0/0.28)]">
            {done}
          </p>
        </div>
      )}
    </div>
  );
}
