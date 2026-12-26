import { getFavorites, getMusicStats, getTracks, noteListen, pushRecent, resetMusicStats } from "@/lib/db/catalog";
import { buildLibraryQueue, type ListenMode, type ListenRow } from "@/lib/library/listen-queue";
import type { Track } from "@/lib/nas/types";
import { isPodcastTrack } from "@/lib/nas/webdav";
import { BackendError } from "@/lib/backend/protocol";

const KEY = "nlc.listen.local.v1";
const listeners = new Set<() => void>();
let lastRecorded = { id: "", at: 0 };

type LocalStat = { plays: number; lastPlayedAt: number };

function readLocal(): Record<string, LocalStat> {
  if (typeof localStorage === "undefined") return {};
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || "{}") as Record<string, LocalStat>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function localRows(store = readLocal()): ListenRow[] {
  return Object.entries(store)
    .filter(([, stat]) => stat && stat.plays > 0)
    .map(([id, stat]) => ({ id, plays: stat.plays, lastPlayedAt: stat.lastPlayedAt || 0 }));
}

function bumpLocal(id: string): void {
  if (typeof localStorage === "undefined") return;
  const store = readLocal();
  const prev = store[id];
  store[id] = { plays: (prev?.plays ?? 0) + 1, lastPlayedAt: Date.now() };
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    /* The queue still plays if the browser refuses storage. */
  }
  for (const listener of listeners) listener();
}

function missingOperation(error: unknown): boolean {
  return error instanceof BackendError && error.status === 404 && /unknown_operation/i.test(error.message);
}

function merge(remote: ListenRow[], local: ListenRow[]): ListenRow[] {
  const byId = new Map<string, ListenRow>();
  for (const row of remote) byId.set(row.id, { ...row });
  for (const row of local) {
    const prev = byId.get(row.id);
    if (!prev) byId.set(row.id, row);
    else {
      byId.set(row.id, {
        id: row.id,
        plays: prev.plays + row.plays,
        lastPlayedAt: Math.max(prev.lastPlayedAt, row.lastPlayedAt),
      });
    }
  }
  return [...byId.values()];
}

export function subscribeListens(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export async function loadListenRows(): Promise<ListenRow[]> {
  const local = localRows();
  try {
    return merge(await getMusicStats(), local);
  } catch (error) {
    if (!missingOperation(error)) return local;
    return local;
  }
}

export function recordListen(track: Track): void {
  if (!track?.id || isPodcastTrack(track)) return;
  const now = Date.now();
  if (lastRecorded.id === track.id && now - lastRecorded.at < 1500) return;
  lastRecorded = { id: track.id, at: now };
  void pushRecent(track).catch(() => {});
  void noteListen(track).catch((error: unknown) => {
    if (missingOperation(error)) bumpLocal(track.id);
  });
}

export async function clearListenStats(): Promise<void> {
  if (typeof localStorage !== "undefined") {
    try { localStorage.removeItem(KEY); } catch {}
  }
  try {
    await resetMusicStats();
  } catch (error) {
    if (!missingOperation(error)) throw error;
  }
  for (const listener of listeners) listener();
}

export async function savedMusic(): Promise<Track[]> {
  const tracks = await getTracks({ kind: "music" });
  return tracks.filter((track) => !isPodcastTrack(track));
}

export async function playableLibrary(
  mode: ListenMode,
  startId?: string,
  recents: Track[] = [],
): Promise<Track[]> {
  const music = await savedMusic();
  const favorites = mode === "likes" ? (await getFavorites()).filter((track) => !isPodcastTrack(track)) : [];
  return buildLibraryQueue(
    music,
    await loadListenRows(),
    mode,
    startId,
    recents.map((track) => track.id),
    favorites.map((track) => track.id),
  );
}
