"use client";
import { setMode, useMode } from "@/lib/mode";
import { tr , useLang } from "@/lib/i18n";

import { askForConsent, hasConsent, useConsent } from "@/components/music/consent";
import { countStep } from "@/lib/visits";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { PauseFilled, PlayFilled } from "@/components/icons";
import { speakAnnouncement } from "@/components/music/announcement-speech";
import {
  liveConfigured,
  refreshQueue,
  setAlwaysPoll,
  serverNow,
  useLiveQueue,
} from "@/components/music/live-api";
import { cn } from "@/lib/format";
import { useRing } from "@/components/music/ring-button";

/*
 * Kinsmusic radio: anyone can tap Play and hear the music on their own phone.
 *
 * The server decides what's on and when each song started, like a radio station. A phone that
 * taps Play joins at that exact second, so every phone (the one on the speaker too) plays the
 * same thing. Voice messages are read out first, then the song plays.
 *
 * YouTube's rules say its video must be visible while it plays (at least 200 x 200, nothing on
 * top of it), so the video opens inside the banner tile, under the song, across its full width.
 * The bunny always stays.
 */

const API = process.env.NEXT_PUBLIC_MUSIC_API_URL || "";
/** A 0.05 s silent sound. Played inside the tap, it unlocks the sound player on iPhones, so voice messages can play later without a tap. */
export const SILENT = "data:audio/wav;base64,UklGRrQBAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YZABAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA";
/** Voice messages already downloaded on this phone (song and its exact words to a local sound), so the message starts at once and an edited one is never read with its old words. */
const NOTES = new Map<string, string>();
const noteKey = (id: string, note: string) => `${id}|${note.trim()}`;
/** Tells the server this phone played the guest's message, so their $1 is taken only after it was really heard. */
function notePlayed(id: string) {
  try {
    void fetch(`${API}/api/notes/${id}/played`, { method: "POST", keepalive: true }).catch(() => {});
  } catch {}
}
/** Gets a song's voice message ready ahead of time: the server makes the voice now, and this phone keeps a copy. */
export function prefetchNote(id: string, note: string) {
  const key = noteKey(id, note);
  if (NOTES.has(key) || !API) return;
  NOTES.set(key, "");
  fetch(`${API}/api/notes/${id}/audio`)
    .then((r) => (r.ok ? r.blob() : Promise.reject(new Error("no voice"))))
    .then((b) => NOTES.set(key, URL.createObjectURL(b)))
    .catch(() => NOTES.delete(key));
}
/** Seconds the server keeps free before a song for its voice message (see supabase/shared-radio.sql). */
const NOTE_SECONDS = 8;

export type YTPlayer = {
  playVideo: () => void;
  loadVideoById: (o: { videoId: string; startSeconds?: number }) => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  seekTo: (s: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  getPlayerState: () => number;
  destroy: () => void;
};
type YTApi = {
  Player: new (el: HTMLElement, o: Record<string, unknown>) => YTPlayer;
};
declare global {
  interface Window {
    YT?: YTApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytReady: Promise<YTApi> | null = null;
export function loadYouTube(): Promise<YTApi> {
  ytReady ??= new Promise((resolve) => {
    if (window.YT?.Player) return resolve(window.YT);
    const before = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      before?.();
      if (window.YT) resolve(window.YT);
    };
    if (
      !document.querySelector(
        'script[src="https://www.youtube.com/iframe_api"]',
      )
    ) {
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(s);
    }
  });
  return ytReady;
}

type Radio = {
  /** False on the preview build (no server), where there is nothing to play. */
  available: boolean;
  listening: boolean;
  toggle: () => void;
  /** True while a song's video is on screen in the banner. */
  showVideo: boolean;
  /** A short tip, for example when the phone needs one tap on the video to turn the sound on. */
  hint: string;
  /** Where the YouTube player goes. */
  mount: React.RefObject<HTMLDivElement | null>;
};


const RadioContext = createContext<Radio>({
  available: false,
  listening: false,
  toggle() {},
  showVideo: false,
  hint: "",
  mount: { current: null },
});
export const useRadio = () => useContext(RadioContext);

export function RadioProvider({ children }: { children: ReactNode }) {useLang();
  return liveConfigured ? <LiveRadio>{children}</LiveRadio> : <>{children}</>;
}

function LiveRadio({ children }: { children: ReactNode }) {useLang();
  const { queue } = useLiveQueue();
  const [listening, setListening] = useState(false);
  const [ready, setReady] = useState(false);
  const [hint, setHint] = useState("");
  const mount = useRef<HTMLDivElement | null>(null);
  const player = useRef<YTPlayer | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const loaded = useRef<string | null>(null);
  /** What is still to come for the song that is on (its start after a voice message, the "tap the video" tip). It belongs to that song: news in the queue must not cancel it. */
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);

  const current =
    queue?.songs.find((s) => s.status === "playing" && s.started_at) ?? null;
  // The host paused the whole room (from Telegram): every phone stops at the same second.
  const paused = Boolean(queue?.playback?.paused_at);

  // When a song ends on this phone a moment before the server moves on, ask again every second
  // (for up to 20 seconds) instead of waiting for the next 5-second check, so there is no long silence.
  const nextTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const waitForNext = useCallback(() => {
    refreshQueue();
    if (nextTimer.current) clearInterval(nextTimer.current);
    let tries = 0;
    nextTimer.current = setInterval(() => {
      tries += 1;
      refreshQueue();
      if (tries >= 20 && nextTimer.current) clearInterval(nextTimer.current);
    }, 1000);
  }, []);
  // Gapless: the song this phone will play next, known before the current one ends. A waiting
  // request comes first, then the auto playlist (which loops on the server, so it never runs out).
  // Requests with a voice message or a voice announcement wait for the server, as before.
  const upNext = useRef<string | null>(null);
  const early = useRef<string | null>(null);
  useEffect(() => {
    const req = queue?.songs.find((s) => s.status === "queued");
    const next = req ?? queue?.defaults?.[0];
    // After every 2 songs the voice ad comes first: wait for the server then, so the next song never starts just to be cut off.
    const adNext = (queue?.songs_since_ad ?? 0) >= 2;
    upNext.current = !adNext && next && next.video_id && !next.public_note?.trim() ? next.video_id : null;
  }, [queue]);

  // While listening: get the next voice messages ready ahead of time (the server makes the voice, this phone keeps a copy).
  useEffect(() => {
    if (!listening) return;
    for (const s of queue?.songs ?? []) if (s.public_note?.trim() && (s.status === "queued" || s.status === "playing")) prefetchNote(s.id, s.public_note);
  }, [queue, listening]);

  // The next song arrived: stop asking.
  useEffect(() => {
    if (nextTimer.current) clearInterval(nextTimer.current);
    nextTimer.current = null;
  }, [current?.id]);

  // While listening: keep the screen awake (a locked phone pauses the YouTube player), and keep
  // checking the queue in the background.
  useEffect(() => {
    setAlwaysPoll(listening);
    if (!listening) return;
    let lock: { release: () => Promise<void> } | null = null;
    const ask = async () => {
      try {
        const wl = (navigator as unknown as { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } }).wakeLock;
        if (wl && document.visibilityState === "visible") lock = await wl.request("screen");
      } catch {}
    };
    void ask();
    // The lock is dropped when the page is hidden; ask again when it comes back.
    const back = () => {
      if (document.visibilityState === "visible") {
        void ask();
        refreshQueue();
      }
    };
    document.addEventListener("visibilitychange", back);
    return () => {
      document.removeEventListener("visibilitychange", back);
      setAlwaysPoll(false);
      void lock?.release().catch(() => {});
    };
  }, [listening]);
  const showVideo = listening && Boolean(current?.video_id);

  const stop = useCallback(() => {
    loaded.current = null;
    clearTimers();
    try {
      player.current?.stopVideo();
    } catch {}
    audio.current?.pause();
    window.speechSynthesis?.cancel();
    setHint("");
    setListening(false);
  }, [clearTimers]);

  const start = useCallback(() => {
    // Phones only allow sound that starts from a tap, so the voice and the audio player are
    // switched on here, inside the tap, before anything else.
    try {
      const wake = new SpeechSynthesisUtterance(" ");
      wake.volume = 0;
      window.speechSynthesis?.speak(wake);
    } catch {}
    // A real (silent) sound, not an empty player: iPhones only count a play that has something to play.
    audio.current ??= new Audio();
    const unlock = audio.current;
    unlock.src = SILENT;
    void unlock
      .play()
      .then(() => unlock.pause())
      .catch(() => {});
    setListening(true);
    if (player.current) return;
    void loadYouTube().then((YT) => {
      if (player.current || !mount.current) return;
      const el = document.createElement("div");
      mount.current.replaceChildren(el);
      player.current = new YT.Player(el, {
        width: "100%",
        height: "100%",
        playerVars: {
          playsinline: 1,
          rel: 0,
          modestbranding: 1,
          origin: location.origin,
        },
        events: {
          onReady: () => setReady(true),
          onStateChange: (e: { data: number }) => {
            if (e.data === 1) setHint("");
            if (e.data === 0) {
              // The song ended here: start the next one right away (no pause), then ask the server
              // to confirm it, and keep asking until it does.
              const next = upNext.current;
              if (next && player.current) {
                early.current = next;
                try {
                  player.current.loadVideoById({ videoId: next });
                } catch {
                  early.current = null;
                }
              }
              waitForNext();
            }
          },
          onAutoplayBlocked: () =>
            setHint(tr("radio.tapSound")),
          onError: () => refreshQueue(),
        },
      });
    });
  }, [waitForNext]);

  // Play whatever is on now, starting at the same second as everyone else.
  useEffect(() => {
    if (!listening || !ready || !player.current) return;
    const p = player.current;
    if (paused) {
      clearTimers();
      try {
        p.pauseVideo();
      } catch {}
      audio.current?.pause();
      loaded.current = null; // on resume, start again from the shared second
      early.current = null;
      setHint(tr("radio.pausedHost"));
      return;
    }
    if (!current) {
      if (loaded.current) {
        clearTimers();
        loaded.current = null;
        try {
          p.stopVideo();
        } catch {}
        audio.current?.pause();
      }
      return;
    }
    const key = current.id + current.started_at;
    if (loaded.current === key) return;
    loaded.current = key;
    clearTimers();
    // Already started this song the moment the last one ended: keep it going, no restart.
    // The stay-in-step check below fixes any small difference with everyone else.
    if (early.current && early.current === current.video_id && !current.public_note?.trim()) {
      early.current = null;
      audio.current?.pause();
      return;
    }
    early.current = null;
    const startedAt = Date.parse(current.started_at!);
    const offset = (serverNow() - startedAt) / 1000;

    if (!current.video_id && (current as { is_default?: boolean }).is_default) {
      // The voice ad every 2 songs: the voice over "Sacred Night", which fades out when the voice ends.
      try {
        p.stopVideo();
      } catch {}
      const voice = (audio.current ??= new Audio());
      const bed = new Audio("/music/voice-ad-bed.mp3");
      bed.volume = 0.22;
      const fadeOut = () => {
        const step = window.setInterval(() => {
          bed.volume = Math.max(0, bed.volume - 0.02);
          if (bed.volume <= 0.001) {
            window.clearInterval(step);
            bed.pause();
          }
        }, 80);
      };
      voice.src = `${API}/api/voice-ad/audio`;
      voice.onloadedmetadata = () => {
        if (offset > 0 && offset < voice.duration) voice.currentTime = offset;
      };
      voice.onended = fadeOut;
      voice.onerror = fadeOut;
      if (offset < 14) {
        bed.currentTime = Math.max(0, offset);
        void bed.play().catch(() => {});
      }
      void voice.play().catch(() => setHint(tr("radio.tapAgain")));
      timers.current.push(setTimeout(fadeOut, Math.max(0, (15 - offset) * 1000)));
      timers.current.push(setTimeout(() => bed.pause(), Math.max(0, (17 - offset) * 1000)));
      return;
    }

    if (!current.video_id) {
      // A voice announcement: a short recording, played from the same point as everyone else.
      try {
        p.stopVideo();
      } catch {}
      const a = (audio.current ??= new Audio());
      a.src = `${API}/api/announcements/${current.id}/audio`;
      a.onloadedmetadata = () => {
        if (offset > 0 && offset < a.duration) a.currentTime = offset;
      };
      a.onended = () => refreshQueue();
      void a
        .play()
        .catch(() => setHint(tr("radio.tapAgainAnn")));
      return;
    }

    audio.current?.pause();
    const note = current.public_note?.trim();
    const pad = note ? NOTE_SECONDS : 0;
    const video = current.video_id;
    if (offset < pad && note) {
      // The voice message first, then the song.
      try {
        p.stopVideo();
      } catch {}
      // The guest's message in the natural Aura-2 voice from the server; the phone's own voice if that fails.
      const said = (audio.current ??= new Audio());
      const id = current.id;
      // The copy downloaded ahead of time if there is one, so the message starts right away.
      said.src = NOTES.get(noteKey(id, note)) || `${API}/api/notes/${id}/audio`;
      let fellBack = false;
      const fallback = () => {
        if (fellBack) return;
        fellBack = true;
        // The phone's own voice if the natural voice can't play; it still counts as heard once it finishes.
        void speakAnnouncement(note).then(() => notePlayed(id)).catch(() => {});
      };
      said.onended = () => notePlayed(id);
      said.onerror = fallback;
      void said.play().catch(fallback);
      timers.current.push(
        setTimeout(
          () => p.loadVideoById({ videoId: video }),
          Math.max(0, (pad - offset) * 1000),
        ),
      );
    } else {
      p.loadVideoById({
        videoId: video,
        startSeconds: Math.max(0, offset - pad),
      });
    }
    // If the sound hasn't started a few seconds in, the phone is waiting for one tap on the video.
    timers.current.push(
      setTimeout(
        () => {
          try {
            if (p.getPlayerState() !== 1)
              setHint(tr("radio.tapSound"));
          } catch {}
        },
        Math.max(0, (pad - offset) * 1000) + 3500,
      ),
    );
  }, [listening, ready, current, paused, clearTimers]);

  // Stay in step: every 10 seconds, if this phone has drifted more than 4 seconds, jump back in line.
  useEffect(() => {
    if (paused || !listening || !current?.video_id || !current.started_at) return;
    const startedAt = Date.parse(current.started_at);
    const pad = current.public_note?.trim() ? NOTE_SECONDS : 0;
    const t = setInterval(() => {
      const p = player.current;
      // The next song was started early and the server hasn't confirmed it yet: don't pull it
      // back to the old song's time.
      if (!p || early.current) return;
      try {
        const expected = (serverNow() - startedAt) / 1000 - pad;
        if (
          expected > 0 &&
          p.getPlayerState() === 1 &&
          Math.abs(p.getCurrentTime() - expected) > 4
        )
          p.seekTo(expected, true);
      } catch {}
    }, 10000);
    return () => clearInterval(t);
  }, [listening, current, paused]);

  // When the song's time is up, ask for the next one right away (the page also checks every 5 seconds).
  useEffect(() => {
    if (paused || !listening || !current?.started_at) return;
    const pad =
      current.video_id && current.public_note?.trim() ? NOTE_SECONDS : 0;
    const ends =
      Date.parse(current.started_at) +
      ((current.duration_seconds || 240) + pad) * 1000;
    const t = setTimeout(refreshQueue, Math.max(0, ends - serverNow()) + 1000);
    return () => clearTimeout(t);
  }, [listening, current, paused]);

  useEffect(
    () => () => {
      clearTimers();
      try {
        player.current?.destroy();
      } catch {}
      player.current = null;
    },
    [clearTimers],
  );

  const toggle = useCallback(
    // Pressing Play is using Kinsmusic, so it records the Privacy and Terms yes shown on the page.
    () => {
      if (listening) return stop();
      // Playing uses YouTube: before the guest accepts, open the Privacy and Terms sheet instead.
      if (!hasConsent()) return askForConsent();
      return start();
    },
    [listening, start, stop],
  );
  const value = useMemo<Radio>(
    () => ({ available: true, listening, toggle, showVideo, hint, mount }),
    [listening, toggle, showVideo, hint],
  );
  return (
    <RadioContext.Provider value={value}>{children}</RadioContext.Provider>
  );
}

/** The Live pill: status only, the same glass pill as before. */
export function LiveStatus({ live = true, paused = false }: { live?: boolean; paused?: boolean }) {useLang();
  // Before the guest accepts, the status is unknown (it comes with the locked playlist): show nothing rather than tr("hero.offline").
  const agreed = useConsent();
  if (agreed !== true) return null;
  return (
    <span className="liquid-glass-clear flex w-fit items-center gap-1.5 rounded-full border-white/40! bg-[rgb(0_0_0/0.3)]! [background-image:linear-gradient(180deg,rgb(255_255_255/0.16),rgb(255_255_255/0.02)_50%,rgb(255_255_255/0.08))]! px-3 py-1 text-[13px] leading-[18px] font-semibold text-white shadow-[inset_0_0.5px_0.5px_rgb(255_255_255/0.55),0_2px_8px_rgb(0_0_0/0.18)]!">
      <span aria-hidden className={cn("block size-2 rounded-full", paused ? "bg-[#ffb020]" : live ? "bg-[#5b8cff] shadow-[0_0_8px_rgb(127_168_255/0.9)]" : "bg-white/40")} />
      {paused ? tr("hero.paused") : live ? tr("hero.live") : tr("hero.offline")}
    </span>
  );
}

/** The mode toggle, top left of the player card, in place of the Live pill. Hidden until the guest agrees. For the host it is one plain pill that says Admin. */
export function ModeToggle({ admin = false, ...props }: { live?: boolean; paused?: boolean; admin?: boolean }) {
  const agreed = useConsent() === true;
  const mine = useMode() === "mine";
  useLang();
  if (!agreed) return null;
  // The same white pill as the picked side of the toggle, in the same 32 px row, so nothing moves when the host goes in or out.
  if (admin && !mine)
    return (
      <span className="flex h-8 items-center">
        <span data-admin-pill className="filter-pill lit-pill shadow-none! inline-flex h-[22px]! min-h-0! w-max cursor-default! items-center px-2.5! text-[13px]! leading-[18px]! font-semibold text-ink">{tr("hero.admin")}</span>
      </span>
    );
  return <ModeSwitch {...props} />;
}

/** How far (px) the Mine side's fill reaches under the end of the Live button. It fades in over that stretch, so there is no hard cut. */
const TUCK = 20;

/**
 * Built like a real switch: a see-through glass track (the design system's glass-pill) and a smaller white button that slides to the picked side.
 * - Live picked: the whole Mine side of the track is filled with the moving silver (the ring colours), edge to edge.
 * - Mine picked: the white button covers Mine, the silver fades out, and Live is plain dark glass with a white word and a gray circle.
 * Each half is as wide as its own word, so the toggle always fits beside the bunny; the button is measured from the picked half.
 */
function ModeSwitch({ live = true, paused = false }: { live?: boolean; paused?: boolean }) {useLang();
  const mine = useMode() === "mine";
  const track = useRef<HTMLDivElement>(null);
  useRing(track);
  const [thumb, setThumb] = useState<{ left: number; width: number; sideLeft: number; sideWidth: number } | null>(null);
  useLayoutEffect(() => {
    const el = track.current;
    if (!el) return;
    const measure = () => {
      const on = el.querySelector<HTMLElement>('[aria-checked="true"]');
      const first = el.querySelector<HTMLElement>("button");
      if (!on || !first) return;
      // The Mine side: from under the round end of the Live button to the end of the track.
      const rtl = getComputedStyle(el).direction === "rtl";
      const sideLeft = rtl ? 0 : first.offsetLeft + first.offsetWidth - TUCK;
      const sideWidth = rtl ? first.offsetLeft + TUCK : el.clientWidth - sideLeft;
      const next = { left: on.offsetLeft, width: on.offsetWidth, sideLeft, sideWidth };
      setThumb((t) => (t && t.left === next.left && t.width === next.width && t.sideLeft === sideLeft && t.sideWidth === sideWidth ? t : next));
    };
    measure();
    const sizes = new ResizeObserver(measure);
    el.querySelectorAll("button").forEach((b) => sizes.observe(b));
    return () => sizes.disconnect();
  }, [mine]);
  // The tap area is the full height of the track, though the button is smaller.
  const seg = "relative z-10 flex h-8 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap px-2.5 text-[13px] leading-[18px] font-semibold transition-colors duration-300";
  // The ring colours, a little stronger because the pill is small, with a soft light patch behind the word so it stays easy to read
  // (navy on it measures 9 to 1 or better almost everywhere, while the colours move).
  const fill = "saturate-[2.2] [background:radial-gradient(ellipse_50%_90%_at_50%_50%,rgb(255_255_255/0.65)_45%,rgb(255_255_255/0)_100%),var(--ring)]";
  const slide = "transition-[left,width]! duration-300 ease-[cubic-bezier(0.3,0.7,0.2,1)] motion-reduce:transition-none!";
  return (
    <div ref={track} role="radiogroup" data-mode-toggle aria-label={tr("mode.label")} className="glass-pill h-8! w-max gap-0! px-1! cursor-default! bg-white/[0.08]!">
      {thumb && (
        <>
          <span aria-hidden data-side style={{ left: thumb.sideLeft, width: thumb.sideWidth }} className={cn("absolute inset-y-0 rounded-e-full transition-opacity duration-300 [mask-image:linear-gradient(to_right,transparent,#000_20px)] rtl:[mask-image:linear-gradient(to_left,transparent,#000_20px)]", fill, mine ? "opacity-0" : "opacity-100")} />
          <span aria-hidden data-thumb style={{ left: thumb.left, width: thumb.width }} className={cn("lit-pill shadow-none! absolute! inset-y-1 h-auto! p-0!", slide)} />
        </>
      )}
      <button type="button" role="radio" aria-checked={!mine} aria-label={paused ? `${tr("hero.live")}, ${tr("hero.paused")}` : tr("hero.live")} onClick={() => setMode("live")} className={cn(seg, mine ? "text-white" : "text-ink")}>
        {/* The word is always Live. The circle is red while the show is on for this person, and gray when they are in Mine or the show is paused, as live players do (YouTube, Video.js). */}
        <span aria-hidden data-live-dot className={cn("size-[9px] shrink-0 rounded-full transition-colors duration-300", mine ? "bg-[#a9adbd]" : paused || !live ? "bg-[#8e8e93]" : "bg-[#e5322d]")} />
        {tr("hero.live")}
      </button>
      <button type="button" role="radio" aria-checked={mine} onClick={() => setMode("mine")} className={cn(seg, "text-ink")}>
        {tr("mode.mine")}
      </button>
    </div>
  );
}

/** The Live pill, as a button: tap it to listen on this phone, tap again to stop. Same glass pill as before. */
export function LiveButton({ live = true }: { live?: boolean }) {useLang();
  const { available, listening, toggle } = useRadio();
  if (!available) return null;
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={listening}
      aria-label={
        listening ? "Stop listening on this phone" : "Listen live on this phone"
      }
      className="liquid-glass-clear flex w-fit cursor-pointer items-center gap-2 rounded-full border-white/40! bg-[rgb(0_0_0/0.3)]! [background-image:linear-gradient(180deg,rgb(255_255_255/0.16),rgb(255_255_255/0.02)_50%,rgb(255_255_255/0.08))]! py-1.5 pe-4 ps-1.5 text-[14px] leading-5 font-semibold text-white shadow-[inset_0_0.5px_0.5px_rgb(255_255_255/0.55),0_2px_8px_rgb(0_0_0/0.18)]! active:scale-95"
    >
      <span
        aria-hidden
        className="grid size-7 place-items-center rounded-full bg-white text-[#000d33]"
      >
        {listening ? (
          <PauseFilled className="size-3.5" />
        ) : (
          <PlayFilled className="size-3.5 translate-x-px" />
        )}
      </span>
      <span
        aria-hidden
        className={cn(
          "block size-2 rounded-full",
          live
            ? "bg-[#5b8cff] shadow-[0_0_8px_rgb(127_168_255/0.9)]"
            : "bg-white/40",
        )}
      />
      {live ? tr("hero.live") : tr("hero.offline")}
    </button>
  );
}

/**
 * Play and pause: hear the live show on this phone (guests). Icon only, so the venue name keeps its room; the label is for screen readers.
 * It sticks out while off and stays pressed in while on (neu-key). Holding it for 0.7 s calls onHold (the host's way in).
 * onPlay runs before the sound starts; when it returns true it has handled the tap (the paused sheet) and nothing plays.
 */
export function ListenButton({ className, onHold, onPlay }: { className?: string; onHold?: () => void; onPlay?: () => boolean }) {useLang();
  const { available, listening, toggle } = useRadio();
  const timer = useRef<number | null>(null);
  const held = useRef(false);
  if (!available) return null;
  const clear = () => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
  };
  return (
    <button
      type="button"
      aria-pressed={listening}
      aria-label={listening ? tr("listen.stop") : tr("listen.start")}
      onPointerDown={() => {
        held.current = false;
        clear();
        if (onHold) timer.current = window.setTimeout(() => { held.current = true; onHold(); }, 700);
      }}
      onPointerUp={clear}
      onPointerLeave={clear}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        if (held.current) return;
        if (!listening && onPlay?.()) return;
        if (!listening && hasConsent()) countStep("play");
        toggle();
      }}
      data-on={listening || undefined}
      className={cn("neu-key grid shrink-0 cursor-pointer place-items-center rounded-full select-none [-webkit-touch-callout:none]", className)}
    >
      {listening ? <PauseFilled aria-hidden className="size-[45%]" /> : <PlayFilled aria-hidden className="size-[45%] translate-x-[6%]" />}
    </button>
  );
}

/** The round Play button in front of the song name. Pause when this phone is playing. */
export function RadioButton({ className }: { className?: string }) {useLang();
  const { available, listening, toggle } = useRadio();
  if (!available) return null;
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={
        listening
          ? "Stop playing on this phone"
          : "Play the music on this phone"
      }
      aria-pressed={listening}
      className={cn(
        "grid size-8 shrink-0 cursor-pointer place-items-center rounded-full bg-white text-[#000d33] shadow-[0_2px_8px_rgb(0_0_0/0.35)] active:scale-95",
        className,
      )}
    >
      {listening ? (
        <PauseFilled aria-hidden className="size-[45%]" />
      ) : (
        <PlayFilled aria-hidden className="size-[45%] translate-x-[6%]" />
      )}
    </button>
  );
}

/**
 * The player space inside the banner tile, always the size of the video (full width, at least 200px tall).
 * Before Play, the bunny stands at the bottom of it. While this phone plays, the video fills it.
 * Nothing ever sits on top of the video (YouTube's rule), so the bunny and the video take turns.
 */
export function RadioScreen({ placeholder, className, frameClassName, hintClassName }: { placeholder: ReactNode; className?: string; frameClassName?: string; hintClassName?: string }) {useLang();
  const { available, showVideo, hint, mount, listening } = useRadio();
  if (!available) return null;
  // Closed until Play is tapped: a first visit sees only the bunny card. Tapping Play opens the
  // card smoothly to show the video, which starts right away. The player stays on the page while
  // closed (only clipped), so it is ready the moment Play is tapped.
  return (
    <div aria-hidden={!listening} className={cn("grid transition-[grid-template-rows,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]", listening ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
    <div className="min-h-0 overflow-hidden">
    <div className={cn("flex flex-col gap-2 px-3 pb-3", className)}>
      <div className={cn("relative aspect-video min-h-[200px] w-full overflow-hidden rounded-[18px] ring-1 ring-white/10", frameClassName)}>
        <div
          className={cn(
            "absolute inset-0",
            showVideo ? "flex items-end justify-center" : "hidden",
          )}
        >
          <div ref={mount} className="size-full [&>iframe]:size-full" />
        </div>
        {!showVideo && (
          <div className="absolute inset-0 flex items-end justify-center">
            {placeholder}
          </div>
        )}
      </div>
      {hint && (
        <p
          role="status"
          className="px-1 text-center text-[13px] leading-[18px] font-semibold text-white"
        >
          {hint}
        </p>
      )}
    </div>
    </div>
    </div>
  );
}
