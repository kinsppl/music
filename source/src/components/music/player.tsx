"use client";

import { digits, getLang, T, tr, useLang } from "@/lib/i18n";
import { Check, Clock, EllipsisVertical, Heart, Info, Plus, Volume2, X } from "lucide-react"; // no design-system icons for these yet
import { MoveUpSheet } from "@/components/music/move-up-sheet";
import { HistoryContent, SongMenu, useHostPin } from "@/components/music/admin-menu";
import { noticeMoney, noticeText, useNotices } from "@/components/music/extras-notices";

import Image from "next/image";
import {liveConfigured,serverNow,useGuestAccount,useLiveQueue,useMyRequests} from "./live-api";
import { useMode } from "@/lib/mode";
import { RingButton, useRing } from "@/components/music/ring-button";
import { createContext, Fragment, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowUpFilled, PauseFilled, PlayFilled } from "@/components/icons";
import { BottomSheetTile, SheetCircle, SheetTitle } from "@/components/music/bottom-sheet";
import { PrioritySheetContent } from "@/components/music/priority-sheet";
import { cn } from "@/lib/format";
import { LateVoiceSheet } from "@/components/music/live-search-sheet";
import { askForConsent, useConsent } from "@/components/music/consent";
import { RadioButton, useRadio } from "@/components/music/radio";
import { GLASS } from "@/components/music/glass";
import { MyQueueList } from "@/components/music/my-queue";

type Song = {
  title: string;
  artist: string;
  cover: string;
  seconds: number;
  tag: "Playing" | "Your Request" | "New request" | "Requested" | "Auto" | "Played";
  /** 0 or left out = today, 1 = yesterday, 2 and up = that many days ago. */
  day?: number;
  /** For songs already played: the time of day, as text. */
  playedAt?: string;
  /** The YouTube video, for the details sheet's "Watch on YouTube" link. */
  videoId?: string;
  /** What the person who asked for it wrote, shown on the tile. */
  note?: string;
  /** Live mode: the host paused the queue, so the song at the top is waiting, not playing. */
  paused?: boolean;
  /** Live mode: a song someone in the public added (pink), not one of our auto songs (blue). */
  fromPublic?: boolean;
  /** Live mode, the song playing now: how far into it we are, from 0 to 1 (drawn as a bar on its picture). */
  progress?: number;
  /** A key that is different for every tile (needed when your requests share one entry). */
  uid?: string;
  /** For your requests: 1 for the first, 2 for the second, and so on. */
  reqNumber?: number;
  /** Live mode: moves this request up through the music service (set only on the guest's own songs). */
  onMoveUp?: (check?: string) => Promise<void>;
  /** Live mode: the extras for moving the guest's own song up. */
  /** The owner 3-dot menu (remove a request, archive an auto song). */
  admin?: { kind: "request" | "auto" | "playing"; id: string };
  moveUp?: { signedIn: boolean; freeLeft: number | null; moved: boolean; onPay: (check?: string) => Promise<void>; onSignUp: () => void };
  /** Live mode, the guest's own voice message: being checked, approved (it will play) or not approved. */
  voiceStatus?: "review" | "approved";
  /** The guest's own message text, shown while it is checked (others only ever see approved messages). */
  voiceText?: string;
};

/** A song you asked for: the song and the note you wrote. */
export type SongRequest = { title: string; artist: string; note: string };

/** The request that is there at the start, so the queue shows how a request and its note look. */
const SAMPLE_REQUEST: SongRequest = { title: "Golden Hour", artist: "JVKE", note: "For my mom, she loves this one" };

/** Sample queue. Covers are existing pictures in public/preview. */
const QUEUE: Song[] = [
  { title: "YAHWEH ELOHIM", artist: "The Hebrew Worship Zone - Topic", cover: "/preview/dove.png", seconds: 187, tag: "Playing" },
  { title: "Blinding Lights", artist: "The Weeknd", cover: "/preview/bluejesus-icon.jpg", seconds: 200, tag: "Requested", note: "Happy birthday to my brother!" },
  { title: "Golden Hour", artist: "JVKE", cover: "/preview/kinspeople-k.png", seconds: 209, tag: "Your Request" },
  // Auto: worship songs that play by themselves when nobody has asked for something else. Shown as blue tiles.
  { title: "Reckless Love", artist: "Cory Asbury", cover: "/preview/dove.png", seconds: 330, tag: "Auto" },
  { title: "How Great Is Our God", artist: "Chris Tomlin", cover: "/preview/kinspeople-k.png", seconds: 258, tag: "Auto" },
];

/** Songs already played, from earlier days: shown under Yesterday and then the other dates. Sample songs. */
const MORE_SONGS: Song[] = [
  { title: "Way Maker", artist: "Sinach", cover: "/preview/dove.png", seconds: 330, tag: "Played", day: 1, playedAt: "9:12pm" },
  { title: "Oceans (Where Feet May Fail)", artist: "Hillsong UNITED", cover: "/preview/bluejesus-icon.jpg", seconds: 520, tag: "Played", day: 1, playedAt: "8:41pm", note: "Sang this at my grandmother's service last spring. Thank you for playing it for her tonight." },
  { title: "Good Good Father", artist: "Chris Tomlin", cover: "/preview/kinspeople-k.png", seconds: 280, tag: "Played", day: 1, playedAt: "8:15pm", note: "For my dad" },
  { title: "Goodness of God", artist: "Bethel Music", cover: "/preview/dove.png", seconds: 300, tag: "Played", day: 2, playedAt: "9:05pm" },
  { title: "What a Beautiful Name", artist: "Hillsong Worship", cover: "/preview/bluejesus-icon.jpg", seconds: 345, tag: "Played", day: 2, playedAt: "8:30pm", note: "Dedicated to everyone who showed up tonight. You make this neighbourhood feel like home." },
  { title: "Graves Into Gardens", artist: "Elevation Worship", cover: "/preview/kinspeople-k.png", seconds: 400, tag: "Played", day: 4, playedAt: "8:50pm", note: "For my sister" },
];
const ALL_SONGS = [...QUEUE, ...MORE_SONGS];

/** How each status pill looks. */
/** The words each tag shows (the tags themselves stay English: they are names in the code). */
const TAG_TEXT = { Playing: "tag.playing", "Your Request": "tag.yourSong", "New request": "tag.newRequest", Requested: "tag.added", Auto: "tag.auto", Played: "st.played" } as const;

/** Songs the public added: the bunny's pink (soft while waiting, filled while playing: 3.2:1 between the two; the small gray text on the soft pink is #4a4a4a, 5.7:1). Our auto songs and the ad spot stay blue, built the same way: a soft blue #bfd0f3 as strong as the soft pink, with the same dark small text. White on it: 4.9:1. */
const PUBLIC = "#c2416e";

const PILL_STYLE: Record<Song["tag"], string> = {
  Playing: "bg-white text-accent",
  "Your Request": "bg-chip text-body",
  "New request": "bg-accent text-white",
  Requested: "bg-chip text-body",
  Auto: "bg-white text-accent",
  Played: "bg-chip text-muted",
};

type PlayerState = {
  index: number;
  elapsed: number;
  level: number[];
  now: number | null;
  /** Your requests in the queue, oldest first. Each new request is added after the others. */
  requests: SongRequest[];
  setRequest: (request: SongRequest) => void;
  /** True once the person has watched the partner banners and moved their song up. */
  priority: boolean;
  setPriority: (priority: boolean) => void;
  /** True for a request just sent from the search bar: its tile says New request. */
  requestIsNew: boolean;
  /** Goes up by one each time a request is sent, so the queue knows to scroll to the new tile and animate it. */
  requestEvent: number;
  /** Songs requested from the search bar this visit, newest first. */
  history: { title: string; artist: string; note: string; at: number | null }[];
};

const PlayerContext = createContext<PlayerState | null>(null);
/** The fast clock: song position, sound bars and the exact time. Only the player controls and the playing tile's bars read it, so the rest of the page doesn't redraw 5 times a second. */
type Tick = { elapsed: number; now: number | null };
const TickContext = createContext<Tick>({ elapsed: 0, now: null });
const useTick = () => useContext(TickContext);

/** The song you asked for, and a way to change it (used by the search bar). */
export function useSongRequest() {
  const { requests, setRequest } = usePlayer();
  return { requests, setRequest };
}

function usePlayer() {
  const state = useContext(PlayerContext);
  if (!state) throw new Error("Player pieces must sit inside <PlayerProvider>");
  return state;
}

/** 7:03pm style, on the viewer's own clock. */
const clock = (ms: number) => {
  const date = new Date(ms);
  const hours = date.getHours();
  return `${hours % 12 || 12}:${String(date.getMinutes()).padStart(2, "0")}${hours < 12 ? "am" : "pm"}`;
};

/** 3:07 style: minutes and seconds of a song. */
const mmss = (total: number) => `${Math.floor(total / 60)}:${String(Math.floor(total % 60)).padStart(2, "0")}`;

/**
 * A sound shape that is different for every piece of text: the same words always give the same shape, other words give another one.
 * Returns `count` heights between 0.25 and 1.
 */
function waveShape(seed: string, count: number): number[] {
  let state = 2166136261;
  for (let i = 0; i < seed.length; i++) state = Math.imul(state ^ seed.charCodeAt(i), 16777619);
  const random = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const raw = Array.from({ length: count }, random);
  // Blend each bar a little with its neighbours so the shape flows instead of jumping.
  return raw.map((value, i) => 0.25 + 0.75 * ((raw[i - 1] ?? value) * 0.25 + value * 0.5 + (raw[i + 1] ?? value) * 0.25));
}

/** How many thin bars make up the progress wave on the player. */
const WAVE_BARS = 24;

/**
 * Plays the queue like a live stream: it starts by itself, plays the first song on
 * a loop, and the sound bars dance. There is no sound yet and no
 * controls: nobody can pause or skip a live show.
 */
export function PlayerProvider({ children }: { children: ReactNode }) {useLang();
  const [position, setPosition] = useState({ index: 0, elapsed: 0 });
  // The time on the viewer's own clock. Empty until the page has loaded so the server and the browser never disagree.
  const [now, setNow] = useState<number | null>(null);
  // A slower clock for play times and day labels: once every 15 seconds is plenty for "~ 7:03pm".
  const [slowNow, setSlowNow] = useState<number | null>(null);
  // Starts as a sample so the tile shows how a request and its note look. Asking for a song from the search bar replaces it.
  const [priority, setPriorityRaw] = useState(false);
  const [requestIsNew, setRequestIsNew] = useState(false);
  const [requestEvent, setRequestEvent] = useState(0);
  const [history, setHistory] = useState<PlayerState["history"]>([{ ...SAMPLE_REQUEST, at: null }]);
  // A short message at the bottom of the screen (a snackbar) that goes away by itself.
  const [snack, setSnack] = useState<string | null>(null);
  const snackTimer = useRef<number | undefined>(undefined);
  const showSnack = (message: string) => {
    window.clearTimeout(snackTimer.current);
    setSnack(message);
    snackTimer.current = window.setTimeout(() => setSnack(null), 2600);
  };
  useEffect(() => () => window.clearTimeout(snackTimer.current), []);
  // Moving up and moving back down both say so in the snackbar.
  const setPriority = (next: boolean) => {
    setPriorityRaw(next);
    showSnack(next ? tr("toast.movedUp") : tr("toast.movedDown"));
  };
  const [requests, setRequests] = useState<SongRequest[]>([SAMPLE_REQUEST]);
  useEffect(() => {
    // Once a second: the song time and progress. The sound bars dance with CSS, so they need no updates from here.
    const first = window.setTimeout(() => setNow(Date.now()), 0);
    const timer = window.setInterval(() => {
      setNow(Date.now());
      setPosition((now) => {
        const elapsed = now.elapsed + 1;
        // Song finished: it starts again, so the card always shows the real song until the queue has real songs too.
        return elapsed >= QUEUE[now.index].seconds ? { ...now, elapsed: 0 } : { ...now, elapsed };
      });
    }, 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, []);
  useEffect(() => {
    const tick = () => setSlowNow(Date.now());
    tick();
    const timer = window.setInterval(tick, 15000);
    return () => window.clearInterval(timer);
  }, []);

  // Asking for a new song adds a tile after your others, and priority starts again from the normal place in the queue.
  const setRequest = (next: SongRequest) => {
    setRequests((list) => [...list, next]);
    setPriorityRaw(false);
    setRequestIsNew(true);
    setRequestEvent((count) => count + 1);
    setHistory((list) => [{ ...next, at: Date.now() }, ...list]);
    showSnack(tr("toast.requested"));
  };

  const index = position.index;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the setters are rebuilt each render but only call stable state setters.
  const value = useMemo(() => ({ index, elapsed: 0, level: [], now: slowNow, requests, setRequest, priority, setPriority, requestIsNew, requestEvent, history }), [index, slowNow, requests, priority, requestIsNew, requestEvent, history]);
  const tick = useMemo(() => ({ elapsed: position.elapsed, now }), [position.elapsed, now]);
  return <PlayerContext.Provider value={value}><TickContext.Provider value={tick}>
      {children}
      {snack && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(134px+env(safe-area-inset-bottom))] z-50 flex justify-center px-4">
          <p role="status" className="rounded-full bg-ink px-5 py-3 text-[15px] leading-5 font-medium text-white shadow-[0_8px_24px_rgb(0_0_0/0.28)]">
            {snack}
          </p>
        </div>
      )}
    </TickContext.Provider></PlayerContext.Provider>;
}

/** The 4 small sound bars on the playing tile. Only this piece follows the fast clock. */
export function MiniBars() {useLang();
  return (
    <span aria-hidden className="flex h-4 items-end gap-[2px]">
      {[0, 1, 2, 3].map((bar) => (
        <span key={bar} className="kp-dance h-full w-[3px] origin-bottom rounded-full bg-current" style={danceStyle(bar * 5 + 3)} />
      ))}
    </span>
  );
}

/** Stops the bars dancing while they are scrolled out of sight, so the phone does no work for them. */
function pauseOffscreen(el: HTMLElement | null) {
  if (!el || typeof IntersectionObserver === "undefined") return;
  const seen = new IntersectionObserver(([entry]) => {
    el.dataset.offscreen = entry.isIntersecting ? "" : "1";
  });
  seen.observe(el);
  return () => seen.disconnect();
}

/** Each bar gets its own speed and starting point, always the same for the same bar, so the dance looks random but never jumps. */
function danceStyle(i: number): CSSProperties {
  const speed = 0.5 + ((i * 37) % 23) / 40;
  const offset = -(((i * 53) % 31) / 31) * speed;
  return { "--kp-dance-speed": `${speed.toFixed(2)}s`, "--kp-dance-offset": `${offset.toFixed(2)}s` } as CSSProperties;
}

/** The quiet version for the hero card: a glowing dot, "Live" and the place, with the address under it. Plain text, no pill. */
export function LiveLine({ venue, address }: { venue: string; address: string }) {useLang();
  return liveConfigured ? <LiveLineLive venue={venue} address={address} /> : <LiveLineView venue={venue} address={address} live />;
}
function LiveLineLive({ venue, address }: { venue: string; address: string }) {useLang();
  const { queue } = useLiveQueue();
  return <LiveLineView venue={queue?.session.venue || venue} address={address} live={Boolean(queue)} />;
}
function LiveLineView({ venue, address, live }: { venue: string; address: string; live: boolean }) {useLang();
  return (
    // The place opens in maps, so the address is one tap away without taking up room.
    <a
      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={tr("hero.mapLabel", { status: tr(live ? "hero.live" : "hero.offline"), venue, address })}
      className="relative z-10 flex items-start gap-2 text-start text-[13px] leading-[18px] font-semibold text-white/90"
    >
      <span aria-hidden className={cn("mt-[5px] block size-2 shrink-0 rounded-full", live ? "bg-[#5b8cff] shadow-[0_0_8px_rgb(127_168_255/0.9)]" : "bg-white/40")} />
      <span>
        {tr(live ? "hero.live" : "hero.offline")} · <span className="underline decoration-white/30 underline-offset-2">{venue}</span>
      </span>
    </a>
  );
}

/** The Live pill: the same dark liquid glass pill the Kinspeople cards use over photos. Put it in a corner of the card. */
export function LivePill({ className, venue }: { className?: string; venue: string }) {useLang();
  return liveConfigured?<LiveVenue className={className} venue={venue}/>:<PreviewLivePill className={className} venue={venue}/>;
}
function LiveVenue({className,venue}:{className?:string;venue:string}){useLang();const {queue}=useLiveQueue();return <PreviewLivePill className={className} venue={queue?.session.venue||venue} live={Boolean(queue)}/>;}
function PreviewLivePill({ className, venue, live=true }: { className?: string; venue: string; live?:boolean }) {useLang();
  return (
    <span
      className={cn(
        GLASS, "flex max-w-full items-center gap-1.5 rounded-[18px] px-3.5 py-1.5 text-start text-[13px] leading-[18px] font-medium [overflow-wrap:anywhere]",
        className,
      )}
    >
      <span aria-hidden className="block size-3 shrink-0 rounded-full border-2 border-white bg-[#5b8cff] shadow-[0_0_8px_rgb(127_168_255/0.9)]" />
      {tr(live ? "hero.live" : "hero.offline")} @ {venue}
    </span>
  );
}

/** The song name and dancing sound bars. Sits on the picture card, over its dark fade. */
export function PlayerControls() {useLang();
  if(liveConfigured) return <LiveControls/>;
  return <PreviewControls/>;
}
function LiveControls(){useLang();const {queue,error}=useLiveQueue();const {now}=useTick();const song=queue?.songs.find(s=>s.id===queue.playback?.current_request_id);if(!song)return <div className="flex w-full items-center gap-2.5 text-start"><RadioButton/><div><p className="text-sm text-white/75">{error?"Unavailable":"Waiting for requests"}</p><p className="text-lg font-semibold">Kinsmusic</p></div></div>;const seconds=Math.max(1,song.duration_seconds||1);const playing=queue?.playback?.status==="playing";const elapsed=playing&&now&&song.started_at?Math.min(seconds,Math.max(0,(now-Date.parse(song.started_at))/1000)):0;return <ControlsView song={{title:song.title,artist:song.channel_title,seconds,cover:"",tag:"Playing"}} elapsed={elapsed} dancing={playing} label={playing?"Playing now":queue?.playback?.status}/>;}
function PreviewControls(){useLang();const {index}=usePlayer();const {elapsed}=useTick();return <ControlsView song={QUEUE[index]} elapsed={elapsed}/>;}
function ControlsView({song,elapsed,dancing=true,label}:{song:Song;elapsed:number;dancing?:boolean;label?:string}) {useLang();
  // A sound shape of its own for each song.
  const shapes = waveShape(song.title, WAVE_BARS);
  const radio = useRadio();
  // In the last 10 seconds the next song is almost up: the whole wave fills and pulses.
  const almostUp = song.seconds - elapsed <= 10;
  return (
    <div className="flex w-full flex-col gap-2 text-start">
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          {/* A play icon says "playing now" without words; a pause icon shows when the music is stopped. */}
          <p className="flex items-start gap-2.5 text-[18px] leading-6 font-semibold [overflow-wrap:anywhere]">
            {radio.available ? <RadioButton className="-mt-1" /> : dancing ? <PlayFilled aria-hidden className="mt-1 size-4 shrink-0" /> : <PauseFilled aria-hidden className="mt-1 size-4 shrink-0" />}
            <span>
              <span className="sr-only">{label ?? (almostUp ? "Next song almost up" : "Playing now")}: </span>
              {song.title}
            </span>
          </p>
          <p className={cn("text-[14px] leading-5 text-white/75 [overflow-wrap:anywhere]", radio.available ? "ps-[42px]" : "ps-6")}>{song.artist}</p>
        </div>
      </div>
      <div className="flex items-center gap-2.5 text-[12px] leading-4 text-white/85 tabular-nums">
        <span className="shrink-0">{mmss(elapsed)}</span>
        <div
          ref={pauseOffscreen}
          className={cn("flex h-6 min-w-0 flex-1 items-center gap-px", almostUp && "animate-pulse")}
          role="progressbar"
          aria-label="Song progress"
          aria-valuemin={0}
          aria-valuemax={song.seconds}
          aria-valuenow={Math.floor(elapsed)}
        >
          {Array.from({ length: WAVE_BARS }, (_, i) => {
            const played = almostUp || i / WAVE_BARS < elapsed / song.seconds;
            // A fixed wave shape, with the played part dancing like the sound bars.
            const shape = shapes[i];
            // The bar keeps its size and only stretches (scaleY), so the phone doesn't redo the page layout 5 times a second.
            return (
              <span
                key={i}
                className={cn("flex-1 rounded-full", played ? "bg-white" : "bg-white/35", played && dancing && "kp-dance")}
                style={{ height: `${Math.round(shape * (played ? 1 : 0.7) * 100)}%`, ...(played && dancing ? danceStyle(i) : null) }}
              />
            );
          })}
        </div>
        <span className="shrink-0">{mmss(song.seconds)}</span>
      </div>
    </div>
  );
}

/** Reads the words aloud with the browser's own voice (if it has one) and counts the seconds played; `played` is null when stopped. */
function useSpeech(text: string, seconds: number) {
  const [played, setPlayed] = useState<number | null>(null);
  const timer = useRef<number | undefined>(undefined);

  function stop() {
    window.clearInterval(timer.current);
    window.speechSynthesis?.cancel();
    setPlayed(null);
  }

  function toggle() {
    if (played !== null) return stop();
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const voice = new SpeechSynthesisUtterance(text);
    voice.onend = () => {
      window.clearInterval(timer.current);
      setPlayed(null);
    };
    window.speechSynthesis.speak(voice);
    const start = Date.now();
    setPlayed(0);
    timer.current = window.setInterval(() => {
      const elapsed = (Date.now() - start) / 1000;
      // If the browser never says the voice has finished, stop a few seconds after the length.
      if (elapsed > seconds + 3) return stop();
      setPlayed(Math.min(seconds, elapsed));
    }, 100);
  }

  // Let go of the voice and the timer when leaving the page.
  useEffect(
    () => () => {
      window.clearInterval(timer.current);
      window.speechSynthesis?.cancel();
    },
    [],
  );

  return { played, toggle };
}

/**
 * A comment on a song tile: a play button, the comment, and a small sound wave
 * that moves while it is read aloud.
 */
function CommentPlayer({ note }: { note: string }) {useLang();
  const seconds = commentSeconds(note);
  const { played, toggle } = useSpeech(note, seconds);
  const shape = waveShape(note, 6);
  const playing = played !== null;
  return (
    <div className="flex items-center gap-3 rounded-xl bg-accent-tint px-2.5 py-2">
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? "Stop the comment" : "Play the comment"}
        className="lit-pill grid size-8 shrink-0 cursor-pointer place-items-center rounded-full p-0! active:scale-95"
      >
        {playing ? <PauseFilled className="size-3.5" /> : <PlayFilled className="size-3.5" />}
      </button>
      {/* How long the comment takes to say, as text to voice. */}
      <span className="shrink-0 text-[13px] leading-4 font-semibold text-accent tabular-nums">
        {mmss(seconds)}
        <span className="sr-only"> spoken</span>
      </span>
      <p className="min-w-0 flex-1 text-[14px] leading-5 text-body italic">&ldquo;{note}&rdquo;</p>
      <span aria-hidden className="flex h-5 w-8 shrink-0 items-center gap-[2px]">
        {Array.from({ length: 6 }, (_, bar) => {
          // Still when stopped; moving while it plays.
          const stretch = playing ? 0.65 + 0.35 * Math.sin((played ?? 0) * 8 + bar * 1.3) : 1;
          return <span key={bar} className={cn("flex-1 rounded-full transition-transform duration-100", playing ? "bg-accent" : "bg-accent/40")} style={{ height: `${Math.round(100 * shape[bar])}%`, transform: `scaleY(${stretch.toFixed(2)})` }} />;
        })}
      </span>
    </div>
  );
}

/** How long a comment takes to say, in seconds: a guess from the number of words (at least 2). */
function commentSeconds(note: string) {
  return Math.max(2, Math.round(note.trim().split(/\s+/).length * 0.5 + 1));
}

/** The heading for a group of songs: Song Queue for what is coming today (Today in the history), Yesterday, then the date (on the viewer's own calendar). */
function dayLabel(day: number, now: number | null, queue = false) {
  if (day === 0) return queue ? tr("queue.label") : tr("hist.today");
  if (day === 1) return tr("hist.yesterday");
  if (now === null) return tr("hist.earlier");
  return new Date(now - day * 86_400_000).toLocaleDateString(getLang() === "en" ? "en-CA" : getLang(), { weekday: "short", month: "short", day: "numeric" });
}

/** The same list with all of your requests moved to just after the song that is playing (in the same order). */
function moveYoursUp(songs: Song[]): Song[] {
  const yours = songs.filter((song) => song.tag === "Your Request");
  if (yours.length === 0) return songs;
  const rest = songs.filter((song) => song.tag !== "Your Request");
  return [rest[0], ...yours, ...rest.slice(1)];
}

/**
 * A list of song tiles with a line joining their numbers, like a stepper. The
 * line is one drawing for the whole list, from the first circle to the last, so
 * its dots are the same distance apart all the way down (a dotted line in the
 * queue, a solid line in the History sheet). With `progress` (0 to 1) a filled
 * line grows from the first circle towards the second, like a progress bar.
 */
/** Progress on the rail while Request a song is number 1 (the voice ad): a 2 px line in the ring's moving colours (a slice of the ring, so the colours sweep along it). */
function ProgressRing({ top, height }: { top: number; height: number }) {
  const line = useRef<HTMLSpanElement>(null);
  useRing(line);
  return <span ref={line} aria-hidden className="pointer-events-none absolute start-[11px] w-[2px] rounded-full [background:var(--ring)_-120px_0/240px_240px]" style={{ top, height }} />;
}

export function StepperList({ children, solid = false, progress, className }: { children: ReactNode; solid?: boolean; progress?: number; className?: string }) {useLang();
  const list = useRef<HTMLUListElement>(null);
  // Each circle's centre and colour (its row's tone): the line between two circles takes the upper row's colour.
  const [points, setPoints] = useState<{ y: number; tone: string; ring: boolean }[]>([]);
  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    const measure = () => {
      const base = el.getBoundingClientRect().top;
      setPoints([...el.querySelectorAll<HTMLElement>("[data-step]")].map((c) => ({ y: c.getBoundingClientRect().top - base + 12, tone: c.dataset.tone === "public" ? PUBLIC : c.dataset.tone === "ring" ? "#9aa3c7" : "var(--color-accent)", ring: c.dataset.tone === "ring" })));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    const mo = new MutationObserver(measure);
    mo.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-tone"] });
    return () => {
      observer.disconnect();
      mo.disconnect();
    };
  }, []);
  const top = points[0]?.y ?? 0;
  const height = points.length > 1 ? points[points.length - 1].y - top : 0;
  return (
    <ul ref={list} className={cn("relative flex flex-col gap-2.5", className)}>
      {points.length > 1 && (
        <svg aria-hidden className="pointer-events-none absolute start-[11px] overflow-visible" width="2" height={height} style={{ top }}>
          {points.slice(0, -1).map((pt, i) => (
            <line key={i} x1="1" y1={pt.y - top} x2="1" y2={points[i + 1].y - top} stroke={pt.tone} strokeOpacity={0.55} strokeWidth="2" strokeLinecap="round" strokeDasharray={solid ? undefined : "0.01 7"} />
          ))}
        </svg>
      )}
      {/* Progress: a filled line from number 1 towards number 2, as far as the row that is playing has got, in that row's own colour: blue for auto songs, pink for a guest's song, and the ring's moving colours only while Request a song is number 1. */}
      {points.length > 1 && progress !== undefined && progress > 0 &&
        (points[0].ring ? (
          <ProgressRing top={top} height={(points[1].y - top) * Math.min(1, progress)} />
        ) : (
          <span aria-hidden className="pointer-events-none absolute start-[11px] w-[2px] rounded-full" style={{ top, height: (points[1].y - top) * Math.min(1, progress), background: points[0].tone }} />
        ))}
      {children}
    </ul>
  );
}

/** The song's YouTube picture in 16:9 (the shape videos are made in), with its length in the corner.
 *  The song playing now gets a thin progress bar. If the picture fails, the Kinsppl K shows in its place. */
export function VideoThumb({ cover, seconds, progress, dim = false }: { cover: string; seconds: number; progress?: number; dim?: boolean }) {useLang();
  const [broken, setBroken] = useState(false);
  const src = broken || !cover ? "/preview/kinspeople-k.png" : cover;
  return (
    <span dir="ltr" className={cn("relative aspect-video w-[112px] shrink-0 overflow-hidden rounded-lg bg-accent-tint", dim && "opacity-90")}>
      <Image src={src} alt="" fill sizes="112px" onError={() => setBroken(true)} className={src === cover ? "object-cover" : "object-contain p-2"} />
      {seconds > 0 && <span className="absolute end-1 bottom-1 rounded bg-black/75 px-1 text-[11px] leading-4 font-medium text-white tabular-nums">{mmss(seconds)}</span>}
      {progress !== undefined && (
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] bg-white/30">
          <span className="block h-full bg-[#ff3b30]" style={{ width: `${Math.min(100, Math.max(0, progress * 100))}%` }} />
        </span>
      )}
    </span>
  );
}

/**
 * One song as a tile. The queue and the History sheet both use it, so they look the same:
 * a small number, the cover, the title, a status pill, the time, the comment player and,
 * for your own requests in the queue, the estimated play time and the move up or down button.
 * The line joining the numbers is drawn by StepperList, around the tiles.
 */
/**
 * After a song is added: scroll to its tile in the queue and show one line at the bottom,
 * "Song added", with a Move up button that opens that song's move-up sheet.
 */
function LiveAddedSnack() {useLang();
  const account = useGuestAccount();
  const [snack, setSnack] = useState<{ id: string; canMove: boolean; mins: number | null } | null>(null);
  useEffect(() => {
    let hide: number | undefined;
    let look: number | undefined;
    const onAdded = (e: Event) => {
      const id = (e as CustomEvent<{ id: string }>).detail?.id;
      if (!id) return;
      window.clearInterval(look);
      const began = Date.now();
      // The queue loads a moment later: look for the new tile for up to 6 seconds.
      look = window.setInterval(() => {
        const tile = document.querySelector<HTMLElement>(`[data-request="${CSS.escape(id)}"]`);
        if (!tile && Date.now() - began < 6000) return;
        window.clearInterval(look);
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (tile) {
          tile.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
          if (!reduced) tile.animate([{ transform: "scale(0.96)", opacity: 0.4 }, { transform: "scale(1)", opacity: 1 }], { duration: 520, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
        }
        const canMove = Boolean(tile?.querySelector('[aria-label="Move your song further up"]'));
        // How long until it plays, from the start time its tile already shows.
        const at = Number(tile?.dataset.playsAt);
        const mins = at ? Math.max(1, Math.round((at - serverNow()) / 60000)) : null;
        setSnack({ id, canMove, mins });
        window.clearTimeout(hide);
        hide = window.setTimeout(() => setSnack(null), 10000);
      }, 200);
    };
    window.addEventListener("kinsmusic:added", onAdded);
    return () => {
      window.removeEventListener("kinsmusic:added", onAdded);
      window.clearInterval(look);
      window.clearTimeout(hide);
    };
  }, []);
  if (!snack) return null;
  return (
    <div className="fixed inset-x-0 bottom-[calc(134px+env(safe-area-inset-bottom))] z-50 flex justify-center px-4">
      {/* A bigger snack card: the song is in, then one ask, to support the music. The same blue gradient as the Resources card. */}
      <div role="status" className="relative flex w-full max-w-[420px] flex-col items-center overflow-hidden rounded-[24px] bg-gradient-to-br from-[#2e4b91] via-[#3f66c4] to-[#7fa8ff] px-4 pt-3 pb-4 text-center text-white shadow-[0_12px_32px_rgb(0_13_51/0.35)]">
        <SheetCircle label={tr("common.close")} onClick={() => setSnack(null)} className="absolute top-3 end-3">
          <X className="size-5" aria-hidden />
        </SheetCircle>
        {/* The moving DJ bunny from the top of the page, centred above the words. */}
        {/* eslint-disable-next-line @next/next/no-img-element -- animated bunny */}
        <img src="/music/dj-bunny-cut.webp" alt="" className="h-[76px] w-auto" />
        <p className="mt-1 mb-0 text-[17px] leading-[22px] font-semibold">{snack.mins ? tr("snack.addedIn", { n: snack.mins }) : tr("snack.added")}</p>
        <p className="mt-1 mb-0 text-[14px] leading-5 text-white/85"><T k="snack.ask" /></p>
        {/* The animated CTA (the same ring as Get started) opens the support sheet. */}
        <RingButton
          onClick={() => {
            window.dispatchEvent(new Event("kinsmusic:open-founder"));
            setSnack(null);
          }}
          className="mt-3.5 h-12! w-full text-[16px]!"
        >
          <T k="top.supportUs" />
        </RingButton>
        {/* Guests: sign up, in the secondary glass style, under the animated Support us. */}
        {!account.token && (
          <button
            type="button"
            onClick={() => {
              setSnack(null);
              account.signIn();
            }}
            className="glass-pill mt-2.5 h-12! w-full text-[16px]! font-semibold!"
          >
            <T k="top.getStarted" />
          </button>
        )}
      </div>
    </div>
  );
}

/** Always in the queue, after the second song: a tile with a plus that opens the same search sheet as the bottom bar. */
/** The "add your song" tile. It sits where the voice ad will play; while the ad plays it is the item playing now. */
/** paused: the host paused the room, so the ad spot waits: it says Paused, never Playing. */
function AddSongTile({ now = false, paused = false, number }: { now?: boolean; paused?: boolean; number?: number }) {useLang();
  // The ring's moving colours on this row: the number circle and the CD use them, like the tile's outline.
  const row = useRef<HTMLLIElement>(null);
  useRing(row);
  return (
    <li ref={row} className="flex items-start gap-2">
      {/* Same circle as the songs, with its place in the queue (the rail always counts 1, 2, 3, 4), drawn in the iridescent ring colours. Without a number (the locked preview) it shows a plus. */}
      <span aria-hidden data-step data-tone="ring" className={cn("relative z-10 mt-7 grid size-6 shrink-0 place-items-center rounded-full border-2 border-transparent text-[11px] leading-none font-semibold text-ink tabular-nums", now ? "font-bold text-white [background:var(--ring)_border-box] [text-shadow:0_0_2px_rgb(0_13_51/0.9),0_1px_3px_rgb(0_13_51/0.7)]" : "[background:linear-gradient(#fff,#fff)_padding-box,var(--ring)_border-box]")}>
        {number ?? <Plus className="size-3.5" strokeWidth={3} />}
      </span>
      {/* While the voice ad plays here, this is number 1: a filled tile, like the song playing now. The fill replaces the ring button's light background; the ring stays around it. */}
      {/* The outline is the animated CTA ring (the same as Get started), so the free request stands out in the list. */}
      <RingButton onClick={() => window.dispatchEvent(new Event("kinsmusic:open-search"))} className={cn("min-w-0 flex-1 h-auto! items-start! justify-start! gap-3! rounded-[22px]! p-3! text-start whitespace-normal! font-normal! tracking-normal!", now && "text-white [background:linear-gradient(var(--color-accent),var(--color-accent))_padding-box,var(--ring)_border-box]!")}>
        {/* Same size as a song tile: the 16:9 picture spot. While it plays, the moving bars sit at the bottom right. */}
        {/* The picture spot is filled with the ring's own moving colours; the navy plus stays clear on them. */}
        {/* The silver ring colours, bright and unchanged, with a white plus (no circle) and a soft shadow so it stands out. */}
        <span aria-hidden className="grid aspect-video w-[112px] shrink-0 place-items-center rounded-xl [background:var(--ring)]">
          <Plus className="size-8 text-white drop-shadow-[0_1px_3px_rgb(0_13_51/0.55)]" strokeWidth={3} />
        </span>
        {/* Each line fits on one line on a 360 px phone, with no "…". */}
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className={cn("text-[15px] leading-5 font-semibold whitespace-nowrap", now ? "text-white" : "text-ink")}><T k="add.request" /></span>
          <span className={cn("text-[13px] leading-4 whitespace-nowrap", now ? "text-white/75" : "text-muted")}><T k="add.join" /></span>
          <span className="mt-0.5 flex items-center justify-between gap-2">
            <span className="rounded-full bg-[#e3f5e8] px-2 py-0.5 text-[11px] leading-4 font-semibold tracking-[0.04em] text-[#1d6b34] uppercase"><T k="common.free" /></span>
            {now && !paused && <span className="shrink-0 text-white"><MiniBars /></span>}
          </span>
        </span>
      </RingButton>
    </li>
  );
}

/** A live timer to when a song starts ("in 3:12"), ticking every second. While the host has paused the room it stands still. */
/**
 * The move up button doubles as your song's timer: "Move up · in 2:53". Seeing the wait right on the button is the
 * reason to tap it. Without a time (for example while paused) it just says "Move up".
 */
function MoveUpCombo({ playsAt }: { playsAt: number | null }) {
  useLang();
  return (
    <span className="tabular-nums">
      <T k="mine.moveUpShort" />
      {playsAt !== null && <span className="font-medium opacity-70"> · <Countdown at={playsAt} bare /></span>}
    </span>
  );
}

function Countdown({ at, bare = false }: { at: number; bare?: boolean }) {useLang();
  const { queue } = useLiveQueue();
  const pausedAt = queue?.playback?.paused_at ? Date.parse(queue.playback.paused_at) : null;
  const [t, setT] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setT(serverNow());
    tick();
    if (pausedAt !== null) return;
    const i = setInterval(tick, 1000);
    return () => clearInterval(i);
  }, [pausedAt]);
  const base = pausedAt ?? t;
  if (base === null) return <>{"\u00a0"}</>;
  const left = (at - base) / 1000;
  return <>{left < 1 ? tr("time.startingNow") : bare ? digits(mmss(left)) : tr("time.in", { t: digits(mmss(left)) })}</>;
}

/** The song details sheet: the big video picture, title and channel, how long it is, when it plays,
 * the guest's voice message if there is one, and a link to watch it on YouTube. Built from the page's
 * pieces: the photo card shell, the H2 heading, the white Card and the pill buttons. */
function SongDetails({ song, playsAt, label, status, actions = false }: { song: Song; playsAt: number | null; label: string; status: Song["tag"]; actions?: boolean }) {useLang();
  const rows: [string, ReactNode][] = [
    [tr("details.channel"), song.artist],
    [tr("details.length"), mmss(song.seconds)],
  ];
  // What the status pill means, in one line: auto, paused, added (yours), someone's song, or playing.
  // Only the statuses a guest can't guess get a box that explains them: auto and paused. The rest are a plain status row.
  const about = song.paused ? "status.paused" : status === "Auto" ? "status.auto" : null;
  if (!about) rows.push([tr("details.status"), label]);
  if (playsAt !== null && status !== "Playing") rows.push([tr("details.plays"), <>{tr("details.around", { time: clock(playsAt) })} · <Countdown at={playsAt} /></>]);
  return (
    <div className="flex flex-col gap-3.5">
      <div className="@container relative aspect-video overflow-hidden rounded-[26px] border-[3px] border-white bg-portrait shadow-[0_2px_12px_rgb(0_0_0/0.1)]">
        {/* eslint-disable-next-line @next/next/no-img-element -- YouTube's own picture, from its server */}
        <img src={song.videoId ? `https://i.ytimg.com/vi/${song.videoId}/hqdefault.jpg` : song.cover} alt="" className="absolute inset-0 size-full object-cover" />
        {song.videoId && (
          // The same dark liquid glass pill as "Partner with us", over the video picture.
          <a
            href={`https://www.youtube.com/watch?v=${song.videoId}`}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(GLASS, "absolute bottom-3 start-3 rounded-full px-3.5 py-1.5 text-[14px] leading-5 font-medium whitespace-nowrap")}
          >
            <T k="details.watch" />
          </a>
        )}
      </div>
      <SheetTitle>{song.title}</SheetTitle>
      {/* The status: its pill and what it means. */}
      {about && (
        <div className="card flex flex-col items-start gap-2 p-4">
          <span className={cn("rounded-full px-2 py-0.5 text-[11px] leading-4 font-semibold tracking-[0.04em] uppercase", about === "status.auto" ? "bg-accent-soft text-accent" : "bg-chip text-body")}>{label}</span>
          <p className="text-[15px] leading-[22px] text-body"><T k={about} /></p>
        </div>
      )}
      {/* Your song: the same buttons as on its card. */}
      {actions && <SongActions song={song} playsAt={playsAt} inSheet />}
      <div className="card flex flex-col divide-y divide-black/5 px-4 py-1">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-center justify-between gap-4 py-3">
            <span className="text-[15px] leading-[22px] text-muted">{k}</span>
            <span className="min-w-0 truncate text-right text-[15px] leading-[22px] font-medium text-ink tabular-nums">{v}</span>
          </div>
        ))}
      </div>
      {(song.note || song.voiceText) && (
        <div className="card flex flex-col gap-2 p-4">
          <p className="text-[16px] leading-[22px] font-semibold text-ink"><T k="voice.title" /></p>
          {song.note ? <CommentPlayer note={song.note} /> : <p className="text-[15px] leading-[22px] text-body italic">&ldquo;{song.voiceText}&rdquo;</p>}
          {song.voiceStatus === "review" && <p className="text-[13px] leading-[18px] text-muted"><T k="voice.playsAfter" /></p>}
        </div>
      )}
      {/* Stays at the bottom of the sheet: Support us (the animated button), then Request this song. The X at the top closes it. */}
      <div className="sticky bottom-0 z-10 -mx-4 flex flex-col gap-2.5 bg-gradient-to-t from-app via-app to-transparent px-4 pt-6 pb-[max(12px,env(safe-area-inset-bottom))]">
        <RingButton onClick={() => { document.querySelector<HTMLDialogElement>("dialog[open]")?.close(); window.dispatchEvent(new Event("kinsmusic:open-founder")); }} className="cta-lg h-12! w-full text-[16px]! font-semibold">
          <T k="top.supportUs" />
        </RingButton>
        {/* Request this song: the same steps as any request (the free song, or the banners). Not on your own song still waiting: it's already in the queue. */}
        {song.videoId && !song.moveUp && (
          <button type="button" onClick={() => { const found = { video_id: song.videoId, title: song.title, channel_title: song.artist, thumbnail_url: song.cover, duration_seconds: song.seconds }; document.querySelector<HTMLDialogElement>("dialog[open]")?.close(); window.setTimeout(() => window.dispatchEvent(new CustomEvent("kinsmusic:request-again", { detail: found })), 280); }} className="filter-pill lit-pill h-12 w-full cursor-pointer gap-2 px-6 text-[16px] font-semibold">
            <T k="details.requestThis" />
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * A hint that long titles can be dragged. The long titles fully between the top bar and the search
 * bar all start sliding left together (0.3 s after scrolling stops), each to the end of its name at
 * 34 px a second. Each one stays still for 2 s after it reaches its own end, then slides back, so
 * short names go back first. 3 s after the last one is back, the next round starts together.
 * Scrolling stops the round. Dragging does not: the other titles go on, and the dragged one waits under
 * the finger and then goes on from wherever it was let go.
 */
const marquee = (() => {
  type Entry = { el: HTMLElement; shift: number; anim: Animation | null; held: boolean; gone: boolean; wake?: () => void; wait?: number };
  // A right-to-left title (Persian or Arabic) slides the other way.
  const end = (x: Entry) => (getComputedStyle(x.el).direction === "rtl" ? x.shift : -x.shift);
  const items = new Set<Entry>();
  const SPEED = 34; // px a second
  const STAY = 2000; // still at the end of the name, from the moment that title gets there
  const AGAIN = 3000; // after the last title is back
  let round: object | null = null;
  let timer: number | undefined;
  let idle: number | undefined;
  const reduce = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const text = (x: Entry) => x.el.firstElementChild as HTMLElement;
  const at = (x: Entry) => new DOMMatrixReadOnly(getComputedStyle(text(x)).transform).m41;
  // Really visible: fully below the top bar and fully above the search bar and tabs.
  const inView = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    const top = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
    const bottom = document.querySelector("[data-bottom-bar]")?.getBoundingClientRect().top ?? window.innerHeight;
    return r.height > 0 && r.top >= top && r.bottom <= Math.min(bottom, window.innerHeight);
  };
  const over = (x: Entry, id: object) => round !== id || x.gone;
  // Waits for the finger to let go (or, with a time, until that time is up).
  const pause = (x: Entry, ms?: number) =>
    new Promise<void>((done) => {
      x.wake = () => {
        window.clearTimeout(x.wait);
        x.wake = undefined;
        done();
      };
      if (ms !== undefined) x.wait = window.setTimeout(x.wake, ms);
    });
  // One slide at a steady speed, with its own easing (so the 2 s stay in between stays exactly 2 s).
  // A drag stops it; when the finger lets go it goes on to the same place from where the title is now.
  async function slide(x: Entry, to: () => number, id: object) {
    while (!over(x, id)) {
      if (x.held) {
        await pause(x);
        continue;
      }
      const from = at(x);
      const goal = to();
      if (Math.abs(goal - from) < 1) break;
      const anim = text(x).animate([{ transform: `translateX(${from}px)` }, { transform: `translateX(${goal}px)` }], {
        duration: (Math.abs(goal - from) / SPEED) * 1000,
        easing: "ease-in-out",
        fill: "forwards",
      });
      x.anim = anim;
      const finished = await new Promise<boolean>((done) => {
        anim.onfinish = () => done(true);
        anim.oncancel = () => done(false);
      });
      if (!finished) continue;
      text(x).style.transform = `translateX(${goal}px)`;
      anim.cancel();
      x.anim = null;
      break;
    }
  }
  async function one(x: Entry, id: object) {
    await slide(x, () => end(x), id);
    // Still at the end for 2 s; a drag in that time starts the 2 s again when the finger lets go.
    do {
      if (over(x, id)) return;
      await pause(x, x.held ? undefined : STAY);
    } while (x.held);
    await slide(x, () => 0, id);
    if (!over(x, id)) text(x).style.transform = "";
  }
  const stop = () => {
    window.clearTimeout(timer);
    round = null;
    for (const x of items) {
      if (x.anim) text(x).style.transform = "";
      x.anim?.cancel();
      x.anim = null;
      x.wake?.();
    }
  };
  async function start() {
    window.clearTimeout(timer);
    if (reduce() || round) return;
    const list = [...items].filter((x) => x.shift > 0 && inView(x.el));
    if (!list.length) return;
    const id = {};
    round = id;
    await Promise.all(list.map((x) => one(x, id)));
    if (round !== id) return;
    round = null;
    timer = window.setTimeout(start, AGAIN);
  }
  const scrolled = () => {
    stop();
    // A title the guest dragged goes back to its start once it is off screen.
    for (const x of items) if (!inView(x.el)) text(x).style.transform = "";
    window.clearTimeout(idle);
    idle = window.setTimeout(start, 300);
  };
  if (typeof window !== "undefined") {
    window.addEventListener("scroll", scrolled, { passive: true, capture: true });
    window.addEventListener("resize", scrolled);
  }
  return {
    add(el: HTMLElement, shift: number) {
      const item: Entry = { el, shift, anim: null, held: false, gone: false };
      items.add(item);
      scrolled();
      return {
        /** The finger takes this title: it stops right where it is. The other titles go on. */
        grab() {
          const now = at(item);
          item.held = true;
          text(item).style.transform = `translateX(${now}px)`;
          item.anim?.cancel();
          item.anim = null;
        },
        /** The finger lets go: this title goes on from here. */
        release() {
          if (!item.held) return;
          item.held = false;
          item.wake?.();
        },
        remove() {
          item.gone = true;
          item.anim?.cancel();
          item.wake?.();
          items.delete(item);
        },
      };
    },
  };
})();

/**
 * One line, never "…": a long title fades at the edge, takes part in the drag hint (see `marquee`)
 * and can be dragged left and right with a finger. Up and down still scrolls the page, and a drag
 * never opens the song details; a plain tap still does.
 */
export function MarqueeTitle({ children, className }: { children: string; className?: string }) {useLang();
  const box = useRef<HTMLSpanElement>(null);
  const [shift, setShift] = useState(0);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const inner = el.firstElementChild as HTMLElement | null;
      // The text needs more room than the line has (its 18 px end space, which clears the fade, not counted).
      setShift(inner && inner.scrollWidth - 18 > el.clientWidth ? inner.scrollWidth - el.clientWidth : 0);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [children]);
  useEffect(() => {
    const el = box.current;
    const text = el?.firstElementChild as HTMLElement | null;
    if (!el || !text || shift <= 0) return;
    const turn = marquee.add(el, shift);
    let start: { x: number; y: number; from: number } | null = null;
    let dragging = false;
    let dragged = false;
    const offset = () => {
      const m = new DOMMatrixReadOnly(getComputedStyle(text).transform);
      return m.m41;
    };
    const down = (e: PointerEvent) => {
      start = { x: e.clientX, y: e.clientY, from: offset() };
      dragging = false;
      dragged = false;
    };
    const move = (e: PointerEvent) => {
      if (!start) return;
      const dx = e.clientX - start.x;
      if (!dragging) {
        if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(e.clientY - start.y)) return;
        dragging = true;
        dragged = true;
        turn.grab();
        start.from = offset() - dx; // from where the moving title is now, so it does not jump
        el.setPointerCapture(e.pointerId);
      }
      const rtl = getComputedStyle(el).direction === "rtl";
      text.style.transform = `translateX(${rtl ? Math.min(shift, Math.max(0, start.from + dx)) : Math.max(-shift, Math.min(0, start.from + dx))}px)`;
    };
    const up = () => {
      start = null;
      dragging = false;
      turn.release();
    };
    // A drag is not a tap: keep the song details closed.
    const click = (e: MouseEvent) => {
      if (dragged) {
        e.preventDefault();
        e.stopPropagation();
        dragged = false;
      }
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("click", click, true);
    return () => {
      turn.remove();
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("click", click, true);
    };
  }, [shift]);
  return (
    <span ref={box} title={children} dir="auto" className={cn("block overflow-hidden whitespace-nowrap rtl:text-right", shift > 0 && "kp-marquee touch-pan-y", className)}>
      <span className="inline-block pe-[18px]">{children}</span>
    </span>
  );
}

function SongTile({ song, order, current = false, playsAt = null, history = false }: { song: Song; order: number; current?: boolean; playsAt?: number | null; history?: boolean }) {
  useLang();
  const { requestIsNew, requests } = usePlayer();
  // Room for the host's ⋮ only when it shows; guests get the full width for the title.
  const host = Boolean(useHostPin()) && Boolean(song.admin);
  const yours = song.tag === "Your Request";
  const played = song.tag === "Played";
  const auto = song.tag === "Auto";
  const pub = Boolean(song.fromPublic) && !history;
  // The newest request is the one that just came in: the page scrolls to it and its pill is solid blue.
  const newest = yours && song.reqNumber === requests.length;
  const status: Song["tag"] = yours && newest && requestIsNew ? "New request" : song.tag;
  // Paused: the top song is waiting, so it says Paused, never Playing.
  // Your own waiting song says "Added", the same as everyone's; the pink card and "Your song plays" show it is yours.
  const label = song.paused ? tr("tag.paused") : yours ? tr("tag.added") : tr(TAG_TEXT[song.tag]);
  // The time on the right: when it was played (or asked for), or the estimated start for what is still to come.
  const time = song.playedAt ?? (!yours && !current && playsAt !== null ? <Countdown at={playsAt} /> : null);
  const showExtras = yours && !history;
  return (
    <li data-your-request={newest && !history ? "" : undefined} data-request={song.uid} data-plays-at={playsAt ?? undefined} className="flex items-start gap-2">
      {/* The number, like a step: an outlined blue circle with a blue number. The row playing now (and History) gets a filled blue circle with a white number. StepperList joins the circles with a line. */}
      <span data-step data-tone={pub ? "public" : undefined} className={cn("relative z-10 mt-7 grid size-6 shrink-0 place-items-center rounded-full border-2 text-[11px] leading-none font-semibold tabular-nums", pub ? "border-[#c2416e]" : "border-accent", history || current ? (pub ? "bg-[#c2416e] text-white" : "bg-accent text-white") : pub ? "bg-white text-[#c2416e]" : "bg-white text-accent")}>
        {order + 1}
      </span>
      <div className={cn("card relative flex min-w-0 flex-1 flex-col gap-3 p-3", current && (pub ? "bg-[#c2416e]! text-white" : "bg-accent! text-white"), !current && pub && "bg-[#f7c1d3]!", auto && "bg-[#bfd0f3]!")}>
      {song.admin && <SongMenu kind={song.admin.kind} id={song.admin.id} title={song.title} onDark={current} />}
      {/* YouTube's own "Up next" layout: the wide video picture on the left, the title (up to 2 lines) and channel beside it. Tapping it opens the song's details. */}
      <BottomSheetTile photo label={`${song.title}. Opens the song details`} className="flex w-full cursor-pointer items-start gap-3 text-start" sheet={<SongDetails song={song} playsAt={playsAt} label={label} status={status} actions={showExtras} />}>
        <VideoThumb cover={song.cover} seconds={song.seconds} progress={current ? song.progress : undefined} dim={auto} />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <MarqueeTitle className={cn("text-[15px] leading-5 font-semibold", host && "mr-7 rtl:mr-0 rtl:ml-7", current && "text-white")}>{song.title}</MarqueeTitle>
          <span className={cn("block truncate text-[13px] leading-4", current ? (pub ? "text-white" : "text-white/75") : pub || auto ? "text-[#4a4a4a]" : "text-muted")}>{song.artist}</span>
          <span className="mt-0.5 flex items-center justify-between gap-2">
            {/* The status as a pill: Playing and a new request stand out, the rest are quieter. */}
            <span className={cn("flex min-w-0 items-center gap-1.5 truncate rounded-full px-2 py-0.5 text-[11px] leading-4 font-semibold tracking-[0.04em] uppercase", PILL_STYLE[status], current && pub && "text-[#993556]!", !current && pub && "bg-white!")}>
              {label}
            </span>
            {time !== null && <span className={cn("shrink-0 text-[13px] leading-4 tabular-nums", current ? "text-white/75" : pub || auto ? "text-[#4a4a4a]" : "text-muted")}>{time}</span>}
            {/* The song playing now: the moving bars at the bottom right, where waiting songs show their time (they stop while the room is paused). */}
            {current && !song.paused && <span className="shrink-0 text-white"><MiniBars /></span>}
          </span>
        </span>
      </BottomSheetTile>
      {/* The voice message lives in the song's sheet and in its own button, not on the card. */}
      {showExtras && <SongActions song={song} playsAt={playsAt} />}
      </div>
    </li>
  );
}

/** Your song's actions in one row that scrolls sideways: move up (with the timer), your voice message (add one, or see and
 * change the one you added), support us. All three are the Kinsppl secondary button (the lit pill, as on kinsppl.com), the same width. Shown on the card and again
 * in the song's sheet. */
const ACTION = "filter-pill lit-pill h-10 w-[156px] shrink-0 cursor-pointer gap-1.5 px-3 text-[15px] font-semibold whitespace-nowrap text-ink";

function SongActions({ song, playsAt, inSheet = false }: { song: Song; playsAt: number | null; inSheet?: boolean }) {
  useLang();
  const { priority, setPriority } = usePlayer();
  // Your message: the words waiting for the check, or the ones already checked.
  const voice = (song.voiceText || song.note || "").trim();
  return (
        <div className="no-scrollbar -mx-3 flex gap-2 overflow-x-auto overscroll-x-contain px-3 py-1">
        {(priority ? (
          // Moved up: this button moves the song back down. That is free, no banners needed.
          <button type="button" onClick={() => setPriority(false)} className={ACTION}>
            {/* The up arrow turned upside down: it points down. */}
            <ArrowUpFilled className="size-4 shrink-0 rotate-180" />
            <T k="mine.moveDown" />
          </button>
        ) : song.moveUp && song.onMoveUp ? (
          song.moveUp.moved ? (
            <span className={cn(ACTION, "cursor-default")}>
              <ArrowUpFilled className="size-4 shrink-0" />
              <T k="mine.movedUp" />
            </span>
          ) : (
            // Live: one bottom sheet step, free once a day when signed in, otherwise $1.
            <BottomSheetTile label={tr("mine.moveUp")} className={ACTION} sheet={<MoveUpSheet title={song.title} signedIn={song.moveUp.signedIn} freeLeft={song.moveUp.freeLeft} onMove={song.onMoveUp} onPay={song.moveUp.onPay} onSignUp={song.moveUp.onSignUp} />}>
              <ArrowUpFilled className="size-4 shrink-0" />
              <MoveUpCombo playsAt={playsAt} />
            </BottomSheetTile>
          )
        ) : (
          // Opens a bottom sheet: watch the partner banners to unlock moving your song up.
          <BottomSheetTile
            label="Move your song further up. Opens a list of partner banners to unlock priority"
            className={ACTION}
            sheet={<PrioritySheetContent onUnlock={() => (song.onMoveUp ? void song.onMoveUp() : setPriority(true))} />}
          >
            <ArrowUpFilled className="size-4 shrink-0" />
            <MoveUpCombo playsAt={playsAt} />
          </BottomSheetTile>
        ))}
        {/* Your voice message, while the song still waits: none yet, add one; added, its words slide inside the pill, and a tap changes it. */}
        {song.moveUp && song.uid && (
          <BottomSheetTile
            label={voice ? `${tr("vm.editTitle")}: ${voice}` : tr("vm.addLater")}
            className={cn(ACTION, voice && "justify-start")}
            sheet={<LateVoiceSheet requestId={song.uid} title={song.title} initial={voice} check={song.voiceStatus} />}
          >
            <Volume2 className="size-4 shrink-0" aria-hidden />
            {voice ? <MarqueeTitle className="min-w-0 flex-1 text-start font-medium">{`“${voice}”`}</MarqueeTitle> : <T k="vm.short" />}
          </BottomSheetTile>
        )}
          {/* In the song's sheet, Support us is the big button at the bottom instead. */}
          {!inSheet && (
          <button type="button" onClick={() => window.dispatchEvent(new Event("kinsmusic:open-founder"))} className={ACTION}>
            <Heart className="size-4 shrink-0" aria-hidden />
            <T k="top.supportUs" />
          </button>
          )}
        </div>
  );
}

/** Groups tiles by day, in order. */
function groupByDay<T extends { song: Song }>(items: T[]): { day: number; items: T[] }[] {
  const groups: { day: number; items: T[] }[] = [];
  for (const item of items) {
    const day = item.song.day ?? 0;
    const last = groups[groups.length - 1];
    if (last && last.day === day) last.items.push(item);
    else groups.push({ day, items: [item] });
  }
  return groups;
}

/** The queue as tiles, grouped by day: what is on today, then Yesterday, then the other dates. */
export function UpNext() {useLang();
 const mode=useMode();
 if(mode==="mine")return <MyQueue/>;
 if(liveConfigured)return <LiveUpNext/>;
 return <PreviewUpNext/>;
}
function ExtrasNotices(){useLang();const {notices}=useNotices();return <>{notices.length>0&&<section className="flex flex-col gap-2" aria-label="Your extras that didn't go ahead"><h2 className="text-xl font-semibold"><T k="mine.notAhead" /></h2>{notices.map(n=>{const t=noticeText(n);return <div key={n.id} className="kp-card flex flex-col gap-1.5"><div className="flex items-center justify-between gap-2"><span className="min-w-0 truncate text-[15px] leading-5 font-semibold text-ink">{n.title||"Your song"}</span><span className="kp-tag ok shrink-0"><T k="mine.notCharged" /></span></div><p className="text-[13px] leading-[18px] text-muted">{t.title}. {noticeMoney(n)}</p></div>;})}</section>}</>;}
/**
 * My queue: the person's own queue, away from the show. Guests see why to sign up (their own queue first, it is why they tapped)
 * and Get started; signed in, their queue: search adds songs to it.
 */
function MyQueue(){useLang();const agreed=useConsent();const {token,signIn}=useGuestAccount();const signedIn=liveConfigured&&Boolean(token);
 if(!signedIn)return <section aria-label={tr("mode.mine")} className="kp-card kp-fade-in flex flex-col gap-3">
  <h3 className="text-[20px] leading-[26px] font-semibold text-ink"><T k="mine.makeOwn"/></h3>
  <div className="flex flex-col gap-2">
   <p className="text-[13px] leading-[18px] text-muted"><T k="mine.signupHead"/></p>
   {(["mine.instant","mine.moveOwn"] as const).map(k=><p key={k} className="flex items-center gap-2 text-[15px] leading-5 text-ink"><Check className="size-4 shrink-0 text-accent" strokeWidth={2.5} aria-hidden/>{tr(k)}</p>)}
   <p className="text-[13px] leading-[18px] text-muted"><T k="mine.adNote"/></p>
  </div>
  <RingButton onClick={()=>{if(liveConfigured)signIn();}} className="mt-1 h-[54px]! w-full cursor-pointer text-[17px] font-semibold text-ink"><T k="top.getStarted"/></RingButton>
 </section>;
 // The songs' pictures come from YouTube: blurred until the guest agrees, like the live queue.
 if(agreed===false)return <LockedUpNext/>;
 return <MyQueueList/>;}
function LiveUpNext(){useLang();const agreed=useConsent();if(agreed===false)return <LockedUpNext/>;return <LiveUpNextOpen/>;}
/** Before the guest agrees: the same playlist layout, with only the YouTube parts (song pictures,
 * names, channels) as blurred placeholders. The add-a-song tile stays as it is. Tapping it, the search bar or any
 * blurred song opens the welcome sheet again, so no banner is needed. */
function LockedUpNext() {
  useLang();
  const placeholder = (i: number) => (
    <li key={i} aria-hidden onClick={() => askForConsent()} className="flex cursor-pointer items-start gap-2">
      <span data-step className="relative z-10 mt-7 grid size-6 shrink-0 place-items-center rounded-full border-2 border-accent bg-white text-[11px] leading-none font-semibold text-accent tabular-nums">{i + 1}</span>
      <div className="card flex min-w-0 flex-1 items-start gap-3 p-3 active:opacity-70">
        <div className="aspect-video w-[120px] shrink-0 rounded-lg bg-accent-soft blur-[3px]" />
        <div className="flex flex-1 flex-col gap-2 pt-1 blur-[3px]">
          <div className="h-3.5 w-4/5 rounded bg-black/15" />
          <div className="h-3 w-1/2 rounded bg-black/10" />
          <div className="h-4 w-16 rounded-full bg-accent-soft" />
        </div>
      </div>
    </li>
  );
  return (
    <section className="flex flex-col gap-3.5" aria-label={tr("queue.label")}>
      <h3 className="-mb-1 text-[13px] leading-[18px] font-semibold tracking-[0.06em] text-muted uppercase"><T k="queue.upNext" /></h3>
      <StepperList>
        {placeholder(0)}
        {placeholder(1)}
        <AddSongTile />
        {placeholder(2)}
        {placeholder(3)}
      </StepperList>
    </section>
  );
}
/** The live queue. The rail counts 1, 2, 3, 4 with the ad spot as one of the rows, and a filled line grows from number 1 to number 2 as the playing row plays (it stops while the room is paused). */
/**
 * The queue while it loads. Only what comes from the server is a grey ghost: each song's picture, title and channel.
 * What never changes stays real: the numbers 1 to 4, the dotted line between them, the white tiles and their ⋮.
 * The light starts on row 1 and each row starts 0.15 s later, so it runs down the list.
 */
function QueueGhost() {
  useLang();
  const widths = [["92%", "58%"], ["78%", "48%"], ["86%", "54%"], ["70%", "44%"]];
  return (
    <div role="status" aria-label={tr("queue.loading")}>
      <StepperList>
        {widths.map(([title, channel], i) => (
          <li key={i} aria-hidden className="flex items-start gap-2" style={{ "--d": `${i * 0.15}s` } as CSSProperties}>
            <span data-step className="relative z-10 mt-7 grid size-6 shrink-0 place-items-center rounded-full border-2 border-accent bg-white text-[11px] leading-none font-semibold text-accent tabular-nums">{i + 1}</span>
            <div className="card relative flex min-w-0 flex-1 gap-3 p-3">
              <span className="absolute top-1.5 end-1.5 grid size-8 place-items-center text-muted"><EllipsisVertical className="size-5" /></span>
              <span className="kp-ghost aspect-video w-[112px] shrink-0 rounded-lg!" />
              {/* As tall as a real tile's text (title, channel and the pill row), so nothing moves when the songs arrive. */}
              <span className="me-7 flex min-h-[66px] min-w-0 flex-1 flex-col gap-2 pt-1">
                <span className="kp-ghost h-3.5" style={{ width: title }} />
                <span className="kp-ghost h-[11px]" style={{ width: channel }} />
              </span>
            </div>
          </li>
        ))}
      </StepperList>
    </div>
  );
}

function LiveUpNextOpen(){
  useLang();const {queue,error}=useLiveQueue();/* Fade the songs in only if this tile opened before they had loaded. */const [loadedLate]=useState(()=>!queue);const {now:clockNow}=usePlayer();const {now:tickNow}=useTick();const pausedAt=queue?.playback?.paused_at?Date.parse(queue.playback.paused_at):null;const now=pausedAt??clockNow;const {mine,voices,moved,moveUp,payMoveUp,moveUpLeft,signedIn,signIn}=useMyRequests();const songs=queue?.songs||[];const ordered=[...[...songs].sort((a,b)=>Number(b.status==="playing")-Number(a.status==="playing")),...(queue?.defaults||[]).map(d=>({...d,started_at:null,public_note:null}))];/* The voice ad plays after every 2 songs: put the tile where it will play, and count its 16 seconds in the start times. */const adNow=ordered[0]?.status==="playing"&&!ordered[0]?.video_id;const sinceAd=Math.min(2,queue?.songs_since_ad??0);const hasCurrent=ordered[0]?.status==="playing";const adAt=adNow?-1:Math.min(ordered.length,(hasCurrent?1:0)+Math.max(0,2-sinceAd));const starts:Record<string,number>={};{let t:number|null=null;for(const [i,x] of ordered.entries()){if(i===adAt&&t!==null)t+=16000;if(x.status==="playing"){t=(x.started_at?Date.parse(x.started_at):(now??0))+(x.duration_seconds||0)*1000;continue;}if(t!==null){starts[x.id]=t;t+=(x.duration_seconds||0)*1000;}}}return <section className="flex flex-col gap-3.5" aria-label={tr("queue.label")}>{/* No check on page load: the move up sheet runs it only when a guest taps. */}<ExtrasNotices/><LiveAddedSnack/><div className="-mb-1 flex items-center justify-between"><h3 className="text-[13px] leading-[18px] font-semibold tracking-[0.06em] text-muted uppercase"><T k="queue.upNext" />{ordered.length>0&&<span className="font-medium tracking-normal normal-case"> · {ordered.length===1?tr("queue.count1"):tr("queue.count",{n:ordered.length})}</span>}</h3><BottomSheetTile label={tr("queue.history")} className="filter-pill lit-pill h-8 cursor-pointer px-3.5 text-[13px] font-semibold text-ink" sheet={<HistoryContent/>}><T k="queue.history" /></BottomSheetTile></div>{error?<p role="status">{error}</p>:!queue?<QueueGhost/>:!ordered.length?<p><T k="queue.empty" /></p>:<StepperList className={loadedLate?"kp-fade-in":undefined} progress={hasCurrent&&ordered[0]?.started_at&&tickNow?Math.max(0,((pausedAt??serverNow())-Date.parse(ordered[0].started_at))/((adNow?16:ordered[0].duration_seconds||0)*1000||Infinity)):undefined}>{ordered.map((s,i)=>i===0&&adNow?<AddSongTile key={s.id} now number={1} paused={Boolean(pausedAt)}/>:<Fragment key={s.id}>{i===adAt&&<AddSongTile number={adAt+1}/>}<SongTile key={s.id} song={{uid:s.id,progress:s.status==="playing"&&s.started_at&&now&&s.duration_seconds?(now-Date.parse(s.started_at))/(s.duration_seconds*1000):undefined,videoId:s.video_id||undefined,title:s.title,artist:s.channel_title,cover:s.thumbnail_url||"/preview/kinspeople-k.png",seconds:s.duration_seconds||0,paused:Boolean(pausedAt)&&s.status==="playing",fromPublic:Boolean(s.video_id)&&s.status!=="default"&&!(s as {is_default?:boolean}).is_default,tag:s.status==="playing"?"Playing":s.status==="default"?"Auto":mine.includes(s.id)?"Your Request":"Requested",reqNumber:mine.includes(s.id)?mine.indexOf(s.id)+1:undefined,onMoveUp:mine.includes(s.id)&&s.status!=="playing"?(check?:string)=>moveUp(s.id,undefined,check):undefined,moveUp:mine.includes(s.id)&&s.status!=="playing"?{signedIn,freeLeft:moveUpLeft,moved:moved.includes(s.id),onPay:(check?:string)=>payMoveUp(s.id,check),onSignUp:signIn}:undefined,voiceStatus:mine.includes(s.id)&&voices[s.id]?(s.public_note?"approved":"review"):undefined,voiceText:voices[s.id],note:s.public_note||undefined,admin:{kind:s.status==="playing"?"playing":s.status==="default"?"auto":"request",id:s.id}}} order={adAt>=0&&i>=adAt?i+1:i} current={s.status==="playing"} playsAt={pausedAt?null:starts[s.id]??null}/></Fragment>)}{adAt===ordered.length&&<AddSongTile/>}</StepperList>}</section>}
function PreviewUpNext() {
  useLang();
  const { index, now, requests, priority, requestEvent } = usePlayer();
  const { elapsed } = useTick();
  // When a request is sent: the new tile waits a moment (the snackbar shows first), then the page scrolls to it and it slides in.
  useEffect(() => {
    if (requestEvent === 0) return;
    const tile = document.querySelector<HTMLElement>("[data-your-request]");
    if (!tile) return;
    tile.style.opacity = "0";
    const timer = window.setTimeout(() => {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      tile.style.opacity = "";
      tile.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
      if (!reduced) {
        tile.animate(
          [
            { opacity: 0, transform: "translateY(-18px) scale(0.96)" },
            { opacity: 1, transform: "translateY(0) scale(1)" },
          ],
          { duration: 520, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
        );
      }
    }, 650);
    return () => {
      window.clearTimeout(timer);
      tile.style.opacity = "";
    };
  }, [requestEvent]);
  // Your requests: the sample entry in the queue stands for all of them, one tile each, numbered #1, #2 and so on.
  const expanded = ALL_SONGS.flatMap((song): Song[] =>
    song.tag === "Your Request"
      ? requests.map((request, i) => ({ ...song, title: request.title, artist: request.artist, note: request.note.trim() || undefined, reqNumber: i + 1, uid: `your-${i}` }))
      : [song],
  );
  // With priority, your requests move up to sit right after the song that is playing.
  const ordered = priority ? moveYoursUp(expanded) : expanded;
  // Estimated start of each of today's songs: the live one is on now; the next ones follow when the songs before them end.
  const startsAt = ordered.map((_, order) => {
    if (now === null) return null;
    let wait = order === 0 ? 0 : QUEUE[index].seconds - elapsed;
    for (let k = 1; k < order; k++) wait += ordered[k].seconds;
    return now + wait * 1000;
  });
  const groups = groupByDay(ordered.filter((song) => (song.day ?? 0) === 0).map((song, order) => ({ song, order })));
  return (
    <section className="flex flex-col gap-3.5" aria-label={tr("queue.label")}>
      {groups.map((group) => (
        <div key={group.day} className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-[22px] leading-7 font-semibold tracking-[-0.02em] text-ink md:text-[26px] md:leading-8">{dayLabel(group.day, now, true)}</h3>
          </div>
          <StepperList progress={elapsed / QUEUE[index].seconds}>
            {group.items.map(({ song, order }) => (
              <SongTile key={song.uid ?? song.title} song={song} order={order} current={order === 0} playsAt={startsAt[order] ?? null} />
            ))}
          </StepperList>
        </div>
      ))}
    </section>
  );
}
