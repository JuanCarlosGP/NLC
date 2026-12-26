import type { AudioPlayer } from "expo-audio";
import { browserBackend, mediaUrl, onBackendChange, remoteState, requestId } from "@/lib/backend/remote";
import { remoteEnabled } from "@/lib/backend/profile";
import { getBrowserMusicVolume } from "./browser-music-volume";
import { EMPTY_MEDIA, type MediaState } from "./session-core";
import { recordListen } from "@/lib/library/listens";
import { pushRecent } from "@/lib/db/catalog";
import type { Track } from "@/lib/nas/types";

export const playbackClientId = typeof window === "undefined" ? "web" : requestId();
let state: MediaState = { ...EMPTY_MEDIA };
const TARGET_KEY = "nlc.player.target.v1";

function getInitialTarget(): "phone" | "browser" {
  if (typeof window === "undefined" || !remoteEnabled) return "browser";
  try {
    const val = localStorage.getItem(TARGET_KEY);
    return val === "phone" ? "phone" : "browser";
  } catch {
    return "browser";
  }
}

function persistTarget(target: "phone" | "browser") {
  preferredTarget = target;
  if (typeof window !== "undefined") {
    try { localStorage.setItem(TARGET_KEY, target); } catch {}
  }
}

let preferredTarget: "phone" | "browser" = getInitialTarget();

export function getPlaybackTarget() {
  return preferredTarget;
}
let active: HTMLMediaElement | null = null;
let activeKey = "";
let sequence = 0;
let generation = 0;
let lastReport = 0;
let refreshing: Promise<void> | null = null;
let refreshAgain = false;
let arming = 0;
let playRequestGen = 0;
let listenNonce = -1;
let listenedMs = 0;
let lastListenTick = 0;
let listenRecorded = false;
const listeners = new Set<() => void>();
const musicElements = new Set<HTMLMediaElement>();

function notify() {
  listeners.forEach((fn) => fn());
}

function key(value: MediaState) {
  return `${value.kind}:${value.videoPath || value.queue[value.index]?.id || ""}:${value.playNonce}`;
}

async function prepare(value: MediaState, existing?: HTMLMediaElement | null): Promise<HTMLMediaElement> {
  const isAudio = value.kind === "audio";
  const media = existing ?? document.createElement(isAudio ? "audio" : "video");
  media.preload = "auto";
  media.setAttribute("playsinline", "");
  if (isAudio) {
    media.volume = getBrowserMusicVolume();
    musicElements.add(media);
  }
  const nextSrc = mediaUrl(isAudio ? "track" : "video", value.videoPath || value.queue[value.index]?.id || "");
  let sameSrc = media.src === nextSrc;
  if (!sameSrc && typeof window !== "undefined") {
    try {
      sameSrc = media.src === new URL(nextSrc, window.location.href).href;
    } catch {}
  }
  if (!sameSrc) {
    media.src = nextSrc;
  }
  if (sameSrc && media.readyState >= 2) {
    try { media.currentTime = value.currentTime; } catch {}
    return media;
  }
  try {
    await new Promise<void>((resolve, reject) => {
      let done = false;
      const timer = setTimeout(() => {
        cleanup();
        if (media.readyState >= 1) resolve();
        else reject(new Error("Formato no compatible. Puedes reproducirlo en el móvil."));
      }, 12000);
      const cleanup = () => {
        clearTimeout(timer);
        media.removeEventListener("canplay", ready);
        media.removeEventListener("loadeddata", ready);
        media.removeEventListener("error", fail);
      };
      const ready = () => {
        if (!done) { done = true; cleanup(); resolve(); }
      };
      const fail = () => {
        if (!done) { done = true; cleanup(); reject(new Error("Formato no compatible. Puedes reproducirlo en el móvil.")); }
      };
      media.addEventListener("canplay", ready);
      media.addEventListener("loadeddata", ready);
      media.addEventListener("error", fail);
      media.load();
    });
    try { media.currentTime = value.currentTime; } catch {}
    return media;
  } catch (error) {
    if (media !== active) dispose(media);
    throw error;
  }
}

function dispose(media: HTMLMediaElement) {
  musicElements.delete(media);
  media.pause();
  media.removeAttribute("src");
  media.load();
  media.remove();
}

function install(media: HTMLMediaElement, value: MediaState) {
  if (active && active !== media) dispose(active);
  active = media;
  activeKey = key(value);
  sequence = 0;
  const track = value.kind === "audio" ? value.queue[value.index] : undefined;
  if (value.playNonce !== listenNonce) {
    listenNonce = value.playNonce;
    listenedMs = 0;
    lastListenTick = 0;
    listenRecorded = false;
  }
  if (track && value.playing && value.owner === playbackClientId) {
    void pushRecent(track).catch(() => {});
  }
  media.onended = () => {
    void handleEnded();
  };
  media.onerror = () => {
    state = { ...state, error: "Formato no compatible. Puedes reproducirlo en el móvil." };
    notify();
  };
}

async function handleEnded() {
  if (active) {
    state = {
      ...state,
      currentTime: Number.isFinite(active.duration) ? active.duration : state.currentTime,
      playing: false,
    };
    notify();
  }
  if (state.kind === "audio") {
    const advanced = remoteEnabled && remoteState.getSnapshot().connected && await report(true);
    if (advanced) await refresh();
    else void mediaSession.next(1, true);
  } else {
    void report(true);
  }
}

async function apply(next: MediaState) {
  const version = ++generation;
  const previousRevision = state.revision;
  if (!next.queue.length && !next.videoPath) {
    next = { ...next, owner: preferredTarget === "phone" ? "phone" : playbackClientId };
  }
  state = next;
  notify();
  if (next.owner !== playbackClientId) {
    if (active) active.loop = false;
    active?.pause();
    return;
  }
  if (!next.queue.length && !next.videoPath) {
    if (active) dispose(active);
    active = null;
    return;
  }
  if (activeKey !== key(next)) {
    const isSameKind = (next.kind === "audio" && active?.tagName === "AUDIO") || (next.kind === "video" && active?.tagName === "VIDEO");
    const reusable = isSameKind ? active : null;
    let prepared: HTMLMediaElement;
    try {
      prepared = await prepare(next, reusable);
    } catch (prepareErr) {
      state = { ...state, error: String(prepareErr) };
      notify();
      return;
    }
    if (version !== generation) {
      if (prepared !== active) dispose(prepared);
      return;
    }
    install(prepared, next);
    if (active) active.loop = next.kind === "audio" && next.repeat === "one";
    if (next.playing) await playElement(prepared);
  } else if (active) {
    active.loop = next.kind === "audio" && next.repeat === "one";
    if (next.revision !== previousRevision && Math.abs(active.currentTime - next.currentTime) > 1.5) {
      try { active.currentTime = next.currentTime; } catch {}
    }
    if (next.playing && active.paused) {
      await playElement(active);
    } else if (!next.playing && !active.paused) {
      active.pause();
    }
  }
}

async function invokePlay(queueIds: string[], index: number, owner: string): Promise<MediaState> {
  const send = () => invoke<MediaState>("play", [queueIds, index, owner, state.revision]);
  try {
    return await send();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/media_session_changed/i.test(message)) {
      await refresh();
      return await send();
    }
    if (!/phone_unavailable/i.test(message)) throw error;
    await new Promise((resolve) => setTimeout(resolve, 500));
    return await send();
  }
}

async function invoke<T>(method: string, args: unknown[] = [], write = true): Promise<T> {
  return browserBackend.invoke<T>(`playback.${method}`, args, { domain: "playback", write, atomic: false });
}

async function playElement(media: HTMLMediaElement) {
  arming++;
  try {
    await media.play();
  } catch (playErr) {
    console.warn("Playback autoplay deferred by browser policy", playErr);
  } finally {
    arming--;
  }
}

async function refresh() {
  if (!remoteEnabled) return;
  if (refreshing) {
    refreshAgain = true;
    return refreshing;
  }
  refreshing = invoke<MediaState>("state", [state.revision], false)
    .then((next) => apply({ ...next, queue: next.queue ?? state.queue }))
    .catch((error) => {
      state = { ...state, error: String(error) };
      notify();
    })
    .finally(() => {
      refreshing = null;
      if (refreshAgain) {
        refreshAgain = false;
        void refresh();
      }
    });
  return refreshing;
}

async function report(ended = false) {
  const media = active;
  if (!media || state.owner !== playbackClientId || !remoteState.getSnapshot().connected) return false;
  try {
    return Boolean(await invoke(
      "progress",
      [playbackClientId, state.revision, ++sequence, media.currentTime || 0, Number.isFinite(media.duration) ? media.duration : 0, !media.paused, ended],
      false,
    ));
  } catch {
    return false;
  }
}

async function play(queue: Track[], index = 0, owner = preferredTarget === "phone" ? "phone" : playbackClientId) {
  const reqGen = ++playRequestGen;
  let candidate: HTMLMediaElement | null = null;
  try {
    const next = {
      ...state,
      queue,
      index,
      kind: "audio" as const,
      videoPath: null,
      currentTime: 0,
      playing: true,
      owner,
      playNonce: state.playNonce + 1,
    };
    if (owner === playbackClientId) {
      candidate = await prepare(next, active?.tagName === "AUDIO" ? active : null);
      if (reqGen !== playRequestGen) {
        if (candidate !== active) dispose(candidate);
        return;
      }
      try { await candidate.play(); } catch {}
    }
    if (remoteEnabled) {
      const reply = await invokePlay(queue.map((track) => track.id), index, owner);
      if (reqGen !== playRequestGen) {
        if (candidate && candidate !== active) dispose(candidate);
        return;
      }
      if (candidate) install(candidate, reply);
      await apply(reply);
    } else {
      if (candidate) install(candidate, next);
      await apply(next);
    }
  } catch (error) {
    if (candidate && candidate !== active) dispose(candidate);
    state = { ...state, error: String(error) };
    notify();
    throw error;
  }
}

async function transfer(owner: "phone" | "browser") {
  persistTarget(owner);
  if (owner === "phone" && !state.queue.length && !state.videoPath) {
    state = { ...state, owner: "phone" };
    notify();
    return;
  }
  if (owner === "phone") {
    await apply(await invoke<MediaState>("phone", [state.revision]));
    return;
  }
  if (!state.queue.length && !state.videoPath) {
    state = { ...state, owner: playbackClientId };
    notify();
    return;
  }
  const lease = await invoke<{ leaseId: string; state: MediaState }>("prepare", [playbackClientId, requestId()], false);
  let prepared: HTMLMediaElement | null = null;
  try {
    const isSameKind = (lease.state.kind === "audio" && active?.tagName === "AUDIO") || (lease.state.kind === "video" && active?.tagName === "VIDEO");
    prepared = await prepare(lease.state, isSameKind ? active : null);
    if (lease.state.playing) {
      try { await prepared.play(); } catch {}
    }
    const reply = await invoke<MediaState>("confirm", [playbackClientId, lease.leaseId]);
    try { prepared.currentTime = reply.currentTime; } catch {}
    install(prepared, reply);
    await apply(reply);
  } catch (error) {
    if (prepared && prepared !== active) dispose(prepared);
    state = { ...state, error: String(error) };
    notify();
    throw error;
  }
}

export const mediaSession = {
  getSnapshot: () => state,
  getPlayer: () => active as unknown as AudioPlayer,
  setMusicVolume(volume: number) {
    for (const media of musicElements) media.volume = volume;
  },
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  play,
  video: async (path: string, position = 0) => {
    let candidate: HTMLMediaElement | null = null;
    const owner = preferredTarget === "phone" ? "phone" : playbackClientId;
    try {
      if (owner !== "phone") {
        candidate = await prepare({ ...state, kind: "video", videoPath: path, currentTime: position }, active?.tagName === "VIDEO" ? active : null);
        try { await candidate.play(); } catch {}
      }
      if (remoteEnabled) {
        const reply = await invoke<MediaState>("video", [path, position, owner]);
        if (candidate) install(candidate, reply);
        await apply(reply);
      } else {
        const next: MediaState = {
          ...state,
          kind: "video",
          videoPath: path,
          queue: [],
          index: 0,
          owner: playbackClientId,
          currentTime: position,
          duration: 0,
          playing: true,
          playNonce: state.playNonce + 1,
        };
        if (candidate) install(candidate, next);
        await apply(next);
      }
    } catch (error) {
      if (candidate && candidate !== active) dispose(candidate);
      throw error;
    }
  },
  control: async (method: string, value?: any) => {
    if (!remoteEnabled) {
      if (method === "pause") {
        active?.pause();
        state = { ...state, playing: false };
        notify();
      } else if (method === "toggle") {
        const playing = !state.playing;
        if (!playing) active?.pause();
        else await active?.play().catch(() => {});
        state = { ...state, playing };
        notify();
      } else if (method === "seek") {
        if (typeof value === "number" && active) active.currentTime = value;
        state = { ...state, currentTime: value };
        notify();
      } else if (method === "shuffle") {
        state = { ...state, shuffle: !state.shuffle };
        notify();
      } else if (method === "repeat") {
        state = { ...state, repeat: state.repeat === "off" ? "all" : state.repeat === "all" ? "one" : "off" };
        notify();
      }
      return;
    }
    if (method === "enqueue") value = { ids: value.tracks.map((track: Track) => track.id), where: value.where };
    if (method === "seek" && typeof value === "number") {
      if (active && state.owner === playbackClientId) {
        try { active.currentTime = value; } catch {}
      }
      state = { ...state, currentTime: value };
      notify();
    }
    try {
      await apply(await invoke<MediaState>("control", [method, value ?? null, state.revision]));
    } catch (err: any) {
      if (err?.message === "media_session_changed") {
        await refresh();
        await apply(await invoke<MediaState>("control", [method, value ?? null, state.revision]));
      } else {
        throw err;
      }
    }
  },
  next: async (direction: 1 | -1, auto = false) => {
    if (!remoteEnabled) {
      if (state.kind !== "audio" || !state.queue.length) return;
      let index = state.index + direction;
      if (direction === -1 && state.currentTime > 3) index = state.index;
      if (auto && state.repeat === "one" && direction === 1) index = state.index;
      if (index >= state.queue.length) {
        if (state.repeat !== "all") {
          active?.pause();
          state = { ...state, playing: false };
          notify();
          return;
        }
        index = 0;
      }
      if (index < 0) index = state.repeat === "all" ? state.queue.length - 1 : 0;
      await apply({ ...state, index, currentTime: 0, playing: true, playNonce: state.playNonce + 1 });
    } else {
      const method = direction === 1 ? "next" : "prev";
      try {
        await apply(await invoke<MediaState>("control", [method, null, state.revision]));
      } catch (err: any) {
        if (err?.message === "media_session_changed") {
          await refresh();
          await apply(await invoke<MediaState>("control", [method, null, state.revision]));
        } else {
          throw err;
        }
      }
    }
  },
  transfer,
};

export const loadMediaSession = refresh;
onBackendChange((domain) => {
  if (["playback", "*"].includes(domain)) void refresh();
});
remoteState.subscribe(() => {
  if (!remoteState.getSnapshot().connected) active?.pause();
});

if (typeof window !== "undefined" && remoteEnabled) {
  setInterval(() => {
    if (arming > 0) return;
    if (active && state.owner === playbackClientId) {
      const nowMs = Date.now();
      if (state.kind === "audio" && !active.paused && !active.ended) {
        if (lastListenTick > 0) listenedMs += Math.min(1000, Math.max(0, nowMs - lastListenTick));
        lastListenTick = nowMs;
        const dur = Number.isFinite(active.duration) ? active.duration : 0;
        const thresholdMs = dur > 0 && dur < 40 ? dur * 500 : 20000;
        const track = state.queue[state.index];
        if (!listenRecorded && track && listenedMs >= thresholdMs) {
          listenRecorded = true;
          recordListen(track);
        }
      } else {
        lastListenTick = 0;
      }
      state = {
        ...state,
        currentTime: active.currentTime || 0,
        duration: Number.isFinite(active.duration) ? active.duration : 0,
        playing: !active.paused,
      };
      notify();
      if (nowMs - lastReport > 1500) {
        lastReport = nowMs;
        void report();
      }
    } else {
      lastListenTick = 0;
    }
  }, 250);
}

export function attachBrowserVideo(container: HTMLElement) {
  if (active?.tagName === "VIDEO") {
    active.controls = true;
    active.style.width = "100%";
    active.style.height = "100%";
    active.style.backgroundColor = "#000";
    active.style.objectFit = "contain";
    if (!container.contains(active)) {
      container.replaceChildren(active);
    }
  }
}
