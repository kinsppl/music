"use client";

import {liveConfigured,musicApi,sessionSlug,Verification,guestId,useGuestAccount} from "./live-api";
import { Lock, Music } from "lucide-react"; // no design-system icons for a music note or a lock yet
import { useEffect, useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { ChevronLeft, HeartOutline, Search } from "@/components/icons";
import { BottomSheetTile } from "@/components/music/bottom-sheet";
import { DonateSheetContent } from "@/components/music/donate-sheet";
import { useSongRequest } from "@/components/music/player";
import { useTabs } from "@/components/music/tabs-context";
import { PrioritySheetContent } from "@/components/music/priority-sheet";
import { cn } from "@/lib/format";

type Pick = { title: string; artist: string };

/** Recommended worship songs to pick from, and to filter while typing. Christian worship only. Sample list: a real catalogue replaces it later. */
const SONGS: Pick[] = [
  { title: "Way Maker", artist: "Sinach" },
  { title: "Oceans (Where Feet May Fail)", artist: "Hillsong UNITED" },
  { title: "Good Good Father", artist: "Chris Tomlin" },
  { title: "Goodness of God", artist: "Bethel Music" },
  { title: "What a Beautiful Name", artist: "Hillsong Worship" },
  { title: "Graves Into Gardens", artist: "Elevation Worship" },
  { title: "10,000 Reasons (Bless the Lord)", artist: "Matt Redman" },
  { title: "Reckless Love", artist: "Cory Asbury" },
  { title: "How Great Is Our God", artist: "Chris Tomlin" },
  { title: "Amazing Grace (My Chains Are Gone)", artist: "Chris Tomlin" },
];

/** What people might write next to their request. Tapping one fills the note. */
const EXAMPLE_NOTES = [
  "For my mom, she loves this one",
  "Happy birthday to my brother!",
  "This song got me through a hard year",
  "For everyone here tonight",
];

const NOTE_LIMIT = 100;

/** Asking for another song sooner than this after the last one means watching the partner banners first. */
const REQUEST_GAP_MS = 5000;

/**
 * A liquid glass bar floating at the bottom of the screen. Tapping it opens a
 * panel above it with a list of songs; picking one lets you add an optional note
 * that is shown on your tile in the queue. A heart circle beside the bar opens
 * the donation bottom sheet.
 */
export function SongSearchBar(){return liveConfigured?<LiveSearch/>:<PreviewSearch/>;}
function LiveSearch(){
 const account=useGuestAccount();
 const [lastRequest,setLastRequest]=useState<string|null>(null),[priorityOpen,setPriorityOpen]=useState(false);
 async function promote(){if(!lastRequest||!token||busy)return;setBusy(true);try{await musicApi('/api/sessions/'+encodeURIComponent(sessionSlug())+'/requests',{priority_id:lastRequest,token,guest_id:guestId()},account.token);setLastRequest(null);setPriorityOpen(false);setStatus('Song moved up');}catch(e){setStatus(e instanceof Error?e.message:'Priority unavailable');}finally{setBusy(false);setToken('');setRound(v=>v+1);}}
 const [selected,setSelected]=useState<string|null>(null),[messageNote,setMessageNote]=useState("");
 const [open,setOpen]=useState(false),[query,setQuery]=useState(""),[songs,setSongs]=useState<{video_id:string;title:string;channel_title:string}[]>([]),[token,setToken]=useState(""),[round,setRound]=useState(0),[busy,setBusy]=useState(false),[status,setStatus]=useState("");
 const wrap=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(!open)return;const outside=(e:PointerEvent)=>{if(wrap.current&&!wrap.current.contains(e.target as Node))setOpen(false);};const escape=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(false);};document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};},[open]);
 async function run(id?:string){if(!token||busy)return;setBusy(true);setStatus("");try{if(id){const result=await musicApi("/api/sessions/"+encodeURIComponent(sessionSlug())+"/requests",{video_id:id,token,guest_id:guestId(),note:messageNote.trim()},account.token);setLastRequest(result.id);setSelected(null);setMessageNote("");setSongs([]);setStatus("Song requested");}else{const d=await musicApi("/api/music/search",{query:query.trim(),token});setSongs(d.songs);if(!d.songs.length)setStatus("No playable songs found");}}catch(e){setStatus(e instanceof Error?e.message:"Request failed");}finally{setBusy(false);setToken("");setRound(v=>v+1);}}
 return <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/70 bg-app/55 pt-2.5 pb-[max(16px,env(safe-area-inset-bottom))] backdrop-blur-xl backdrop-saturate-150"><div ref={wrap} className="relative mx-auto max-w-[430px] px-4">{open&&<div className="liquid-glass absolute bottom-full right-4 left-4 mb-4 max-h-[min(62dvh,540px)] overflow-y-auto overscroll-contain rounded-[28px] bg-white/85! p-3 text-ink"><button onClick={()=>setOpen(false)} className="float-right">Close</button><p role="status">{status}</p>{account.configured&&<button type="button" className="mb-2 text-sm text-accent" onClick={account.token?account.signOut:account.signIn}>{account.token?"Sign out":"Sign in with Google (optional)"}</button>}<Verification key={round} onToken={setToken}/>{lastRequest&&<button type="button" disabled={!token||busy} className="ios-btn mt-2 w-full" onClick={()=>setPriorityOpen(v=>!v)}>Move my song up</button>}{priorityOpen&&lastRequest&&<PrioritySheetContent onUnlock={()=>void promote()}/>}<button disabled={!token||busy||!query.trim()} onClick={()=>void run()} className="ios-btn ios-filled mt-2 w-full">Search YouTube</button>{selected&&<div className="flex flex-col gap-2 py-3"><p className="font-semibold">{songs.find(s=>s.video_id===selected)?.title}</p><label className="text-sm">Optional voice message (reviewed before broadcast)<textarea value={messageNote} onChange={e=>setMessageNote(e.target.value)} maxLength={100} rows={2} className="block w-full rounded-xl border p-2"/></label><button disabled={!token||busy} onClick={()=>void run(selected)} className="ios-btn ios-filled h-12">Request song</button><button onClick={()=>setSelected(null)}>Back</button></div>}{!selected&&songs.map(s=><button key={s.video_id} disabled={!token||busy} onClick={()=>setSelected(s.video_id)} className="flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left active:bg-accent-tint"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-tint text-accent"><Music className="size-5"/></span><span className="min-w-0"><strong className="block truncate text-[16px]">{s.title}</strong><span className="block truncate text-[14px] text-muted">{s.channel_title}</span></span></button>)}</div>}<div className="flex gap-2"><form className="liquid-glass-clear bg-[rgb(8_14_32/0.74)]! [background-image:linear-gradient(180deg,rgb(255_255_255/0.2),rgb(255_255_255/0.03)_50%,rgb(255_255_255/0.1))]! border-white/30! shadow-[inset_0_0.5px_0.5px_rgb(255_255_255/0.5),0_8px_24px_rgb(0_0_0/0.32)]! flex h-14 min-w-0 flex-1 items-center gap-3 rounded-full pr-4 pl-2.5 text-white focus-within:ring-2 focus-within:ring-white" onSubmit={e=>{e.preventDefault();setOpen(true);void run();}}><span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-red-500 text-white"><Search className="size-5"/></span><input aria-label="Search or paste YouTube link" className="min-w-0 flex-1 bg-transparent text-[19px] text-white outline-none placeholder:text-white/70" type="search" placeholder="Search or paste YouTube link" value={query} onFocus={()=>setOpen(true)} onChange={e=>{setQuery(e.target.value);setSongs([]);setSelected(null);}}/></form><BottomSheetTile label="Donate" className="liquid-glass-clear bg-[rgb(8_14_32/0.74)]! [background-image:linear-gradient(180deg,rgb(255_255_255/0.2),rgb(255_255_255/0.03)_50%,rgb(255_255_255/0.1))]! border-white/30! shadow-[inset_0_0.5px_0.5px_rgb(255_255_255/0.5),0_8px_24px_rgb(0_0_0/0.32)]! grid size-14 cursor-pointer place-items-center rounded-full text-white transition-transform active:scale-95" sheet={<DonateSheetContent/>}><HeartOutline className="size-8"/></BottomSheetTile></div></div></div>;
}
function PreviewSearch() {
  const { setRequest } = useSongRequest();
  const { setActive } = useTabs();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<Pick | null>(null);
  const [note, setNote] = useState("");
  // The voice message is locked until the partner banners have been viewed. `round` starts the banner list fresh for each new request.
  const [voiceUnlocked, setVoiceUnlocked] = useState(false);
  const [round, setRound] = useState(0);
  // When the last request was sent, and a hidden button that opens the sheet shown when someone asks again too quickly.
  const lastSent = useRef<number | null>(null);
  const gateTrigger = useRef<HTMLButtonElement>(null);
  const [gateRound, setGateRound] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  // Close when tapping outside, or pressing Escape.
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (wrap.current && !wrap.current.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  const text = query.trim();
  const matches = SONGS.filter((song) => `${song.title} ${song.artist}`.toLowerCase().includes(text.toLowerCase()));
  const exact = SONGS.some((song) => song.title.toLowerCase() === text.toLowerCase());

  function choose(song: Pick) {
    setPicked(song);
    setNote("");
    setVoiceUnlocked(false);
    setRound((value) => value + 1);
  }

  function submitSearch(event: FormEvent) {
    event.preventDefault();
    setOpen(true);
    if (!text) return;
    // Enter picks the first match, or the words as typed when nothing matches.
    choose(matches[0] ?? { title: text, artist: "Requested song" });
  }

  // Sends the request. If it comes within 5 seconds of the last one, the partner banners sheet opens first and the request waits until it is unlocked.
  function send() {
    if (!picked) return;
    if (lastSent.current !== null && Date.now() - lastSent.current < REQUEST_GAP_MS) {
      setGateRound((value) => value + 1);
      gateTrigger.current?.click();
      return;
    }
    deliver();
  }

  function deliver() {
    if (!picked) return;
    lastSent.current = Date.now();
    // Show the Live Playlist tab first, so the new tile is on the page when it slides in.
    flushSync(() => setActive("request"));
    setRequest({ title: picked.title, artist: picked.artist, note: voiceUnlocked ? note.trim() : "" });
    setOpen(false);
    setPicked(null);
    setQuery("");
    setNote("");
    setVoiceUnlocked(false);
    input.current?.blur();
  }

  return (
    // The bottom bar: a blurred, lightly frosted strip across the whole width, so the page blurs as it scrolls under it. The search field and the heart on it are a darker liquid glass, so they stand out.
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/70 bg-app/55 pt-2.5 pb-[max(16px,env(safe-area-inset-bottom))] backdrop-blur-xl backdrop-saturate-150">
      <div className="mx-auto w-full max-w-[430px] px-4">
      <div ref={wrap} className="relative">
        {open && (
          <div
            id="song-panel"
            className="liquid-glass pointer-events-auto absolute right-0 bottom-full left-0 mb-4 max-h-[min(62dvh,540px)] overflow-y-auto overscroll-contain rounded-[28px] bg-white/85! p-3 text-ink"
          >
            {picked ? (
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPicked(null)}
                    aria-label="Back to the song list"
                    className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full bg-accent-tint text-accent active:scale-95"
                  >
                    <ChevronLeft className="size-6" aria-hidden />
                  </button>
                  <div className="min-w-0">
                    <p className="truncate text-[16px] leading-6 font-semibold">{picked.title}</p>
                    <p className="truncate text-[14px] leading-5 text-muted">{picked.artist}</p>
                  </div>
                </div>
                {/* Step 2: an optional message. It plays as audio (text to voice) when the song is up next. Locked until the partner banners are viewed. */}
                <div className="flex flex-col gap-2">
                  <p className="text-[14px] leading-5 font-semibold">
                    Add a voice message <span className="font-normal text-muted">(optional)</span>
                  </p>
                  <p className="text-[13px] leading-[18px] text-muted">Write a short text. It plays as audio when your song is up next.</p>
                  {voiceUnlocked ? (
                    <>
                      <label className="flex flex-col gap-1.5">
                        <span className="sr-only">Your voice message</span>
                        <textarea
                          value={note}
                          onChange={(event) => setNote(event.target.value.slice(0, NOTE_LIMIT))}
                          rows={2}
                          placeholder="For my mom, she loves this one"
                          className="w-full resize-none rounded-2xl border border-line bg-white px-3.5 py-2.5 text-[16px] leading-6 outline-none placeholder:text-muted focus-visible:ring-2 focus-visible:ring-accent"
                        />
                        <span className="self-end text-[12px] leading-4 text-muted tabular-nums">
                          {note.length}/{NOTE_LIMIT}
                        </span>
                      </label>
                      <div>
                        <p className="text-[13px] leading-[18px] text-muted">People write things like:</p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {EXAMPLE_NOTES.map((example) => (
                            <button
                              key={example}
                              type="button"
                              onClick={() => setNote(example)}
                              className="cursor-pointer rounded-full bg-accent-tint px-3 py-1.5 text-left text-[13px] leading-[18px] text-accent active:scale-95"
                            >
                              {example}
                            </button>
                          ))}
                        </div>
                      </div>
                    </>
                  ) : (
                    // Tapping this opens the partner banners sheet. Viewing all of them unlocks the text box.
                    <BottomSheetTile
                      label="Add a voice message. Opens a list of partner banners to unlock it"
                      className="filter-pill lit-pill h-10 w-full cursor-pointer gap-2 px-4 text-[15px] leading-5"
                      sheet={<PrioritySheetContent key={round} unlocks="your voice message" cta="Unlock my voice message" onUnlock={() => setVoiceUnlocked(true)} />}
                    >
                      <Lock className="size-4" aria-hidden />
                      Add a voice message
                    </BottomSheetTile>
                  )}
                </div>
                <button type="button" onClick={send} className="ios-btn ios-filled h-12 w-full cursor-pointer text-[16px] leading-6 font-medium">
                  Request song
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-1">
                <p className="px-2 pt-1 pb-1 text-[13px] leading-[18px] font-semibold text-muted">{text ? "Worship songs" : "Recommended worship songs"}</p>
                {text && !exact && (
                  <button type="button" onClick={() => choose({ title: text, artist: "Requested song" })} className="flex cursor-pointer items-center gap-3 rounded-2xl px-2 py-2 text-left active:bg-accent-tint">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                      <Search className="size-5" aria-hidden />
                    </span>
                    <span className="min-w-0 text-[16px] leading-6 font-semibold">Request &ldquo;{text}&rdquo;</span>
                  </button>
                )}
                {matches.map((song) => (
                  <button key={song.title} type="button" onClick={() => choose(song)} className="flex cursor-pointer items-center gap-3 rounded-2xl px-2 py-2 text-left active:bg-accent-tint">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-tint text-accent">
                      <Music className="size-5" aria-hidden />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[16px] leading-6 font-semibold">{song.title}</span>
                      <span className="block truncate text-[14px] leading-5 text-muted">{song.artist}</span>
                    </span>
                  </button>
                ))}
                {matches.length === 0 && text && <p className="px-2 py-1 text-[13px] leading-[18px] text-muted">No worship song matches yet.</p>}
              </div>
            )}
          </div>
        )}
        {/* Opened by code (never seen): the banners sheet for a request that comes too soon after the last one. */}
        <BottomSheetTile
          triggerRef={gateTrigger}
          label="Unlock another request. Opens a list of partner banners"
          className="hidden"
          sheet={
            <PrioritySheetContent
              key={gateRound}
              unlocks="your request"
              cta="Unlock my request"
              intro="You asked for a song a moment ago. View the banners to request another one right away."
              onUnlock={deliver}
            />
          }
        >
          Unlock another request
        </BottomSheetTile>
        <div className="pointer-events-auto flex items-center gap-2.5">
          <form
            role="search"
            onSubmit={submitSearch}
            className={cn(
              "liquid-glass-clear bg-[rgb(8_14_32/0.74)]! [background-image:linear-gradient(180deg,rgb(255_255_255/0.2),rgb(255_255_255/0.03)_50%,rgb(255_255_255/0.1))]! border-white/30! shadow-[inset_0_0.5px_0.5px_rgb(255_255_255/0.5),0_8px_24px_rgb(0_0_0/0.32)]! flex h-14 min-w-0 flex-1 items-center gap-3 rounded-full pr-4 pl-2.5 text-white focus-within:ring-2 focus-within:ring-white",
            )}
          >
            <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-red-500 text-white">
              <Search className="size-5" />
            </span>
            <input
              ref={input}
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPicked(null);
                setOpen(true);
              }}
              onFocus={() => setOpen(true)}
              onClick={() => setOpen(true)}
              placeholder="Search and request a song"
              aria-label="Search and request a song"
              enterKeyHint="search"
              className="min-w-0 flex-1 bg-transparent text-[19px] text-white outline-none placeholder:text-white/70"
            />
          </form>
          <div className="shrink-0">
            <BottomSheetTile
              label="Donate. Opens the donation sheet"
              className="liquid-glass-clear bg-[rgb(8_14_32/0.74)]! [background-image:linear-gradient(180deg,rgb(255_255_255/0.2),rgb(255_255_255/0.03)_50%,rgb(255_255_255/0.1))]! border-white/30! shadow-[inset_0_0.5px_0.5px_rgb(255_255_255/0.5),0_8px_24px_rgb(0_0_0/0.32)]! grid size-14 cursor-pointer place-items-center rounded-full text-white transition-transform active:scale-95"
              sheet={<DonateSheetContent />}
            >
              <HeartOutline className="size-8" />
            </BottomSheetTile>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}
