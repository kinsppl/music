"use client";

// "Mine": the person's own queue, kept on this phone. Only a personal song list: no ads, voice messages or move up (those belong to the live show).
import { useSyncExternalStore } from "react";

export type MySong = { key: string; video_id: string; title: string; channel_title: string; thumbnail_url: string; duration_seconds: number };
type State = {
  songs: MySong[];
  /** The song that is on (or paused); null when nothing was started. */
  current: string | null;
  playing: boolean;
};

const KEY = "kinsmusic_my_queue";
const EMPTY: State = { songs: [], current: null, playing: false };
const listeners = new Set<() => void>();
let state: State | null = null;

function read(): State {
  if (state) return state;
  let songs: MySong[] = [];
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) || "[]");
    if (Array.isArray(saved)) songs = saved.filter((s) => s && typeof s.key === "string" && typeof s.video_id === "string" && typeof s.title === "string");
  } catch {}
  state = { ...EMPTY, songs };
  return state;
}

function set(next: Partial<State>) {
  const before = read();
  state = { ...before, ...next };
  if (next.songs && next.songs !== before.songs) {
    try {
      localStorage.setItem(KEY, JSON.stringify(next.songs));
    } catch {}
  }
  listeners.forEach((l) => l());
}

export function useMyQueue(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    read,
    () => EMPTY,
  );
}

export const myQueue = {
  /** Adds the song at the end; a song that is already there is taken out again (the same button, ticked). */
  toggleSong(song: Omit<MySong, "key">) {
    const there = read().songs.find((s) => s.video_id === song.video_id);
    if (there) return myQueue.remove(there.key);
    const { video_id, title, channel_title, thumbnail_url, duration_seconds } = song;
    set({ songs: [...read().songs, { key: `${video_id}-${Date.now()}`, video_id, title, channel_title, thumbnail_url, duration_seconds }] });
  },
  remove(key: string) {
    const { songs, current } = read();
    if (current === key) myQueue.next();
    set({ songs: songs.filter((s) => s.key !== key) });
  },
  move(key: string, by: number) {
    const songs = [...read().songs];
    const from = songs.findIndex((s) => s.key === key);
    const to = from + by;
    if (from < 0 || to < 0 || to >= songs.length) return;
    songs.splice(to, 0, ...songs.splice(from, 1));
    set({ songs });
  },
  /** Plays this song, or goes on with the one that was paused, or starts at the top. */
  play(key?: string) {
    const { songs, current } = read();
    const on = key ?? current ?? songs[0]?.key;
    if (on) set({ current: on, playing: true });
  },
  pause() {
    if (read().playing) set({ playing: false });
  },
  resumed() {
    if (read().current && !read().playing) set({ playing: true });
  },
  /** The next song down the list; after the last one the music stops. */
  next() {
    const { songs, current, playing } = read();
    const after = songs[songs.findIndex((s) => s.key === current) + 1];
    set(after ? { current: after.key, playing } : { current: null, playing: false });
  },
  stop() {
    if (read().current) set({ current: null, playing: false });
  },
};
