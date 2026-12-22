"use client";
import { Headphones, Volume1, Volume2, VolumeX } from "lucide-react"; // no design-system icons for these yet
import { setMode, useMode } from "@/lib/mode";
import { tr , useLang } from "@/lib/i18n";

import { askForConsent, hasConsent, useConsent } from "@/components/music/consent";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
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
/** Seconds the server keeps free before a song for its voice message (see supabase/shared-radio.sql). */
const NOTE_SECONDS = 8;

type YTPlayer = {
  setVolume: (v: number) => void;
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
function loadYouTube(): Promise<YTApi> {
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
  /** This phone's music volume, 0 to 100 (the host sets it for the speaker). */
  volume: number;
  setVolume: (v: number) => void;
  /** False on iPhones and iPads: Apple lets only the phone's own buttons change the volume. */
  canSetVolume: boolean;
};

const VOLUME = "kinsmusic_volume";
function savedVolume() {
  try {
    const v = Number(localStorage.getItem(VOLUME));
    return Number.isFinite(v) && localStorage.getItem(VOLUME) !== null ? Math.min(100, Math.max(0, v)) : 100;
  } catch {
    return 100;
  }
}
function isApplePhone() {
  if (typeof navigator === "undefined") return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

const RadioContext = createContext<Radio>({
  available: false,
  listening: false,
  toggle() {},
  showVideo: false,
  hint: "",
  mount: { current: null },
  volume: 100,
  setVolume() {},
  canSetVolume: false,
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
  const volumeRef = useRef(100);
  const player = useRef<YTPlayer | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const loaded = useRef<string | null>(null);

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
    upNext.current = next && next.video_id && !next.public_note?.trim() ? next.video_id : null;
  }, [queue]);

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
    try {
      player.current?.stopVideo();
    } catch {}
    audio.current?.pause();
    window.speechSynthesis?.cancel();
    setHint("");
    setListening(false);
  }, []);

  const start = useCallback(() => {
    // Phones only allow sound that starts from a tap, so the voice and the audio player are
    // switched on here, inside the tap, before anything else.
    try {
      const wake = new SpeechSynthesisUtterance(" ");
      wake.volume = 0;
      window.speechSynthesis?.speak(wake);
    } catch {}
    audio.current ??= new Audio();
    audio.current.muted = true;
    void audio.current.play().catch(() => {});
    audio.current.muted = false;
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
          onReady: () => {
            try {
              player.current?.setVolume(volumeRef.current);
            } catch {}
            setReady(true);
          },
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
    const timers: ReturnType<typeof setTimeout>[] = [];
    if (paused) {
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
      // The voice ad every 4 songs: the voice over "Sacred Night", which fades out when the voice ends.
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
      timers.push(setTimeout(fadeOut, Math.max(0, (15 - offset) * 1000)));
      timers.push(setTimeout(() => bed.pause(), Math.max(0, (17 - offset) * 1000)));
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
      said.src = `${API}/api/notes/${current.id}/audio`;
      said.onerror = () => void speakAnnouncement(note).catch(() => {});
      void said.play().catch(() => void speakAnnouncement(note).catch(() => {}));
      timers.push(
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
    timers.push(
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
    return () => timers.forEach(clearTimeout);
  }, [listening, ready, current, paused]);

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
      try {
        player.current?.destroy();
      } catch {}
      player.current = null;
    },
    [],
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
  const [volume, setVolumeState] = useState(100);
  const [canSetVolume, setCanSetVolume] = useState(false);
  useEffect(() => {
    // Read after the first render, so it matches the page built on the server.
    const v = savedVolume();
    volumeRef.current = v;
    setVolumeState(v);
    setCanSetVolume(!isApplePhone());
  }, []);
  const setVolume = useCallback((v: number) => {
    const n = Math.round(Math.min(100, Math.max(0, v)));
    volumeRef.current = n;
    setVolumeState(n);
    try {
      localStorage.setItem(VOLUME, String(n));
    } catch {}
    try {
      player.current?.setVolume(n);
    } catch {}
    if (audio.current) audio.current.volume = n / 100;
  }, []);
  const value = useMemo<Radio>(
    () => ({ available: true, listening, toggle, showVideo, hint, mount, volume, setVolume, canSetVolume }),
    [listening, toggle, showVideo, hint, volume, setVolume, canSetVolume],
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

/**
 * The mode toggle, top left of the player card, in place of the Live pill: one glass track (the design system's glass pill,
 * for anything on top of something) with a white thumb that slides to the picked side, like a switch.
 * On Mine, the Live half goes quiet: grey dot with no glow (this phone is not following the show) and the same dim text as an unpicked Mine (both halves use one grey when not picked), still readable and still one tap away.
 * 30px tall (each half 26px, the size of the old Live pill; WCAG 2.2 asks for at least 24px). Both halves are the same width, so the thumb moves a fixed distance. The Live half keeps the status dot and word.
 */
export function ModeToggle({ live = true, paused = false }: { live?: boolean; paused?: boolean }) {useLang();
  const mode = useMode();
  const agreed = useConsent();
  if (agreed !== true) return null;
  const mine = mode === "mine";
  const seg = "relative z-10 flex h-[26px] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[13px] leading-[18px] font-semibold transition-colors duration-300";
  return (
    <div role="radiogroup" data-mode-toggle aria-label={tr("mode.label")} className="glass-pill small relative grid! h-[30px]! w-max shrink-0 cursor-default! grid-cols-2 gap-0! p-[2px]!">
      {/* The thumb: solid white, slides under the picked half. */}
      <span aria-hidden className={cn("absolute inset-y-[2px] start-[2px] w-[calc(50%-2px)] rounded-full bg-white shadow-[0_1px_4px_rgb(0_0_0/0.3)] transition-transform duration-300 ease-[cubic-bezier(0.3,0.7,0.2,1)] motion-reduce:transition-none", mine && "translate-x-full rtl:-translate-x-full")} />
      <button type="button" role="radio" aria-checked={!mine} onClick={() => setMode("live")} className={cn(seg, mine ? "text-white/55" : "text-[#000d33]")}>
        <span aria-hidden className={cn("block size-[7px] rounded-full", mine ? "bg-white/35" : paused ? "bg-[#ffb020]" : live ? "bg-[#3d6fff] shadow-[0_0_6px_rgb(91_140_255/0.8)]" : "bg-current opacity-40")} />
        {paused ? tr("hero.paused") : live ? tr("hero.live") : tr("hero.offline")}
      </button>
      <button type="button" role="radio" aria-checked={mine} onClick={() => setMode("mine")} className={cn(seg, mine ? "text-[#000d33]" : "text-white/55")}>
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
 * Headphones: hear the live show on this phone (guests). Icon only, so the venue name keeps its room; the label is for screen readers.
 * On: blue circle with white headphones. Holding it for 0.7 s calls onHold (the host's way in).
 */
export function ListenButton({ className, onHold }: { className?: string; onHold?: () => void }) {useLang();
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
        toggle();
      }}
      className={cn(
        "grid shrink-0 cursor-pointer place-items-center rounded-full shadow-[0_2px_8px_rgb(0_0_0/0.35)] transition-colors select-none [-webkit-touch-callout:none] active:scale-95",
        listening ? "bg-[#3d6fff] text-white" : "bg-white text-[#000d33]",
        className,
      )}
    >
      <Headphones aria-hidden className="size-[46%]" strokeWidth={2.2} />
    </button>
  );
}

/**
 * The host's speaker volume, in place of the venue name: a filled slider, the same height (30px), width, pill shape and glass as the Live | Mine toggle above it.
 * The white fill grows from the start to the level; one speaker icon at the start changes with the level (off, low, high).
 * A real range input sits on top, invisible, so dragging, tapping, arrow keys and screen readers all work.
 */
export function VolumeSlider() {useLang();
  const { volume, setVolume } = useRadio();
  const Icon = volume === 0 ? VolumeX : volume < 50 ? Volume1 : Volume2;
  return (
    <div className="glass-pill small relative block! h-[30px]! w-full cursor-pointer! overflow-hidden p-0!">
      <span aria-hidden className="absolute inset-y-0 start-0 rounded-full bg-white" style={{ width: `max(30px, ${volume}%)` }} />
      <Icon aria-hidden className={cn("pointer-events-none absolute start-[7px] top-1/2 size-4 -translate-y-1/2", "text-[#000d33]")} strokeWidth={2.2} />
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={volume}
        aria-label={tr("vol.label")}
        aria-valuetext={`${volume}%`}
        onChange={(e) => setVolume(Number(e.target.value))}
        className="kp-vol-hit absolute inset-0 size-full cursor-pointer opacity-0"
      />
    </div>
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
