import type { Track } from "@/lib/nas/types";

export type ListenRow = { id: string; plays: number; lastPlayedAt: number };
export type ListenMode = "continue" | "plays" | "latest" | "shuffle" | "likes" | "library";

function byTitle(a: Track, b: Track): number {
  return a.title.localeCompare(b.title, undefined, { sensitivity: "base" });
}

export function buildLibraryQueue(
  library: Track[],
  rows: ListenRow[],
  mode: ListenMode,
  startId?: string,
  recentIds: string[] = [],
  favoriteIds: string[] = [],
): Track[] {
  const music = library.filter((track) => track.id);
  const byId = new Map(rows.map((row) => [row.id, row]));
  const plays = (id: string) => byId.get(id)?.plays ?? 0;
  const last = (id: string) => byId.get(id)?.lastPlayedAt ?? 0;
  let ordered: Track[];

  if (mode === "shuffle") {
    ordered = [...music];
    for (let i = ordered.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const swap = ordered[i]!;
      ordered[i] = ordered[j]!;
      ordered[j] = swap;
    }
  } else if (mode === "plays") {
    ordered = [...music].sort((a, b) => plays(b.id) - plays(a.id) || last(b.id) - last(a.id) || byTitle(a, b));
  } else if (mode === "latest") {
    ordered = [...music].sort((a, b) => last(b.id) - last(a.id) || plays(b.id) - plays(a.id) || byTitle(a, b));
  } else if (mode === "likes") {
    const liked = new Set(favoriteIds);
    ordered = [...music].sort((a, b) => Number(liked.has(b.id)) - Number(liked.has(a.id)) || byTitle(a, b));
  } else if (mode === "continue") {
    const seen = new Set<string>();
    ordered = [];
    const push = (track?: Track) => {
      if (!track || seen.has(track.id)) return;
      seen.add(track.id);
      ordered.push(track);
    };
    const recents = recentIds
      .map((id) => music.find((track) => track.id === id))
      .filter((track): track is Track => Boolean(track));
    const at = recents.findIndex((track) => track.id === startId);
    if (at >= 0) {
      for (const track of recents.slice(at)) push(track);
      for (const track of recents.slice(0, at)) push(track);
    } else {
      push(music.find((track) => track.id === startId));
    }
    for (const track of music) push(track);
    return ordered.slice(0, 10000);
  } else {
    ordered = [...music].sort(byTitle);
  }

  if (startId && mode !== "shuffle") {
    const index = ordered.findIndex((track) => track.id === startId);
    if (index > 0) ordered = [...ordered.slice(index), ...ordered.slice(0, index)];
  }
  return ordered.slice(0, 10000);
}
