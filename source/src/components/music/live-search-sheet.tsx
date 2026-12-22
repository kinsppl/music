"use client";

import Image from "next/image";

import { ClipboardPaste, Copy, CreditCard, Link2, Music, Pencil, Play, Share, Square, Undo2, X } from "lucide-react"; // no design-system icons for these yet
import { useCallback, useEffect, useRef, useState, type FormEvent, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import { Search } from "@/components/icons";
import { RingButton } from "@/components/music/ring-button";
import { BottomSheetTile, useSheetBack, useSheetGuard } from "@/components/music/bottom-sheet";
import { FounderSheetContent } from "@/components/music/founder-sheet";
import { ScrollChevron } from "@/components/music/scroll-chevron";
import { askForConsent, hasConsent } from "@/components/music/consent";
import { speakAnnouncement } from "@/components/music/announcement-speech";
import { cn } from "@/lib/format";
import { ExtrasNoticeSheet } from "@/components/music/extras-notices";
import { ListGhost } from "@/components/music/admin-menu";
import { useTabs } from "@/components/music/tabs-context";
import { guestId, musicApi, refreshQueue, rememberRequest, rememberVoice, sessionSlug, useGuestAccount, useLiveQueue, Verification } from "./live-api";
import { MUSIC_TABS, MusicTabBar } from "@/components/music/music-tabs";

type Found = { video_id: string; title: string; channel_title: string; thumbnail_url?: string | null; duration_seconds?: number };
type Pick = { title: string; artist: string };

/** Recommended worship songs shown first. Sample list: a real catalogue with saved YouTube links replaces it later. */
const SONGS: Pick[] = [
  { title: "Way Maker", artist: "Sinach" },
  { title: "Oceans (Where Feet May Fail)", artist: "Hillsong UNITED" },
  { title: "Good Good Father", artist: "Chris Tomlin" },
  { title: "Goodness of God", artist: "Bethel Music" },
  { title: "Graves Into Gardens", artist: "Elevation Worship" },
  { title: "Reckless Love", artist: "Cory Asbury" },
];

const EXAMPLE_NOTES = ["For my mom, she loves this one", "Happy birthday to my brother!", "For everyone here tonight", "Congrats to the happy couple!", "Thank you for the music!"];
const NOTE_LIMIT = 100;
/** Remembers the search-full state, so the sheet reopens when a guest comes back from YouTube. */
const MEMORY = "kinsmusic_link_backup";
/** A song picked just before the guest left to sign up, so it is still ready when they come back. */
const PENDING = "kinsmusic_pending_request";
/** How long the partner ad shows before the song can be added. */
const AD_SECONDS = 4; // the server waits the same time (backend/src/extras.mjs)
/** Price of one voice message, in dollars (CAD). */
const VOICE_PRICE = 1;

type Step = "song" | "pay" | "skipvoice" | "ad";
/** A voice message added to the request: free (signed-in daily one) or paid (a Stripe hold of $1). */
type Voice = { text: string; paid: "free" | "paid"; session?: string };


function isLink(text: string) {
  return /(youtube\.com|youtu\.be)\//i.test(text);
}

function isQuota(message: string) {
  return /quota|daily limit/i.test(message);
}

/**
 * The live search bar. Tapping it opens one bottom sheet that holds the whole request:
 * recommended songs, YouTube results, the optional voice message and the request button.
 * When the daily YouTube search is used up, the same sheet shows how to paste a link instead.
 */
export function LiveSearchSheet() {
  const opener = useRef<HTMLButtonElement>(null);
  // "Support us" in the snackbar opens the same sheet as the heart button.
  const founderOpener = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const open = () => founderOpener.current?.click();
    window.addEventListener("kinsmusic:open-founder", open);
    return () => window.removeEventListener("kinsmusic:open-founder", open);
  }, []);
  // The "Search and request a song" tile in the queue opens this same sheet.
  useEffect(() => {
    const open = () => {
      if (!hasConsent()) return askForConsent();
      opener.current?.click();
    };
    window.addEventListener("kinsmusic:open-search", open);
    return () => window.removeEventListener("kinsmusic:open-search", open);
  }, []);
  const [round, setRound] = useState(0);
  // Coming back from YouTube with the search-full state saved: open the sheet again.
  useEffect(() => {
    try {
      if (sessionStorage.getItem(MEMORY) || sessionStorage.getItem(PENDING)) opener.current?.click();
    } catch {}
  }, []);
  // A frosted bar behind the buttons: a full-width blurred rectangle, so the queue shows softly through it.
  return (
    <div data-bottom-bar className="fixed inset-x-0 bottom-0 z-40 border-t border-white/60 bg-[rgb(242_242_247/0.72)] pt-2 pb-[max(8px,env(safe-area-inset-bottom))] shadow-[0_-4px_24px_rgb(0_13_51/0.08)] backdrop-blur-md">
      {/* The page's scroll button, floating above this bar on the right. */}
      <div className="pointer-events-none absolute right-0 bottom-full left-0 mx-auto flex w-full max-w-[430px] justify-end pr-[max(1rem,env(safe-area-inset-right))] pb-3 pl-4 md:max-w-[1080px] land:max-w-[calc(1080px+2rem)]">
        <ScrollChevron scope="page" className="pointer-events-auto" />
      </div>
      {/* Upright: search on top, tabs under it. Sideways (land): one row lined up with the columns above,
          tabs on the left under the live card and search on the right under the queue. Margins clear the Dynamic Island. */}
      <div className="pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] land:mx-auto land:grid land:max-w-[calc(1080px+2rem)] land:grid-cols-[320px_minmax(0,1fr)] land:items-center land:gap-8 land:px-[max(1rem,env(safe-area-inset-left))]">
      <div className="pointer-events-auto mx-auto flex w-full max-w-[430px] items-center gap-2.5 px-4 land:order-2 land:max-w-none land:px-0">
        {/* The animated ring button (the same as "Get started") opens the search sheet. The keyboard waits until the search box is tapped. */}
        <RingButton
          label="Search and request a song"
          onClick={() => {
            if (!hasConsent()) return askForConsent();
            opener.current?.click();
          }}
          className="h-[48px]! w-auto min-w-0 flex-1 cursor-pointer justify-start! gap-3 pr-4! pl-1.5! text-left"
        >
          <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-[#000d33] text-white">
            <Search className="size-5" />
          </span>
          <span className="min-w-0 flex-1 truncate text-[16px] font-medium text-ink">Search and request a song</span>
        </RingButton>
        <BottomSheetTile
          triggerRef={opener}
          label="Search and request a song"
          className="hidden"
          sheet={<SheetBody key={round} onDone={() => setRound((v) => v + 1)} />}
        >
          Search and request a song
        </BottomSheetTile>
        <ExtrasNoticeSheet />
        {/* The about-and-donation sheet. Its heart button left the bar: the Support us buttons (More tab, snackbar) open it. */}
        <BottomSheetTile label="Support us. Opens the about and donation sheet" triggerRef={founderOpener} className="hidden" sheet={<FounderSheetContent />}>
          <span />
        </BottomSheetTile>
      </div>
      {/* The 3 tabs, under the search bar (search above, tabs below, like Apple Music's player above its tab bar). */}
      <nav aria-label="Sections" className="pointer-events-auto mx-auto mt-1.5 flex w-full max-w-[430px] px-4 land:order-1 land:mt-0 land:max-w-none land:px-0">
        <MusicTabBar tabs={MUSIC_TABS} />
      </nav>
      </div>
    </div>
  );
}

function SheetBody({ onDone }: { onDone: () => void }) {
  const account = useGuestAccount();
  const { setActive } = useTabs();
  const saved = (() => {
    try {
      return JSON.parse(sessionStorage.getItem(MEMORY) || "null") as { query: string } | null;
    } catch {
      return null;
    }
  })();
  const [query, setQuery] = useState(saved?.query ?? "");
  // Back from Stripe: the $1 hold is in place, so the message is attached.
  useEffect(() => {
    try {
      // A request that was waiting (sign-up, or a trip to Stripe): put it back, after the page has loaded.
      const waiting = JSON.parse(sessionStorage.getItem(PENDING) || "null") as { picked?: Found; note?: string; voice?: Voice | null } | null;
      if (waiting?.picked) {
        setPicked(waiting.picked);
        setNote(waiting.note ?? "");
        setVoice(waiting.voice ?? null);
        setRestored(true);
      }
      const url = new URL(location.href);
      const paid = url.searchParams.get("voice_session");
      // Back from Stripe without paying (they pressed back or cancel): ask about the message, same song on screen.
      if (!paid) {
        const left = JSON.parse(sessionStorage.getItem(PENDING) || "null") as { paying?: boolean } | null;
        if (left?.paying) setStep("skipvoice");
        return;
      }
      const saved = JSON.parse(sessionStorage.getItem(PENDING) || "null") as { picked: Found; note: string } | null;
      if (saved?.note) setVoice({ text: saved.note, paid: "paid", session: paid });
      url.searchParams.delete("voice_session");
      history.replaceState(null, "", url.pathname + url.search);
    } catch {}
  }, []);
  // Signed-in guests: how many free voice messages are left today (kept on the server).
  useEffect(() => {
    if (!account.token) return;
    musicApi("/api/extras/allowance", { guest_id: guestId() }, account.token)
      .then((d) => setFreeLeft(typeof d.voice_left === "number" ? d.voice_left : 0))
      .catch(() => setFreeLeft(0));
  }, [account.token]);
  const [full, setFull] = useState(Boolean(saved));
  const [link, setLink] = useState("");
  const [results, setResults] = useState<Found[]>([]);
  // Recommended songs: the auto playlist (real YouTube videos, already checked), so a tap goes straight to the request step.
  const { queue: liveQueue } = useLiveQueue();
  const recommended: Found[] = (liveQueue?.defaults || []).filter((d) => d.video_id).map((d) => ({ video_id: d.video_id as string, title: d.title, channel_title: d.channel_title, thumbnail_url: d.thumbnail_url, duration_seconds: d.duration_seconds }));
  const [picked, setPicked] = useState<Found | null>(null);
  // Back from Stripe without paying (they pressed back or cancel): ask about the message, same song on screen.
  const [step, setStep] = useState<Step>("song");
  // The song that was just added: shows the confirmation screen.
  const [done, setDone] = useState<Found | null>(null);
  const [voice, setVoice] = useState<Voice | null>(null);
  const [freeLeft, setFreeLeft] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [restored, setRestored] = useState(false);
  const [token, setToken] = useState("");
  const [round, setRound] = useState(0);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  function remember(on: boolean, q = query) {
    try {
      if (on) sessionStorage.setItem(MEMORY, JSON.stringify({ query: q }));
      else sessionStorage.removeItem(MEMORY);
    } catch {}
  }

  async function search(text: string, autoPick = false) {
    const q = text.trim();
    if (!q || busy) return;
    if (!token) {
      setStatus("One moment, checking your connection…");
      return;
    }
    setBusy(true);
    setStatus("");
    try {
      const d = await musicApi("/api/music/search", { query: q, token, guest_id: guestId() });
      setResults(d.songs);
      // Show the top result: the list scrolls back to the top of the sheet.
      root.current?.closest("dialog")?.scrollTo({ top: 0, behavior: "smooth" });
      // A pasted link or a recommended song: go straight to the request step.
      if (d.songs.length && (autoPick || isLink(q))) setPicked(d.songs[0]);
      if (!d.songs.length) setStatus(full ? "That link didn't work. Copy the link again from YouTube." : "No playable songs found. Try other words.");
    } catch (e) {
      const message = e instanceof Error ? e.message : "Search unavailable";
      if (isQuota(message)) {
        setResults([]);
        setFull(true);
        remember(true, q);
      } else setStatus(message);
    } finally {
      setBusy(false);
      setToken("");
      setRound((v) => v + 1);
    }
  }

  // Signed-in guests skip the ad. Everyone else sees one partner ad first.
  function requestTapped() {
    const text = note.trim();
    // A message typed but not paid for yet: free if a signed-in guest still has today's, otherwise the $1 step.
    if (text && !voice) {
      if (account.token && (freeLeft ?? 0) > 0) {
        const v: Voice = { text, paid: "free" };
        setVoice(v);
        void request(undefined, "", v);
      } else void payForMessage();
      return;
    }
    goOn(voice);
  }

  // Signed-in guests skip the ad. Everyone else sees one partner ad first.
  function goOn(v: Voice | null) {
    if (account.token) void request(undefined, "", v);
    else setStep("ad");
  }

  // Leaving the $1 step asks first: add the song without the message, or go back and pay.
  function withoutMessage() {
    try {
      sessionStorage.removeItem(PENDING);
    } catch {}
    setNote("");
    setVoice(null);
    setStep("song");
    goOn(null);
  }

  function signUpToSkip() {
    try {
      sessionStorage.setItem(PENDING, JSON.stringify({ picked, note, voice }));
    } catch {}
    account.signIn();
  }

  async function payForMessage() {
    if (!picked || busy) return;
    setBusy(true);
    setStatus("");
    try {
      sessionStorage.setItem(PENDING, JSON.stringify({ picked, note: note.trim(), voice: null, paying: true }));
      const d = await musicApi("/api/voice/checkout", { guest_id: guestId(), note: note.trim(), return_url: location.href.split("#")[0] }, account.token || undefined);
      location.assign(d.url);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Payment unavailable. Try again.");
      setBusy(false);
    }
  }

  async function request(_event?: MouseEvent<HTMLButtonElement>, adTicket = "", voiceNow: Voice | null | undefined = undefined) {
    const v = voiceNow === undefined ? voice : voiceNow;
    if (!picked || busy) return;
    if (!token) {
      setStatus("One moment, checking your connection…");
      return;
    }
    setBusy(true);
    try {
      const result = await musicApi("/api/sessions/" + encodeURIComponent(sessionSlug()) + "/requests", { video_id: picked.video_id, token, guest_id: guestId(), note: v?.text ?? "", voice_paid: v?.paid ?? null, voice_session: v?.session ?? null, ad_ticket: adTicket || undefined }, account.token);
      if (result?.id) rememberRequest(result.id);
      if (result?.id && v?.text) rememberVoice(result.id, v.text);
      try {
        sessionStorage.removeItem(PENDING);
      } catch {}
      remember(false);
      // No success screen: close the sheet, switch to the Live Playlist tab, load the queue, then the
      // page scrolls to the new song and a one-line snackbar says it was added (see LiveAddedSnack).
      refreshQueue();
      flushSync(() => setActive("request"));
      root.current?.closest("dialog")?.close();
      if (result?.id) window.dispatchEvent(new CustomEvent("kinsmusic:added", { detail: { id: String(result.id) } }));
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Request failed");
    } finally {
      setBusy(false);
      setToken("");
      setRound((v) => v + 1);
    }
  }

  async function pasteFromClipboard() {
    try {
      const text = await navigator.clipboard.readText();
      setLink(text);
      void search(text);
    } catch {
      setStatus("Press and hold the box, then tap Paste.");
    }
  }

  const unpick = useCallback(() => setPicked(null), []);
  const toSong = useCallback(() => setStep("song"), []);
  const toPay = useCallback(() => setStep("pay"), []);
  const askSkip = useCallback(() => setStep("skipvoice"), []);
  const guardPay = useCallback(() => {
    setStep("skipvoice");
    return true;
  }, []);
  // Closing the sheet starts it fresh next time (unless the guest is away getting a link from YouTube).
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const dialog = root.current?.closest("dialog");
    if (!dialog) return;
    const reset = () => {
      let away = false;
      try {
        away = Boolean(sessionStorage.getItem(MEMORY));
      } catch {}
      if (away) return;
      setPicked(null);
      setDone(null);
      setStep("song");
      setVoice(null);
      setResults([]);
      setQuery("");
      setLink("");
      setNote("");
      setStatus("");
    };
    dialog.addEventListener("close", reset);
    return () => dialog.removeEventListener("close", reset);
  }, []);
  useSheetBack(step === "pay" ? askSkip : step === "skipvoice" ? toPay : step !== "song" ? toSong : picked ? unpick : null);
  useSheetGuard(step === "pay" ? guardPay : null);

  const youtube = "https://www.youtube.com/results?search_query=" + encodeURIComponent(query.trim() || "worship songs");

  return (
    <div ref={root} className="flex flex-col gap-4">
      <Verification key={round} quiet onToken={setToken} />

      {done ? (
        <section className="flex flex-col items-center gap-3 py-6 text-center" role="status" aria-live="polite">
          <span aria-hidden className="grid size-14 place-items-center rounded-full bg-[#000d33] text-white">
            <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5 10 17.5 19 7" /></svg>
          </span>
          <h2 className="text-[22px] leading-7 font-semibold tracking-[-0.01em] text-ink">You&apos;re in the queue!</h2>
          <p className="max-w-[320px] text-[16px] leading-6 text-body">
            <span className="font-semibold text-ink">{done.title}</span> will play after the songs ahead of it. Keep this page open to hear it on your phone.
          </p>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.closest("dialog")?.close();
              onDone();
            }}
            className="b primary big mt-3 w-full cursor-pointer"
          >
            See the queue
          </button>
          <button type="button" onClick={() => { setDone(null); setPicked(null); setStep("song"); setVoice(null); setNote(""); }} className="b secondary w-full cursor-pointer">
            Request another song
          </button>
        </section>
      ) : picked && step === "ad" ? (
        <AdStep song={picked} busy={busy} status={status} onAdd={(ticket) => void request(undefined, ticket)} onSignUp={signUpToSkip} />
      ) : picked && step === "skipvoice" ? (
        <div className="flex flex-col gap-4">
          <SongHeader song={picked} />
          <div>
            <p className="text-[20px] leading-[26px] font-semibold text-ink">Skip the voice message?</p>
            <p className="mt-1 text-[14px] leading-5 text-muted">Your song still goes in the queue. Only the message is left out, and you aren&rsquo;t charged.</p>
          </div>
          <button type="button" disabled={busy} onClick={withoutMessage} className="b primary big w-full">
            Add my song without it
          </button>
          {note.trim() && <p className="kp-card m-0 text-[14px] leading-5 text-body italic">&ldquo;{note.trim()}&rdquo;</p>}
          <button type="button" disabled={busy} onClick={() => void payForMessage()} className="b secondary w-full cursor-pointer">
            Keep my message · pay ${VOICE_PRICE}
          </button>
        </div>
      ) : picked && step === "pay" ? (
        <PayStep song={picked} note={note} busy={busy} status={status} onPay={() => void payForMessage()} />
      ) : picked ? (
        <div className="flex flex-col gap-4">
          <SongHeader song={picked} />
          {voice ? (
            <div className="kp-card flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[14px] leading-5 font-semibold text-ink">Your voice message</span>
                <span className="kp-tag ok">{voice.paid === "free" ? "Free today" : `Paid $${VOICE_PRICE}`}</span>
              </div>
              <p className="text-[14px] leading-5 text-body italic">&ldquo;{voice.text}&rdquo;</p>
              {voice.paid === "free" && (
                <button type="button" onClick={() => setVoice(null)} className="b text compact self-start">
                  <Pencil className="size-4" aria-hidden />
                  Change message
                </button>
              )}
            </div>
          ) : (
            <VoiceBox note={note} setNote={setNote} signedIn={Boolean(account.token)} freeLeft={freeLeft} />
          )}
          <button type="button" disabled={busy} onClick={requestTapped} className="b primary big w-full">
            {!voice && note.trim() && !(account.token && (freeLeft ?? 0) > 0) ? `Request song · $${VOICE_PRICE}` : "Request song · Free"}
          </button>
          {account.token && restored && <p className="kp-help m-0! text-center">You&rsquo;re signed in: no ads, plus 1 free move up and 1 free voice message a day.</p>}
          <p role="status" className="text-[13px] text-muted empty:hidden">{status}</p>
        </div>
      ) : full ? (
        <div className="flex flex-col gap-3">
          <div className="kp-card">
            <span className="kp-tag wait">Search is full for today</span>
            <p className="mt-2 text-[14px] leading-5 text-muted">You can still request any song. Get its link from YouTube and paste it here.</p>
          </div>
          <ol className="grid grid-cols-3 gap-2">
            {[
              { icon: Share, text: "Tap Share" },
              { icon: Copy, text: "Tap Copy link" },
              { icon: Undo2, text: "Come back here" },
            ].map(({ icon: Icon, text }, i) => (
              <li key={text} className="kp-card flex flex-col items-center gap-1.5 px-2! py-3! text-center">
                <span className="grid size-9 place-items-center rounded-full bg-accent-tint text-accent">
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="text-[13px] leading-[18px]">
                  {i + 1}. {text}
                </span>
              </li>
            ))}
          </ol>
          <a href={youtube} target="_blank" rel="noopener noreferrer" onClick={() => remember(true)} className="b secondary w-full cursor-pointer gap-2">
            <Search className="size-5" aria-hidden />
            Open YouTube{query.trim() ? `: “${query.trim()}”` : ""}
          </a>
          <form
            className="flex flex-col gap-2"
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              void search(link);
            }}
          >
            <label className="kp-label" htmlFor="song-link">
              Paste the link
            </label>
            <div className="relative">
              <Link2 className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted" aria-hidden />
              <input id="song-link" value={link} onChange={(e) => {
                  setLink(e.target.value);
                  if (isLink(e.target.value)) void search(e.target.value);
                }} inputMode="url" enterKeyHint="go" placeholder="youtu.be/…" className="kp-input pl-12! text-[16px]!" />
            </div>
            <button type="button" onClick={() => void pasteFromClipboard()} className="b secondary w-full cursor-pointer gap-2">
              <ClipboardPaste className="size-5" aria-hidden />
              Paste link
            </button>
            <p className="kp-help m-0!">The song opens as soon as the link is in.</p>
          </form>
          <p role="status" className="text-[13px] text-muted">{status}</p>
          <SongList songs={results} onPick={setPicked} />
        </div>
      ) : (
        <div className="flex min-h-[60dvh] flex-col gap-3">
          <p role="status" className="text-[13px] text-muted empty:hidden">{status}</p>
          {busy && !picked ? (
            <>
              <p className="px-2 text-[13px] leading-[18px] font-semibold text-muted">From YouTube</p>
              <ListGhost thumb="w-[96px] rounded-xl!" tile="px-2 py-2" />
            </>
          ) : results.length ? (
            <>
              <p className="px-2 text-[13px] leading-[18px] font-semibold text-muted">From YouTube</p>
              <div key={results[0]?.video_id} className="kp-fade-in"><SongList songs={results} onPick={setPicked} /></div>
            </>
          ) : (
            <>
              <p className="px-2 text-[13px] leading-[18px] font-semibold text-muted">Recommended songs</p>
              {recommended.length ? (
                <SongList songs={recommended} onPick={setPicked} />
              ) : (
              <div className="flex flex-col gap-1">
                {SONGS.map((song) => (
                  <button
                    key={song.title}
                    type="button"
                    onClick={() => {
                      setQuery(`${song.title} ${song.artist}`);
                      void search(`${song.title} ${song.artist}`, true);
                    }}
                    className="flex cursor-pointer items-center gap-3 rounded-2xl px-2 py-2 text-left active:bg-accent-tint"
                  >
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-tint text-accent">
                      <Music className="size-5" aria-hidden />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[16px] leading-6 font-semibold">{song.title}</span>
                      <span className="block truncate text-[14px] leading-5 text-muted">{song.artist}</span>
                    </span>
                  </button>
                ))}
              </div>
              )}
            </>
          )}
          {/* The search box sits at the bottom of the sheet, on top of the keyboard; songs scroll above it. */}
          <div className="sticky bottom-0 z-10 -mx-4 mt-auto bg-app/95 px-4 pt-2 pb-[max(10px,env(safe-area-inset-bottom))] backdrop-blur-md">
            <form
              role="search"
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                // Close the keyboard so the results above can be seen and scrolled.
                (document.activeElement as HTMLElement | null)?.blur();
                void search(query);
              }}
              className="relative"
            >
              {/* The same animated ring and size as the search button at the bottom of the page. */}
              <RingButton box className="h-[53px]! w-full cursor-text justify-start! gap-3 pr-1.5! pl-1.5! text-left">
                <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-[#000d33] text-white">
                  <Search className="size-5" />
                </span>
                <input
                  type="search"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setResults([]);
                  }}
                  enterKeyHint="search"
                  placeholder="Search a song or paste a link"
                  aria-label="Search a song or paste a YouTube link"
                  className="min-w-0 flex-1 bg-transparent text-[16px] font-medium text-ink outline-none placeholder:text-ink [&::-webkit-search-cancel-button]:hidden"
                />
                {query.trim() && (
                  <button type="submit" disabled={busy} className="shrink-0 cursor-pointer rounded-full bg-ink px-4 py-2 text-[14px] leading-5 font-semibold text-white disabled:opacity-60">
                    {busy ? "Searching…" : "Search"}
                  </button>
                )}
              </RingButton>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/** The song's YouTube picture, 16:9 with rounded corners, the same pictures the queue uses. */
function Thumb({ id, url, seconds, className }: { id: string; url?: string | null; seconds?: number; className?: string }) {
  return (
    <span className={cn("relative block aspect-video w-[96px] shrink-0 overflow-hidden rounded-xl bg-accent-tint", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- YouTube's own pictures */}
      <img src={url || `https://i.ytimg.com/vi/${id}/mqdefault.jpg`} alt="" loading="lazy" className="size-full object-cover" />
      {seconds ? <span className="absolute right-1 bottom-1 rounded-[4px] bg-black/75 px-1 text-[11px] leading-4 font-semibold text-white tabular-nums">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</span> : null}
    </span>
  );
}

function SongList({ songs, onPick }: { songs: Found[]; onPick: (song: Found) => void }) {
  return (
    <div className="flex flex-col gap-1">
      {songs.map((s) => (
        <button key={s.video_id} type="button" onClick={() => onPick(s)} className="flex w-full cursor-pointer items-center gap-3 rounded-2xl px-2 py-2 text-left active:bg-accent-tint">
          <Thumb id={s.video_id} url={s.thumbnail_url} seconds={s.duration_seconds} />
          <span className="min-w-0">
            <strong className="line-clamp-2 text-[15px] leading-5">{s.title}</strong>
            <span className="block truncate text-[13px] leading-[18px] text-muted">{s.channel_title}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

/**
 * The step before a song is queued: a thin "skip ads" banner, the square partner ad, and a floating
 * button at the bottom that the guest holds down for 5 seconds to add the song.
 */
function AdStep({ busy, status, onAdd, onSignUp }: { song: Found; busy: boolean; status: string; onAdd: (adTicket: string) => void; onSignUp: () => void }) {
  // The server gives a ticket when this step opens, and only accepts it 4 seconds later.
  const [ticket, setTicket] = useState<string | null>(null);
  useEffect(() => {
    musicApi("/api/ads/ticket", { guest_id: guestId() })
      .then((d) => setTicket(typeof d.ticket === "string" ? d.ticket : ""))
      .catch(() => setTicket(""));
  }, []);
  const { queue } = useLiveQueue();
  const ad = (queue?.ads || []).find((a) => /^https:\/\//.test(a.banner_url) && /^https:\/\//.test(a.destination_url));
  // The demo shows until the guest presses the real button; the ad shows only while they hold it.
  const [holding, setHolding] = useState(false);
  const showAd = holding || busy;
  return (
    <div className="flex flex-col gap-3">
      <button type="button" onClick={onSignUp} className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-full bg-accent-tint px-4 py-2 text-left">
        <span className="text-[14px] leading-5 font-semibold text-ink">Skip ads for free</span>
        <span className="text-[14px] leading-5 font-semibold text-accent underline underline-offset-2">Sign up</span>
      </button>
      {/* One square spot: the hold demo, or the ad while the button is held. Both stay mounted so the ad picture is ready. */}
      <div className="relative aspect-square w-full">
        <div className={cn("absolute inset-0 transition-opacity duration-200", showAd ? "pointer-events-none opacity-0" : "opacity-100")} aria-hidden={showAd}>
          <HoldDemo />
        </div>
        <div className={cn("absolute inset-0 transition-opacity duration-200", showAd ? "opacity-100" : "pointer-events-none opacity-0")} aria-hidden={!showAd}>
          {ad ? (
            <a href={ad.destination_url} target="_blank" rel="noopener noreferrer sponsored" tabIndex={showAd ? 0 : -1} aria-label={`Ad from ${ad.business_name}. Opens their website`} className="kp-card relative block size-full overflow-hidden p-0!">
              {/* eslint-disable-next-line @next/next/no-img-element -- reviewed partner banners come from storage */}
              <img src={ad.banner_url} alt={ad.business_name} className="block size-full object-cover" />
              <span className="absolute top-2 left-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] leading-4 font-semibold text-white">Ad</span>
            </a>
          ) : (
            <a href="https://www.kinsppl.com" target="_blank" rel="noopener noreferrer" tabIndex={showAd ? 0 : -1} aria-label="Kinsppl, Experience Everything. Opens kinsppl.com" className="@container relative block size-full overflow-hidden rounded-[22px] bg-[#cfe6fb]">
              {/* The picnic picture, cropped so the people sit along the bottom; the sky fades to a soft haze at the top so the navy text reads clearly. */}
              <Image src="/music/ad-picnic.webp" alt="" fill sizes="(max-width: 430px) 100vw, 400px" className="object-cover object-bottom" />
              <span aria-hidden className="absolute inset-x-0 top-0 h-[62%] bg-[linear-gradient(to_bottom,rgb(240_247_255/0.96)_0%,rgb(234_244_255/0.9)_70%,rgb(234_244_255/0)_100%)]" />
              <span className="relative flex flex-col items-center gap-[1.6cqw] px-[6cqw] pt-[9cqw] text-center text-[#1b3566]">
                {/* The full kinsppl wordmark, in the middle. */}
                <Image src="/music/kinsppl-wordmark.webp" alt="kinsppl" width={1200} height={376} sizes="220px" className="h-auto w-[48%]" />
                <span className="mt-[1cqw] text-[max(18px,6.4cqw)] leading-[1.1] font-semibold tracking-[-0.02em] text-[#14284f]">Experience Everything</span>
                <span className="max-w-[94%] text-[max(12px,3.5cqw)] leading-[1.3] font-medium">
                  Like Uber/Airbnb but instead of ride or home sharing, Kinsppl is an <strong className="font-bold text-[#14284f]">Experience Sharing</strong> platform.
                </span>
                <span className="text-[max(12px,3.5cqw)] leading-5 font-semibold underline underline-offset-2">www.kinsppl.com</span>
              </span>
            </a>
          )}
        </div>
      </div>
      <p role="status" className="text-[13px] text-muted empty:hidden">{status}</p>
      <div className="sticky bottom-0 z-10 -mx-1 pt-2 pb-[max(8px,env(safe-area-inset-bottom))]">
        <HoldButton disabled={busy || ticket === null} onHoldChange={setHolding} onDone={() => onAdd(ticket ?? "")} />
      </div>
    </div>
  );
}

/**
 * A simple, looping picture of what to do (3.2s): a hand comes down on a plain button, presses it in,
 * a soft ring spreads from the fingertip and a navy fill grows across while it is held, then the hand
 * lifts and it starts again. The fill sits beside the fingertip so a finger would not hide it.
 */
function HoldDemo() {
  return (
    <div className="kp-hold-demo flex size-full flex-col items-center justify-center gap-4 rounded-[22px] bg-white">
      <style>{`
        .kp-hold-demo{--t:3.2s}
        .kp-hold-demo .stage{position:relative;width:208px;height:128px}
        .kp-hold-demo .btn{position:absolute;left:0;right:0;top:16px;height:52px;border-radius:999px;background:#e6e8ef;overflow:hidden;animation:kp-btn var(--t) cubic-bezier(.4,0,.2,1) infinite}
        .kp-hold-demo .fill{position:absolute;inset:0;background:#000d33;transform:scaleX(0);transform-origin:0 50%;animation:kp-fill var(--t) linear infinite}
        .kp-hold-demo .ring{position:absolute;left:50%;top:42px;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;background:rgb(0 13 51/.08);opacity:0;animation:kp-ring var(--t) ease-out infinite}
        .kp-hold-demo .hand{position:absolute;left:calc(50% - 20px);top:37px;width:60px;height:60px;transform-origin:20px 5px;animation:kp-hand var(--t) cubic-bezier(.4,0,.2,1) infinite;filter:drop-shadow(0 8px 12px rgb(0 13 51/.16))}
        @keyframes kp-hand{0%{transform:translate(10px,16px) scale(1.18);opacity:0}10%{transform:translate(10px,16px) scale(1.18);opacity:1}22%,78%{transform:translate(0,0) scale(.92);opacity:1}88%{transform:translate(8px,12px) scale(1.14);opacity:1}100%{transform:translate(10px,16px) scale(1.18);opacity:0}}
        @keyframes kp-btn{0%,20%{transform:scale(1)}24%,78%{transform:scale(.96)}84%,100%{transform:scale(1)}}
        @keyframes kp-fill{0%,23%{transform:scaleX(0);opacity:1}78%{transform:scaleX(1);opacity:1}90%{transform:scaleX(1);opacity:0}100%{transform:scaleX(0);opacity:0}}
        @keyframes kp-ring{0%,22%{transform:scale(1);opacity:0}24%{opacity:1}50%{transform:scale(6);opacity:0}100%{transform:scale(6);opacity:0}}
        @media (prefers-reduced-motion:reduce){.kp-hold-demo *{animation:none!important}.kp-hold-demo .fill{transform:scaleX(.6)}.kp-hold-demo .hand{transform:scale(.92);opacity:1}}
      `}</style>
      <div className="stage">
        <span className="btn"><span className="fill" /></span>
        <span className="ring" />
        <svg className="hand" viewBox="0 0 24 24" fill="#fff" stroke="#000d33" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          {/* A pointing hand (shape from the Lucide "pointer" icon, ISC licence); the fingertip is at the top left. */}
          <path d="M18 11a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15V4a2 2 0 0 1 4 0v5.5" />
          <path d="M14 10V9a2 2 0 0 0-4 0" fill="none" />
          <path d="M18 11v-1a2 2 0 0 0-4 0v1" fill="none" />
          <path d="M22 14a8 8 0 0 1-8 8" fill="none" />
        </svg>
      </div>
      <p className="text-center text-[15px] leading-5 font-semibold text-ink">Press and hold the button below</p>
    </div>
  );
}

const HOLD_MS = AD_SECONDS * 1000;
/** Press and hold for 4 seconds: the button fills up while held, the phone buzzes each second (Android), and it starts over if let go early. */
function HoldButton({ disabled, onDone, onHoldChange }: { disabled: boolean; onDone: () => void; onHoldChange?: (holding: boolean) => void }) {
  const [progress, setProgress] = useState(0);
  const start = useRef<number | null>(null);
  const frame = useRef<number | null>(null);
  const finished = useRef(false);
  const buzzed = useRef(0);
  const stop = useCallback(() => {
    buzzed.current = 0;
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    start.current = null;
    if (!finished.current) {
      setProgress(0);
      onHoldChange?.(false);
    }
  }, [onHoldChange]);
  useEffect(() => stop, [stop]);
  function begin() {
    if (disabled || finished.current || start.current !== null) return;
    start.current = performance.now();
    onHoldChange?.(true);
    navigator.vibrate?.(25);
    const step = (t: number) => {
      if (start.current === null) return;
      const p = Math.min(1, (t - start.current) / HOLD_MS);
      // A short buzz on each new second while held.
      const second = Math.floor(p * AD_SECONDS);
      if (second > buzzed.current && p < 1) {
        buzzed.current = second;
        navigator.vibrate?.(25);
      }
      setProgress(p);
      if (p >= 1) {
        finished.current = true;
        start.current = null;
        frame.current = null;
        navigator.vibrate?.([60, 40, 120]);
        onDone();
        return;
      }
      frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }
  const left = Math.ceil(AD_SECONDS * (1 - progress));
  const holding = progress > 0 && progress < 1;
  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={(e) => {
        // Keep the finger "on" the button even if it slides a little while holding.
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {}
        begin();
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onKeyDown={(e) => {
        if ((e.key === " " || e.key === "Enter") && !e.repeat) {
          e.preventDefault();
          begin();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === " " || e.key === "Enter") stop();
      }}
      onContextMenu={(e) => e.preventDefault()}
      aria-label="Press and hold for 4 seconds to add your song"
      className="b primary big relative w-full touch-none overflow-hidden shadow-[0_8px_24px_rgb(0_13_51/0.35)] select-none [-webkit-touch-callout:none] tabular-nums"
    >
      <span aria-hidden className="absolute inset-y-0 left-0 bg-white/25" style={{ width: `${progress * 100}%` }} />
      <span className="relative">{progress >= 1 ? "Adding your song…" : holding ? `Keep holding… ${left}` : "Hold for 4 seconds to add your song"}</span>
    </button>
  );
}

function SongHeader({ song }: { song: Found }) {
  return (
    <div className="flex items-center gap-3">
      <Thumb id={song.video_id} url={song.thumbnail_url} seconds={song.duration_seconds} className="w-[112px]" />
      <div className="min-w-0">
        <p className="line-clamp-2 text-[16px] leading-[22px] font-semibold">{song.title}</p>
        <p className="truncate text-[14px] leading-5 text-muted">{song.channel_title}</p>
      </div>
    </div>
  );
}

/** The voice message box, right on the song step: type, hear it read out loud inside the box, pick an idea. Optional. */
function VoiceBox({ note, setNote, signedIn, freeLeft }: { note: string; setNote: (v: string) => void; signedIn: boolean; freeLeft: number | null }) {
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState("");
  const free = signedIn && (freeLeft ?? 0) > 0;
  const text = note.trim();
  async function preview() {
    if (playing) {
      window.speechSynthesis?.cancel();
      setPlaying(false);
      return;
    }
    setError("");
    setPlaying(true);
    try {
      await speakAnnouncement(text);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Preview unavailable");
    } finally {
      setPlaying(false);
    }
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <label className="flex items-center gap-2" htmlFor="voice-note">
          <span className="kp-label">Add a voice message</span>
          {/* Payment is plain to see: a coloured badge with a card icon (green when today's free one is left). */}
          <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] leading-4 font-bold", free ? "bg-[#e3f5e8] text-[#1d6b34]" : "bg-[#fff1cc] text-[#7a4b00]")}>
            <CreditCard className="size-3.5" aria-hidden />
            {free ? "Free today" : `$${VOICE_PRICE}`}
          </span>
        </label>
        {/* The text box holds the listen button: hear the message read out loud, right where it is typed. */}
        <div className="kp-input relative flex h-auto! flex-col gap-1 py-2! focus-within:border-accent">
          <textarea id="voice-note" value={note} onChange={(e) => setNote(e.target.value.slice(0, NOTE_LIMIT))} rows={3} placeholder={free ? "Type a message, read out loud before your song (free today)" : `Type a message, read out loud before your song ($${VOICE_PRICE})`} className="w-full resize-none border-0 bg-transparent p-0 pr-8 text-[16px] leading-6 outline-none placeholder:text-muted" />
          {note && (
            <button type="button" onClick={() => { setNote(""); window.speechSynthesis?.cancel(); }} aria-label="Clear message" className="absolute top-2.5 right-2.5 grid size-6 cursor-pointer place-items-center rounded-full bg-black/45 text-white active:opacity-70">
              <X className="size-3.5" strokeWidth={3} aria-hidden />
            </button>
          )}
          <div className="flex items-center justify-between gap-2">
            <button type="button" disabled={!text} onClick={() => void preview()} aria-label={playing ? "Stop" : "Listen to my message, free"} className="flex cursor-pointer items-center gap-1.5 rounded-full bg-accent-tint px-3 py-1.5 text-[13px] leading-4 font-semibold text-accent disabled:cursor-default disabled:opacity-40">
              {playing ? <Square className="size-3.5" aria-hidden /> : <Play className="size-3.5" aria-hidden />}
              {playing ? "Stop" : "Listen"}
            </button>
            <span className="text-[12px] leading-4 text-muted tabular-nums">
              {note.length}/{NOTE_LIMIT}
            </span>
          </div>
        </div>
        {error ? (
          <p role="alert" className="m-0 text-[13px] leading-[18px] text-bad">{error}</p>
        ) : playing ? (
          <p className="kp-help m-0!">Playing on your phone now. Can&rsquo;t hear it? Take your phone off silent.</p>
        ) : null}
        {/* One row that slides sideways, running to the sheet's edges. */}
        <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-1.5 overflow-x-auto overscroll-x-contain px-4 pb-1" aria-label="Message ideas">
          {EXAMPLE_NOTES.map((example) => (
            <button key={example} type="button" aria-pressed={note === example} onClick={() => setNote(example)} className={cn(note === example ? "kp-chip on" : "kp-chip", "shrink-0 snap-start whitespace-nowrap")}>
              {example}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Paying for the voice message: a $1 hold through Stripe, only taken once the message is approved. */
function PayStep({ song, note, busy, status, onPay }: { song: Found; note: string; busy: boolean; status: string; onPay: () => void }) {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-[20px] leading-[26px] font-semibold text-ink">Pay ${VOICE_PRICE} for your voice message</p>
        <p className="mt-1 text-[14px] leading-5 text-muted">It plays out loud right before your song.</p>
      </div>
      <div className="kp-card flex flex-col gap-2">
        <p className="text-[14px] leading-5 text-body italic">&ldquo;{note.trim()}&rdquo;</p>
        <p className="truncate text-[13px] leading-[18px] text-muted">Then: {song.title}</p>
        <div className="mt-1 flex items-center justify-between border-t border-line pt-3">
          <span className="text-[14px] leading-5 font-semibold text-ink">Total</span>
          <span className="text-[17px] leading-6 font-semibold text-ink tabular-nums">${VOICE_PRICE}.00 CAD</span>
        </div>
      </div>
      <p className="kp-help m-0!">Every message is checked before it plays. You&rsquo;re only charged once it&rsquo;s approved. If it isn&rsquo;t, the $1 hold is dropped.</p>
      <button type="button" disabled={busy} onClick={onPay} className="b primary big w-full">
        Pay ${VOICE_PRICE} with Stripe
      </button>
      <p role="status" className="text-[13px] text-muted empty:hidden">{status}</p>
    </div>
  );
}
