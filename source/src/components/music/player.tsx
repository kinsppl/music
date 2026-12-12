"use client";

import Image from "next/image";
import {liveConfigured,useLiveQueue} from "./live-api";
import { History } from "lucide-react"; // no design-system icon for a clock with an arrow yet
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUpFilled, PauseFilled, PlayFilled } from "@/components/icons";
import { BottomSheetTile } from "@/components/music/bottom-sheet";
import { PrioritySheetContent } from "@/components/music/priority-sheet";
import { cn } from "@/lib/format";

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
  /** What the person who asked for it wrote, shown on the tile. */
  note?: string;
  /** A key that is different for every tile (needed when your requests share one entry). */
  uid?: string;
  /** For your requests: 1 for the first, 2 for the second, and so on. */
  reqNumber?: number;
};

/** A song you asked for: the song and the note you wrote. */
export type SongRequest = { title: string; artist: string; note: string };

/** The request that is there at the start, so the queue shows how a request and its note look. */
const SAMPLE_REQUEST: SongRequest = { title: "Golden Hour", artist: "JVKE", note: "For my mom, she loves this one" };

/** Sample queue. Covers are existing pictures in public/preview. */
const QUEUE: Song[] = [
  { title: "YAHWEH ELOHIM", artist: "The Hebrew Worship Zone - Topic", cover: "/music/preview/dove.png", seconds: 187, tag: "Playing" },
  { title: "Blinding Lights", artist: "The Weeknd", cover: "/music/preview/bluejesus-icon.jpg", seconds: 200, tag: "Requested", note: "Happy birthday to my brother!" },
  { title: "Golden Hour", artist: "JVKE", cover: "/music/preview/kinspeople-k.png", seconds: 209, tag: "Your Request" },
  // Auto: worship songs that play by themselves when nobody has asked for something else. Shown as blue tiles.
  { title: "Reckless Love", artist: "Cory Asbury", cover: "/music/preview/dove.png", seconds: 330, tag: "Auto" },
  { title: "How Great Is Our God", artist: "Chris Tomlin", cover: "/music/preview/kinspeople-k.png", seconds: 258, tag: "Auto" },
];

/** Songs already played, from earlier days: shown under Yesterday and then the other dates. Sample songs. */
const MORE_SONGS: Song[] = [
  { title: "Way Maker", artist: "Sinach", cover: "/music/preview/dove.png", seconds: 330, tag: "Played", day: 1, playedAt: "9:12pm" },
  { title: "Oceans (Where Feet May Fail)", artist: "Hillsong UNITED", cover: "/music/preview/bluejesus-icon.jpg", seconds: 520, tag: "Played", day: 1, playedAt: "8:41pm", note: "Sang this at my grandmother's service last spring. Thank you for playing it for her tonight." },
  { title: "Good Good Father", artist: "Chris Tomlin", cover: "/music/preview/kinspeople-k.png", seconds: 280, tag: "Played", day: 1, playedAt: "8:15pm", note: "For my dad" },
  { title: "Goodness of God", artist: "Bethel Music", cover: "/music/preview/dove.png", seconds: 300, tag: "Played", day: 2, playedAt: "9:05pm" },
  { title: "What a Beautiful Name", artist: "Hillsong Worship", cover: "/music/preview/bluejesus-icon.jpg", seconds: 345, tag: "Played", day: 2, playedAt: "8:30pm", note: "Dedicated to everyone who showed up tonight. You make this neighbourhood feel like home." },
  { title: "Graves Into Gardens", artist: "Elevation Worship", cover: "/music/preview/kinspeople-k.png", seconds: 400, tag: "Played", day: 4, playedAt: "8:50pm", note: "For my sister" },
];
const ALL_SONGS = [...QUEUE, ...MORE_SONGS];

/** How each status pill looks. */
const PILL_STYLE: Record<Song["tag"], string> = {
  Playing: "bg-white text-accent",
  "Your Request": "bg-accent-soft text-accent",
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

const BARS = 28;
/** How many thin bars make up the progress wave on the player. */
const WAVE_BARS = 40;

/**
 * Plays the queue like a live stream: it starts by itself, plays the first song on
 * a loop, and the sound bars dance. There is no sound yet and no
 * controls: nobody can pause or skip a live show.
 */
export function PlayerProvider({ children }: { children: ReactNode }) {
  const [position, setPosition] = useState({ index: 0, elapsed: 0 });
  // The time on the viewer's own clock. Empty until the page has loaded so the server and the browser never disagree.
  const [now, setNow] = useState<number | null>(null);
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
    showSnack(next ? "Song moved up" : "Song moved down");
  };
  const [requests, setRequests] = useState<SongRequest[]>([SAMPLE_REQUEST]);
  const [level, setLevel] = useState<number[]>(() => Array.from({ length: BARS }, () => 0.35));

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setInterval(() => {
      setNow(Date.now());
      setPosition((now) => {
        const elapsed = now.elapsed + 0.18;
        // Song finished: it starts again, so the card always shows the real song until the queue has real songs too.
        return elapsed >= QUEUE[now.index].seconds ? { ...now, elapsed: 0 } : { ...now, elapsed };
      });
      if (!reduced) setLevel(Array.from({ length: BARS }, (_, i) => 0.2 + Math.random() * 0.8 * (1 - Math.abs(i - BARS / 2) / (BARS * 0.9))));
    }, 180);
    return () => window.clearInterval(timer);
  }, []);

  // Asking for a new song adds a tile after your others, and priority starts again from the normal place in the queue.
  const setRequest = (next: SongRequest) => {
    setRequests((list) => [...list, next]);
    setPriorityRaw(false);
    setRequestIsNew(true);
    setRequestEvent((count) => count + 1);
    setHistory((list) => [{ ...next, at: Date.now() }, ...list]);
    showSnack("Song requested");
  };

  return <PlayerContext.Provider value={{ index: position.index, elapsed: position.elapsed, level, now, requests, setRequest, priority, setPriority, requestIsNew, requestEvent, history }}>
      {children}
      {snack && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(96px+env(safe-area-inset-bottom))] z-50 flex justify-center px-4">
          <p role="status" className="rounded-full bg-ink px-5 py-3 text-[15px] leading-5 font-medium text-white shadow-[0_8px_24px_rgb(0_0_0/0.28)]">
            {snack}
          </p>
        </div>
      )}
    </PlayerContext.Provider>;
}

/** The Live pill: the same dark liquid glass pill the Kinspeople cards use over photos. Put it in a corner of the card. */
export function LivePill({ className, venue }: { className?: string; venue: string }) {
  return liveConfigured?<LiveVenue className={className} venue={venue}/>:<PreviewLivePill className={className} venue={venue}/>;
}
function LiveVenue({className,venue}:{className?:string;venue:string}){const {queue}=useLiveQueue();return <PreviewLivePill className={className} venue={queue?.session.venue||venue} live={Boolean(queue)}/>;}
function PreviewLivePill({ className, venue, live=true }: { className?: string; venue: string; live?:boolean }) {
  return (
    <span
      className={cn(
        "liquid-glass-clear bg-[rgb(0_0_0/0.3)]! [background-image:linear-gradient(180deg,rgb(255_255_255/0.16),rgb(255_255_255/0.02)_50%,rgb(255_255_255/0.08))]! border-white/40! shadow-[inset_0_0.5px_0.5px_rgb(255_255_255/0.55),0_2px_8px_rgb(0_0_0/0.18)]! flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] leading-[18px] font-medium text-white",
        className,
      )}
    >
      <span aria-hidden className="block size-3 shrink-0 rounded-full border-2 border-white bg-[#5b8cff] shadow-[0_0_8px_rgb(127_168_255/0.9)]" />
      {live?"Live":"Offline"} @ {venue}
    </span>
  );
}

/** The song name and dancing sound bars. Sits on the picture card, over its dark fade. */
export function PlayerControls() {
  if(liveConfigured) return <LiveControls/>;
  return <PreviewControls/>;
}
function LiveControls(){const {queue,error}=useLiveQueue();const {now,level}=usePlayer();const song=queue?.songs.find(s=>s.id===queue.playback?.current_request_id);if(!song)return <div className="w-full text-left"><p className="text-sm text-white/75">{error?"Unavailable":"Waiting for requests"}</p><p className="text-lg font-semibold">Kinsmusic</p></div>;const seconds=Math.max(1,song.duration_seconds||1);const playing=queue?.playback?.status==="playing";const elapsed=playing&&now&&song.started_at?Math.min(seconds,Math.max(0,(now-Date.parse(song.started_at))/1000)):0;return <ControlsView song={{title:song.title,artist:song.channel_title,seconds,cover:"",tag:"Playing"}} elapsed={elapsed} level={playing?level:Array(28).fill(0.35)} label={playing?"Playing now":queue?.playback?.status}/>;}
function PreviewControls(){const {index,elapsed,level}=usePlayer();return <ControlsView song={QUEUE[index]} elapsed={elapsed} level={level}/>;}
function ControlsView({song,elapsed,level,label}:{song:Song;elapsed:number;level:number[];label?:string}) {
  // A sound shape of its own for each song.
  const shapes = waveShape(song.title, WAVE_BARS);
  // In the last 10 seconds the next song is almost up: the whole wave fills and pulses.
  const almostUp = song.seconds - elapsed <= 10;
  return (
    <div className="flex w-full flex-col gap-3 text-left">
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-[11px] leading-4 font-semibold tracking-[0.08em] text-white/70 uppercase">
            <PlayFilled className="size-3 shrink-0" />
            {label ?? (almostUp ? "Next song almost up" : "Playing now")}
          </p>
          <p className="truncate text-[18px] leading-6 font-semibold">{song.title}</p>
          <p className="truncate text-[14px] leading-5 text-white/75">{song.artist}</p>
        </div>
      </div>
      <div className="flex items-center gap-2.5 text-[12px] leading-4 text-white/85 tabular-nums">
        <span className="w-10">
          {mmss(elapsed)}
        </span>
        <div
          className={cn("flex h-8 flex-1 items-center gap-[2px]", almostUp && "animate-pulse")}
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
            const height = played ? shape * (0.55 + 0.45 * level[i % level.length]) : shape * 0.7;
            return (
              <span
                key={i}
                className={cn("flex-1 rounded-full transition-[height] duration-200 ease-out", played ? "bg-white" : "bg-white/35")}
                style={{ height: `${Math.round(height * 100)}%` }}
              />
            );
          })}
        </div>
        <span className="w-10 text-right">
          {mmss(song.seconds)}
        </span>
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
function CommentPlayer({ note }: { note: string }) {
  const seconds = commentSeconds(note);
  const { played, toggle } = useSpeech(note, seconds);
  const shape = waveShape(note, 6);
  const playing = played !== null;
  return (
    <div className="ml-[68px] flex items-center gap-3 rounded-xl bg-accent-tint px-2.5 py-2">
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? "Stop the comment" : "Play the comment"}
        className="lit-pill grid size-8 shrink-0 cursor-pointer place-items-center rounded-full active:scale-95"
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
          const height = 100 * shape[bar] * (playing ? 0.65 + 0.35 * Math.sin((played ?? 0) * 8 + bar * 1.3) : 1);
          return <span key={bar} className={cn("flex-1 rounded-full transition-[height] duration-100", playing ? "bg-accent" : "bg-accent/40")} style={{ height: `${Math.round(height)}%` }} />;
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
  if (day === 0) return queue ? "Song Queue" : "Today";
  if (day === 1) return "Yesterday";
  if (now === null) return "Earlier";
  return new Date(now - day * 86_400_000).toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric" });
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
function StepperList({ children, solid = false, progress }: { children: ReactNode; solid?: boolean; progress?: number }) {
  const list = useRef<HTMLUListElement>(null);
  const [line, setLine] = useState<{ top: number; height: number; firstGap: number } | null>(null);
  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    // Measure where the first and last circles are, whenever the list changes size.
    const observer = new ResizeObserver(() => {
      const circles = el.querySelectorAll<HTMLElement>("[data-step]");
      if (circles.length < 2) return setLine(null);
      const base = el.getBoundingClientRect().top;
      const top = circles[0].getBoundingClientRect().top - base + 12;
      const bottom = circles[circles.length - 1].getBoundingClientRect().top - base + 12;
      setLine({ top, height: bottom - top, firstGap: circles[1].getBoundingClientRect().top - circles[0].getBoundingClientRect().top });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <ul ref={list} className="relative flex flex-col gap-2.5">
      {line && (
        <svg aria-hidden className="pointer-events-none absolute left-[11px] overflow-visible text-accent/55" width="2" height={line.height} style={{ top: line.top }}>
          <line x1="1" y1="0" x2="1" y2={line.height} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeDasharray={solid ? undefined : "0.01 7"} />
          {/* Progress: a filled line from number 1 towards number 2, as far as the song that is playing has got. */}
          {progress !== undefined && progress > 0 && (
            <line x1="1" y1="0" x2="1" y2={line.firstGap * Math.min(1, progress)} className="text-accent" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          )}
        </svg>
      )}
      {children}
    </ul>
  );
}

/**
 * One song as a tile. The queue and the History sheet both use it, so they look the same:
 * a small number, the cover, the title, a status pill, the time, the comment player and,
 * for your own requests in the queue, the estimated play time and the move up or down button.
 * The line joining the numbers is drawn by StepperList, around the tiles.
 */
function SongTile({ song, order, current = false, playsAt = null, history = false }: { song: Song; order: number; current?: boolean; playsAt?: number | null; history?: boolean }) {
  const { level, now, priority, setPriority, requestIsNew, requests } = usePlayer();
  const yours = song.tag === "Your Request";
  const played = song.tag === "Played";
  const auto = song.tag === "Auto";
  // The newest request is the one that just came in: the page scrolls to it and its pill is solid blue.
  const newest = yours && song.reqNumber === requests.length;
  const status: Song["tag"] = yours && newest && requestIsNew ? "New request" : song.tag;
  const label = yours ? `Your Request #${song.reqNumber}` : song.tag;
  // The time on the right: when it was played (or asked for), or the estimated start for what is still to come.
  const time = song.playedAt ?? (!yours && playsAt !== null ? `~ ${clock(playsAt)}` : null);
  const showExtras = yours && !history;
  return (
    <li data-your-request={newest && !history ? "" : undefined} className="flex items-start gap-2">
      {/* The number, like a step: an outlined blue circle with a blue number (a filled blue circle with a white number in the History sheet). StepperList joins the circles with a line. */}
      <span data-step className={cn("relative z-10 mt-7 grid size-6 shrink-0 place-items-center rounded-full border-2 border-accent text-[11px] leading-none font-semibold tabular-nums", history ? "bg-accent text-white" : "bg-white text-accent")}>
        {order + 1}
      </span>
      <div className={cn("card flex min-w-0 flex-1 flex-col gap-3 p-3", current && "bg-accent! text-white", auto && "bg-accent-soft!")}>
      <div className="flex items-center gap-3">
        <span className="relative size-14 shrink-0">
          <span className="absolute inset-0 overflow-hidden rounded-xl bg-accent-tint">
            <Image src={song.cover} alt="" fill sizes="56px" className="object-cover" />
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className={cn("block truncate text-[16px] leading-6 font-semibold", current && "text-white")}>{song.title}</span>
          <span className={cn("block truncate text-[14px] leading-5", current ? "text-white/75" : "text-muted")}>{song.artist}</span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-0.5">
          {/* The status as a pill: Playing and a new request stand out, the rest are quieter. */}
          <span className={cn("flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] leading-4 font-semibold tracking-[0.04em] uppercase", PILL_STYLE[status])}>
            {current && (
              <span aria-hidden className="flex h-4 items-end gap-[2px]">
                {[level[6], level[12], level[18], level[22]].map((value, bar) => (
                  <span key={bar} className="w-[3px] rounded-full bg-current transition-[height] duration-200" style={{ height: `${Math.round(value * 100)}%` }} />
                ))}
              </span>
            )}
            {label}
          </span>
          {time !== null && <span className={cn("text-[14px] leading-5 tabular-nums", current ? "text-white/75" : "text-muted")}>{time}</span>}
          {time === null && !played && !yours && <span className="text-[14px] leading-5">&nbsp;</span>}
        </span>
      </div>
      {song.note && (
        // The comment: a play button that reads it aloud, the words, and a small sound wave.
        <CommentPlayer note={song.note} />
      )}
      {showExtras && (
        <div className="ml-[68px] flex items-center justify-between gap-3 rounded-xl bg-accent-tint px-3 py-2">
          <div className="min-w-0">
            <p className="text-[13px] leading-4 font-semibold text-ink">Estimated play time</p>
            <p className="text-[14px] leading-5 text-muted tabular-nums">{playsAt === null ? "\u00a0" : `~ ${clock(playsAt)}`}</p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-[12px] leading-4 text-muted">Starts in</p>
            <p className="text-[18px] leading-6 font-semibold text-accent tabular-nums">{playsAt === null || now === null ? "\u00a0" : mmss(Math.max(0, (playsAt - now) / 1000))}</p>
          </div>
        </div>
      )}
      {showExtras &&
        (priority ? (
          // Moved up: this button moves the song back down. That is free, no banners needed.
          <button
            type="button"
            onClick={() => setPriority(false)}
            className="ml-[68px] inline-flex h-9 cursor-pointer items-center gap-1.5 self-start rounded-full bg-accent-soft pr-4 pl-3 text-[14px] leading-5 font-semibold whitespace-nowrap text-accent active:scale-95"
          >
            {/* The up arrow turned upside down: it points down. */}
            <ArrowUpFilled className="size-4 shrink-0 rotate-180" />
            Move song down
          </button>
        ) : (
          // Opens a bottom sheet: watch the partner banners to unlock moving your song up.
          <BottomSheetTile
            label="Move your song further up. Opens a list of partner banners to unlock priority"
            className="filter-pill lit-pill ml-[68px] h-9 cursor-pointer gap-1.5 self-start pr-4 pl-3 text-[14px] leading-5"
            sheet={<PrioritySheetContent onUnlock={() => setPriority(true)} />}
          >
            <ArrowUpFilled className="size-4 shrink-0" />
            Move your song further up
          </BottomSheetTile>
        ))}
      </div>
    </li>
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

/** The inside of the History sheet: every song requested, as the same tiles the queue uses, grouped by day. */
function RequestHistory() {
  const { history, now } = usePlayer();
  // This visit's requests first (newest first), then earlier requests (sample songs).
  const sessionRequests: Song[] = history.map((item, i) => ({
    title: item.title,
    artist: item.artist,
    cover: "/music/preview/kinspeople-k.png",
    seconds: 0,
    tag: "Your Request",
    note: item.note || undefined,
    reqNumber: history.length - i,
    playedAt: item.at === null ? "Earlier today" : clock(item.at),
  }));
  const items = [...sessionRequests, ...MORE_SONGS].map((song, order) => ({ song, order }));
  return (
    <div className="flex flex-col gap-4 pt-1">
      <div>
        <h2 className="text-[22px] leading-7 font-semibold tracking-[-0.02em] text-ink">Requested songs</h2>
        <p className="mt-1 text-[14px] leading-5 text-muted">Newest first. Earlier requests are samples for now.</p>
      </div>
      {groupByDay(items).map((group) => (
        <div key={group.day} className="flex flex-col gap-2.5">
          <h3 className="text-[15px] leading-5 font-semibold text-muted">{dayLabel(group.day, now)}</h3>
          <StepperList solid>
            {group.items.map(({ song, order }, i) => (
              <SongTile key={`${song.title}-${order}`} song={song} order={i} history />
            ))}
          </StepperList>
        </div>
      ))}
    </div>
  );
}

/** The queue as tiles, grouped by day: what is on today, then Yesterday, then the other dates. */
export function UpNext() {
 if(liveConfigured)return <LiveUpNext/>;
 return <PreviewUpNext/>;
}
function LiveHistory(){const {queue}=useLiveQueue();return <div className="flex flex-col gap-3"><h2 className="text-xl font-semibold">Played songs</h2>{!queue?.history?.length?<p>No songs played yet.</p>:<StepperList solid>{queue.history.map((s,i)=><SongTile key={s.id} song={{title:s.title,artist:s.channel_title,cover:"/music/preview/kinspeople-k.png",seconds:s.duration_seconds||0,tag:"Played",playedAt:s.finished_at?clock(Date.parse(s.finished_at)):undefined,note:s.public_note||undefined}} order={i} history/>)}</StepperList>}</div>}
function LiveUpNext(){const {queue,error}=useLiveQueue();const songs=queue?.songs||[];const ordered=[...songs].sort((a,b)=>Number(b.status==="playing")-Number(a.status==="playing"));return <section className="flex flex-col gap-3.5" aria-label="Song queue"><div className="flex items-center justify-between"><h3 className="text-[15px] font-semibold text-muted">Song Queue</h3><BottomSheetTile label="History" className="filter-pill lit-pill h-8 gap-1.5 px-3 text-[13px]" sheet={<LiveHistory/>}><History className="size-4"/>History</BottomSheetTile></div>{error?<p role="status">{error}</p>:!queue?<p>Loading queue…</p>:!ordered.length?<p>No requests yet.</p>:<StepperList>{ordered.map((s,i)=><SongTile key={s.id} song={{uid:s.id,title:s.title,artist:s.channel_title,cover:"/music/preview/kinspeople-k.png",seconds:s.duration_seconds||0,tag:s.status==="playing"?"Playing":"Requested",note:s.public_note||undefined}} order={i} current={s.status==="playing"}/>)}</StepperList>}</section>}
function PreviewUpNext() {
  const { index, elapsed, now, requests, priority, requestEvent } = usePlayer();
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
    <section className="flex flex-col gap-3.5" aria-label="Song queue">
      {groups.map((group) => (
        <div key={group.day} className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-[15px] leading-5 font-semibold text-muted">{dayLabel(group.day, now, true)}</h3>
            {group.day === 0 && (
              // A pill with a clock and arrow icon: opens the history of songs requested.
              <BottomSheetTile
                label="History. Opens the songs requested"
                className="filter-pill lit-pill h-8 cursor-pointer gap-1.5 pr-3.5 pl-3 text-[13px] leading-4"
                sheet={<RequestHistory />}
              >
                <History className="size-4" aria-hidden />
                History
              </BottomSheetTile>
            )}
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
