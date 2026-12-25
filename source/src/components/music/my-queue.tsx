"use client";

import { Equal, X } from "lucide-react"; // no design-system icons for these yet
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { hasConsent } from "@/components/music/consent";
import { useGuestAccount } from "@/components/music/live-api";
import { MarqueeTitle, MiniBars, StepperList, VideoThumb } from "@/components/music/player";
import { loadYouTube, SILENT, useRadio, type YTPlayer } from "@/components/music/radio";
import { cn } from "@/lib/format";
import { T, tr, useLang } from "@/lib/i18n";
import { useMode } from "@/lib/mode";
import { myQueue, useMyQueue, type MySong } from "@/lib/my-queue";

const API = process.env.NEXT_PUBLIC_MUSIC_API_URL || "";
/** The voice ad's own sound player. Phones only allow sound that starts from a tap, so it is switched on (silently) in the tap that starts the queue. */
let voice: HTMLAudioElement | null = null;
function wakeVoice() {
  if (voice) return;
  const v = (voice = new Audio());
  v.src = SILENT;
  void v
    .play()
    .then(() => v.pause())
    .catch(() => {});
}

/** The same Kinsmusic voice ad as on Live, over the same music, after every 4th song. Pause stops it, play goes on with it. */
function useVoiceAd(ad: boolean, playing: boolean) {
  const bed = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    if (!ad) return;
    const v = (voice ??= new Audio());
    const b = (bed.current = new Audio("/music/voice-ad-bed.mp3"));
    b.volume = 0.22;
    v.src = `${API}/api/voice-ad/audio`;
    // Heard, or it can't play here: on with the music either way.
    const done = () => myQueue.next();
    v.addEventListener("ended", done);
    v.addEventListener("error", done);
    return () => {
      v.removeEventListener("ended", done);
      v.removeEventListener("error", done);
      v.pause();
      b.pause();
      bed.current = null;
    };
  }, [ad]);
  useEffect(() => {
    if (!ad || !voice) return;
    if (playing) {
      // "AbortError" is only a pause while the ad was still loading; anything else means it can't play here.
      void voice.play().catch((e: Error) => { if (e.name !== "AbortError") myQueue.next(); });
      void bed.current?.play().catch(() => {});
    } else {
      voice.pause();
      bed.current?.pause();
    }
  }, [ad, playing]);
  // The ad is about 16 seconds. If it gets stuck (no signal), the next song starts anyway.
  useEffect(() => {
    if (!ad || !playing) return;
    const t = setTimeout(() => myQueue.next(), 30000);
    return () => clearTimeout(t);
  }, [ad, playing]);
}

/** Play and pause for the person's own queue. The live show on this phone stops first, so two songs never play at once. */
export function useMyPlay() {
  const { listening, toggle } = useRadio();
  const { songs, current, playing } = useMyQueue();
  return {
    playing,
    play(key?: string) {
      if (!hasConsent()) return;
      if (!songs.length) return void window.dispatchEvent(new Event("kinsmusic:open-search"));
      wakeVoice();
      if (listening) toggle();
      if (playing && (!key || key === current)) myQueue.pause();
      else myQueue.play(key);
    },
  };
}

/**
 * The video of the person's own queue, in the bunny card under the name: the same place and size as the live show's video
 * (YouTube's rule: at least 200 px tall, visible while it plays, nothing on top). Going back to Live stops it.
 */
export function MyScreen() {
  useLang();
  const mode = useMode();
  const { token } = useGuestAccount();
  const { songs, current, playing, ad } = useMyQueue();
  useVoiceAd(ad, playing);
  const song = songs.find((s) => s.key === current) ?? null;
  const mount = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const loaded = useRef<string | null>(null);
  /** The loaded song has really played; its end counts once, however often the player reports it. */
  const played = useRef(false);
  const [ready, setReady] = useState(false);
  const [hint, setHint] = useState("");

  useEffect(() => {
    if (mode !== "mine") myQueue.stop();
  }, [mode, token]);

  useEffect(() => {
    if (!song || player.current || !mount.current) return;
    let gone = false;
    void loadYouTube().then((YT) => {
      if (gone || player.current || !mount.current) return;
      const el = document.createElement("div");
      mount.current.replaceChildren(el);
      player.current = new YT.Player(el, {
        width: "100%",
        height: "100%",
        playerVars: { playsinline: 1, rel: 0, modestbranding: 1, origin: location.origin },
        events: {
          onReady: () => setReady(true),
          onStateChange: (e: { data: number }) => {
            if (myQueue.inAd()) return;
            if (e.data === 0 && played.current) {
              played.current = false;
              myQueue.ended();
            }
            if (e.data === 1) {
              played.current = true;
              setHint("");
              myQueue.resumed();
            }
            // Paused with YouTube's own button: our round button follows.
            if (e.data === 2) myQueue.pause();
          },
          onAutoplayBlocked: () => setHint(tr("radio.tapSound")),
          // A video that may not play here: go on with the next one.
          onError: () => myQueue.next(),
        },
      });
    });
    return () => {
      gone = true;
    };
  }, [song]);

  useEffect(() => {
    const p = player.current;
    if (!ready || !p) return;
    try {
      if (!song) {
        loaded.current = null;
        p.stopVideo();
      } else if (ad) {
        p.stopVideo();
      } else if (loaded.current !== song.key) {
        loaded.current = song.key;
        played.current = false;
        p.loadVideoById({ videoId: song.video_id });
      } else if (playing) p.playVideo();
      else p.pauseVideo();
    } catch {}
  }, [ready, song, playing, ad]);

  // Some phones miss the player's "ended" message: look every second, so the queue always moves on.
  useEffect(() => {
    if (!song || ad) return;
    const t = setInterval(() => {
      try {
        if (played.current && player.current?.getPlayerState() === 0) {
          played.current = false;
          myQueue.ended();
        }
      } catch {}
    }, 1000);
    return () => clearInterval(t);
  }, [song, ad]);

  useEffect(
    () => () => {
      try {
        player.current?.destroy();
      } catch {}
      player.current = null;
      myQueue.stop();
    },
    [],
  );

  const open = Boolean(song) && mode === "mine";
  return (
    <div aria-hidden={!open} data-my-screen className={cn("grid transition-[grid-template-rows,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]", open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
      <div className="min-h-0 overflow-hidden">
        <div className="flex flex-col gap-2 px-3 pb-3">
          <div className="relative aspect-video min-h-[200px] w-full overflow-hidden rounded-[18px] ring-1 ring-white/10">
            <div ref={mount} className="absolute inset-0 [&>iframe]:size-full" />
          </div>
          {ad && <p role="status" className="px-1 text-center text-[13px] leading-[18px] font-semibold text-white"><T k="mine.adNow" /></p>}
          {hint && !ad && <p role="status" className="px-1 text-center text-[13px] leading-[18px] font-semibold text-white">{hint}</p>}
        </div>
      </div>
    </div>
  );
}

/** The person's own songs: tap one to play it, drag the two lines to change the order, X takes it out. */
export function MyQueueList() {
  useLang();
  const { songs, current } = useMyQueue();
  return (
    <section aria-label={tr("mine.ownQueue")} className="kp-fade-in flex flex-col gap-3.5">
      <h3 className="-mb-1 text-[13px] leading-[18px] font-semibold tracking-[0.06em] text-muted uppercase">
        <T k="mode.mine" />
        {songs.length > 0 && <span className="font-medium tracking-normal normal-case"> · {songs.length === 1 ? tr("queue.count1") : tr("queue.count", { n: songs.length })}</span>}
      </h3>
      {songs.length ? (
        <StepperList>
          {songs.map((song, i) => (
            <MyTile key={song.key} song={song} order={i} on={song.key === current} />
          ))}
        </StepperList>
      ) : (
        <div className="kp-card flex flex-col gap-1">
          <p className="text-[17px] leading-6 font-semibold text-ink"><T k="mine.empty" /></p>
          <p className="text-[15px] leading-5 text-muted"><T k="mine.emptyHint" /></p>
        </div>
      )}
    </section>
  );
}

const GAP = 10; // the space between two tiles in StepperList

function MyTile({ song, order, on }: { song: MySong; order: number; on: boolean }) {
  useLang();
  const { play, playing } = useMyPlay();
  const { ad } = useMyQueue();
  const row = useRef<HTMLLIElement>(null);
  const from = useRef<number | null>(null);
  const [lift, setLift] = useState<number | null>(null);

  // The tile follows the finger; each time it passes half of its neighbour, the two change places.
  const move = (e: PointerEvent) => {
    if (from.current === null || !row.current) return;
    const step = row.current.offsetHeight + GAP;
    let dy = e.clientY - from.current;
    const last = (row.current.parentElement?.querySelectorAll("[data-my-song]").length ?? 1) - 1;
    if (Math.abs(dy) > step / 2) {
      const by = dy > 0 ? 1 : -1;
      if (order + by >= 0 && order + by <= last) {
        myQueue.move(song.key, by);
        from.current += by * step;
        dy -= by * step;
      }
    }
    if (order === 0) dy = Math.max(dy, -8);
    if (order === last) dy = Math.min(dy, 8);
    setLift(dy);
  };
  const drop = () => {
    from.current = null;
    setLift(null);
  };
  const keys = (e: KeyboardEvent) => {
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    e.preventDefault();
    myQueue.move(song.key, e.key === "ArrowUp" ? -1 : 1);
  };
  const quiet = on ? "text-white/80" : "text-muted";
  return (
    <li ref={row} data-my-song style={lift === null ? undefined : { transform: `translateY(${lift}px)` }} className={cn("flex items-start gap-2", lift !== null && "relative z-20")}>
      <span data-step className={cn("relative z-10 mt-7 grid size-6 shrink-0 place-items-center rounded-full border-2 border-accent text-[11px] leading-none font-semibold tabular-nums", on ? "bg-accent text-white" : "bg-white text-accent")}>
        {order + 1}
      </span>
      <div className={cn("card flex min-w-0 flex-1 items-stretch gap-1 py-3 ps-3 pe-1", on && "bg-accent! text-white", lift !== null && "shadow-[0_8px_24px_rgb(0_13_51/0.22)]")}>
        <button type="button" aria-label={tr("mine.playSong", { title: song.title })} aria-pressed={on && playing} onClick={() => play(song.key)} className="flex min-w-0 flex-1 cursor-pointer items-start gap-3 text-start">
          <VideoThumb cover={song.thumbnail_url} seconds={song.duration_seconds} />
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <MarqueeTitle className={cn("text-[15px] leading-5 font-semibold", on ? "text-white" : "text-ink")}>{song.title}</MarqueeTitle>
            <span className={cn("block truncate text-[13px] leading-4", on ? "text-white/75" : "text-muted")}>{song.channel_title}</span>
            {on && (
              <span className="mt-0.5 flex items-center gap-2">
                <span className="rounded-full bg-white px-2 py-0.5 text-[11px] leading-4 font-semibold tracking-[0.04em] text-accent uppercase">{ad ? tr("ad.label") : playing ? tr("tag.playing") : tr("tag.paused")}</span>
                {playing && <MiniBars />}
              </span>
            )}
          </span>
        </button>
        <span className="-my-3 flex w-10 shrink-0 flex-col">
          <button type="button" aria-label={tr("mine.remove", { title: song.title })} onClick={() => myQueue.remove(song.key)} className={cn("grid flex-1 cursor-pointer place-items-center", quiet)}>
            <X aria-hidden className="size-[18px]" />
          </button>
          <button
            type="button"
            aria-label={tr("mine.reorder", { title: song.title })}
            onKeyDown={keys}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              from.current = e.clientY;
              setLift(0);
            }}
            onPointerMove={move}
            onPointerUp={drop}
            onPointerCancel={drop}
            onContextMenu={(e) => e.preventDefault()}
            className={cn("grid flex-1 cursor-grab touch-none place-items-center select-none [-webkit-touch-callout:none]", quiet)}
          >
            <Equal aria-hidden className="size-5" />
          </button>
        </span>
      </div>
    </li>
  );
}
