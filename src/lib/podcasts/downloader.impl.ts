import { Platform } from "react-native";
import { webNative } from "@/lib/backend/native-module";
import { remoteEnabled } from "@/lib/backend/profile";
import { putWebDavBytes } from "@/lib/nas/webdav-source";
import {
  loadNasPassword,
  loadNasSettings,
  podcastSourceSettings,
  videoSourceSettings,
} from "@/lib/settings/storage.impl";
import { getDownloadJob as remoteGetDownloadJob } from "./downloader";
import {
  downloadBaseUrl,
  type DownloadSettings,
} from "@/lib/podcasts/download-settings";
import { t } from "@/lib/i18n/runtime";

export type DownloadJobStatus = "queued" | "running" | "done" | "error";
export type DownloadMediaKind = "podcast" | "song" | "video" | "auto";
export type DownloadResolvedKind = "podcast" | "song" | "video";

export type DownloadJob = {
  id: string;
  status: DownloadJobStatus;
  url: string;
  kind?: DownloadMediaKind | null;
  resolvedKind?: DownloadResolvedKind | null;
  title?: string | null;
  filename?: string | null;
  error?: string | null;
  progress?: number | null;
  speed?: string | null;
  eta?: string | null;
  log?: string[] | null;
};

export type DownloadHealth = {
  ok: boolean;
  podcastDir?: string;
  songDir?: string;
  videoDir?: string;
  downloadDir?: string;
  ytDlp?: string;
};

function authHeaders(token: string): Record<string, string> {
  const trimmed = token.trim();
  if (!trimmed) return {};
  return {
    "X-Download-Token": trimmed,
    Authorization: `Bearer ${trimmed}`,
  };
}

async function readError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as {
      detail?: string | { msg?: string; loc?: (string | number)[]; type?: string }[];
    };
    if (typeof data.detail === "string") return data.detail;
    if (Array.isArray(data.detail) && data.detail.length) {
      const first = data.detail[0]!;
      const loc = Array.isArray(first.loc) ? first.loc.filter((p) => p !== "body").join(".") : "";
      const msg = first.msg || t("feedback.validationError");
      // Old downloader only accepted `url` — new app sends `query` (+ duration).
      if (/field required/i.test(msg) && (!loc || loc === "url")) {
        return t("feedback.downloaderOutdated");
      }
      return loc ? `${loc}: ${msg}` : msg;
    }
  } catch {
    // ignore
  }
  return t("feedback.httpError", { status: response.status });
}

function networkError(err: unknown, base: string): Error {
  const msg = err instanceof Error ? err.message : String(err);
  if (/failed to fetch|network request failed|load failed|fetch/i.test(msg)) {
    return new Error(t("feedback.networkNoResponse", { base }));
  }
  return err instanceof Error ? err : new Error(msg);
}

async function downloaderFetch(
  settings: DownloadSettings,
  path: string,
  init?: RequestInit,
): Promise<Response> {
  const base = downloadBaseUrl(settings);
  try {
    return await fetch(`${base}${path}`, init);
  } catch (err) {
    throw networkError(err, base);
  }
}

type NativeYtDlpJob = DownloadJob & { filePath?: string | null };
const apkUploads = new Map<string, Promise<void>>();
let ytDlpUpdatePromise: Promise<void> | null = null;

function nativeYtDlp() {
  if (Platform.OS !== "android") return null;
  try {
    const mod = webNative();
    return mod.ytDlpStartDownload && mod.ytDlpGetJob ? mod : null;
  } catch {
    return null;
  }
}

async function ensureApkYtDlpUpdated(): Promise<void> {
  const mod = nativeYtDlp();
  if (!mod?.ytDlpUpdate) return;
  if (!ytDlpUpdatePromise) {
    ytDlpUpdatePromise = mod
      .ytDlpUpdate()
      .then(() => undefined)
      .catch(() => {
        // Allow retry on a subsequent download if offline or transiently failed.
        ytDlpUpdatePromise = null;
      });
  }
  await ytDlpUpdatePromise;
}

async function startApkDownload(
  url: string,
  kind: DownloadMediaKind,
  query: string | null,
): Promise<{ id: string; status: DownloadJobStatus }> {
  const mod = nativeYtDlp();
  if (!mod?.ytDlpStartDownload) {
    throw new Error("yt-dlp integrado no disponible en esta APK.");
  }
  await ensureApkYtDlpUpdated();
  return JSON.parse(await mod.ytDlpStartDownload(url, kind, query)) as {
    id: string;
    status: DownloadJobStatus;
  };
}

function shouldUseApk(settings: DownloadSettings): boolean {
  return Boolean(nativeYtDlp()) && (settings.mode !== "nas" || !settings.host.trim());
}

async function withDbLockRetry<T>(fn: () => Promise<T>): Promise<T> {
  const delays = [150, 400, 800];
  for (let i = 0; ; i++) {
    try {
      return await fn();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (i >= delays.length || !/database is locked|SQLITE_BUSY/i.test(msg)) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, delays[i]));
    }
  }
}

async function uploadApkResult(job: NativeYtDlpJob): Promise<void> {
  const filePath = job.filePath;
  const filename = job.filename;
  if (!filePath || !filename) return;
  const mod = nativeYtDlp();
  const [nas, password] = await withDbLockRetry(() =>
    Promise.all([loadNasSettings(), loadNasPassword()]),
  );
  if (nas.sourceKind === "webdav" && nas.host.trim()) {
    const safeName = filename.replace(/[/\\]/g, "_");
    const kind = job.resolvedKind ?? job.kind ?? "song";
    const baseDir =
      kind === "podcast"
        ? podcastSourceSettings(nas).sharePath
        : kind === "video"
          ? `${videoSourceSettings(nas).sharePath.replace(/\/+$/, "")}/movies`
          : `${nas.sharePath.replace(/\/+$/, "")}/Canciones`;
    const dest = `${baseDir.replace(/\/+$/, "")}/${safeName}`;
    const uri = filePath.startsWith("file://") ? filePath : `file://${filePath}`;
    const response = await fetch(uri);
    const bytes = await response.arrayBuffer();
    const contentType = safeName.toLowerCase().endsWith(".mp4") ? "video/mp4" : "audio/mpeg";
    await putWebDavBytes(nas, password, dest, bytes, contentType);
  }
  try {
    await mod?.ytDlpCleanupJob?.(job.id);
  } catch {
    // Best-effort temp cleanup.
  }
}

async function getApkDownloadJob(jobId: string): Promise<DownloadJob> {
  const mod = nativeYtDlp();
  if (!mod?.ytDlpGetJob) throw new Error("yt-dlp integrado no disponible en esta APK.");
  const job = JSON.parse(await mod.ytDlpGetJob(jobId)) as NativeYtDlpJob;
  if (job.status === "done" && job.filePath) {
    let task = apkUploads.get(job.id);
    if (!task) {
      task = uploadApkResult(job).catch((err) => {
        apkUploads.delete(job.id);
        throw err;
      });
      apkUploads.set(job.id, task);
    }
    try {
      await task;
    } catch (err) {
      return {
        ...job,
        status: "error",
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }
  return job;
}

export async function checkDownloaderHealth(
  settings: DownloadSettings,
  token: string,
): Promise<DownloadHealth> {
  if (shouldUseApk(settings)) {
    return { ok: true, ytDlp: "apk-embedded" };
  }
  const response = await downloaderFetch(settings, "/health", {
    method: "GET",
    headers: authHeaders(token),
  });
  if (!response.ok) throw new Error(await readError(response));
  return (await response.json()) as DownloadHealth;
}

export async function enqueueDownload(
  settings: DownloadSettings,
  token: string,
  url: string,
  kind: DownloadMediaKind = "song",
): Promise<{ id: string; status: DownloadJobStatus }> {
  const trimmed = url.trim();
  if (!trimmed) throw new Error(t("feedback.pasteUrl"));
  if (/open\.spotify\.com|spotify:/i.test(trimmed)) {
    throw new Error(t("feedback.spotifyNoDownload"));
  }
  const mod = nativeYtDlp();
  if (shouldUseApk(settings) && mod?.ytDlpStartDownload) {
    return startApkDownload(trimmed, kind, null);
  }

  try {
    const response = await downloaderFetch(settings, "/download", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...authHeaders(token),
      },
      body: JSON.stringify({ url: trimmed, kind }),
    });
    if (!response.ok) throw new Error(await readError(response));
    return (await response.json()) as { id: string; status: DownloadJobStatus };
  } catch (err) {
    if (mod?.ytDlpStartDownload) {
      return startApkDownload(trimmed, kind, null);
    }
    throw err;
  }
}

/** Download audio only, under a temp name. Does not apply the YouTube title or cover. */
export async function enqueueAudioReplace(
  settings: DownloadSettings,
  token: string,
  url: string,
): Promise<{ id: string; status: DownloadJobStatus }> {
  const trimmed = url.trim();
  if (!trimmed) throw new Error(t("feedback.pasteUrl"));
  const response = await downloaderFetch(settings, "/download", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(token),
    },
    body: JSON.stringify({ url: trimmed, kind: "song", audioOnly: true }),
  });
  if (!response.ok) throw new Error(await readError(response));
  return (await response.json()) as { id: string; status: DownloadJobStatus };
}

/** YouTube search text. No hyphen — yt-dlp ranking is closer to typing "nana rojuu". */
export function downloadSearchQuery(title: string, artistName: string): string {
  const track = title.replace(/[-–—]+/g, " ").replace(/\s+/g, " ").trim();
  const artists = artistName
    .split(/[,&]/)
    .map((part) => part.replace(/\b(feat\.?|ft\.?)\b/gi, " ").replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const compact = track.replace(/[^a-zA-Z0-9\u00C0-\u024F]/g, "");
  const short = compact.length <= 6 || track.split(/\s+/).filter(Boolean).length <= 1;
  const names = short ? artists.slice(0, 3) : artists.slice(0, 1);
  return [track, ...names].filter(Boolean).join(" ").trim() || "audio";
}

export type SearchDownloadItem = {
  query: string;
  title?: string;
  artist?: string;
  kind?: DownloadMediaKind;
  durationMs?: number | null;
};

type EnqueuedJob = { id: string; status: DownloadJobStatus };

function searchDownloadPayload(item: SearchDownloadItem): {
  query: string;
  kind: DownloadMediaKind;
  durationMs?: number;
  title?: string;
  artist?: string;
} {
  const trimmed = item.query.trim();
  if (!trimmed) throw new Error(t("feedback.missingTitleArtist"));
  const payload: {
    query: string;
    kind: DownloadMediaKind;
    durationMs?: number;
    title?: string;
    artist?: string;
  } = {
    query: trimmed,
    kind: item.kind ?? "song",
  };
  if (typeof item.durationMs === "number" && item.durationMs > 0) {
    payload.durationMs = Math.round(item.durationMs);
  }
  const track = item.title?.trim();
  const artist = item.artist?.trim();
  if (track) payload.title = track;
  if (artist) payload.artist = artist;
  return payload;
}

export async function enqueueSearchDownload(
  settings: DownloadSettings,
  token: string,
  query: string,
  kind: DownloadMediaKind = "song",
  durationMs?: number | null,
): Promise<EnqueuedJob> {
  const payload = searchDownloadPayload({ query, kind, durationMs });
  const mod = nativeYtDlp();
  if (shouldUseApk(settings) && mod?.ytDlpStartDownload) {
    return startApkDownload("", kind, payload.query) as Promise<EnqueuedJob>;
  }
  try {
    const response = await downloaderFetch(settings, "/download", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...authHeaders(token),
      },
      body: JSON.stringify(payload),
    });
    if (!response.ok) throw new Error(await readError(response));
    return (await response.json()) as EnqueuedJob;
  } catch (err) {
    if (mod?.ytDlpStartDownload) {
      return startApkDownload("", kind, payload.query) as Promise<EnqueuedJob>;
    }
    throw err;
  }
}

/** Queue many searches on the NAS and return immediately. Jobs keep running if the app leaves. */
export async function enqueueSearchDownloads(
  settings: DownloadSettings,
  token: string,
  items: SearchDownloadItem[],
): Promise<EnqueuedJob[]> {
  if (!items.length) return [];
  const payload = items.map((item) => searchDownloadPayload(item));
  const headers = {
    "Content-Type": "application/json",
    ...authHeaders(token),
  };
  const batch = await downloaderFetch(settings, "/download/batch", {
    method: "POST",
    headers,
    body: JSON.stringify({ items: payload }),
  });
  if (batch.ok) {
    const body = (await batch.json()) as { jobs?: EnqueuedJob[] };
    if (Array.isArray(body.jobs) && body.jobs.length) return body.jobs;
  }
  if (batch.status !== 404 && batch.status !== 405) {
    throw new Error(await readError(batch));
  }
  const jobs: EnqueuedJob[] = [];
  for (const item of payload) {
    const response = await downloaderFetch(settings, "/download", {
      method: "POST",
      headers,
      body: JSON.stringify(item),
    });
    if (!response.ok) throw new Error(await readError(response));
    jobs.push((await response.json()) as EnqueuedJob);
  }
  return jobs;
}

export async function getDownloadJob(
  settings: DownloadSettings,
  token: string,
  jobId: string,
): Promise<DownloadJob> {
  if (jobId.startsWith("apk-")) {
    return getApkDownloadJob(jobId);
  }
  const response = await downloaderFetch(settings, `/jobs/${encodeURIComponent(jobId)}`, {
    method: "GET",
    headers: authHeaders(token),
  });
  if (!response.ok) throw new Error(await readError(response));
  return (await response.json()) as DownloadJob;
}

export async function listDownloadJobs(
  settings: DownloadSettings,
  token: string,
  ids: string[],
): Promise<DownloadJob[]> {
  if (!ids.length) return [];
  const apkIds = ids.filter((id) => id.startsWith("apk-"));
  const remoteIds = ids.filter((id) => !id.startsWith("apk-"));
  const apkResults = await Promise.all(
    apkIds.map(async (id) => {
      try {
        return await getApkDownloadJob(id);
      } catch {
        return null;
      }
    }),
  );
  const apkValid = apkResults.filter((j): j is DownloadJob => Boolean(j));
  if (!remoteIds.length) {
    return apkValid;
  }
  const unique = [...new Set(remoteIds.filter(Boolean))];
  const headers = authHeaders(token);
  const chunks: string[][] = [];
  for (let i = 0; i < unique.length; i += 80) {
    chunks.push(unique.slice(i, i + 80));
  }
  const collected: DownloadJob[] = [];
  let useFallback = false;
  for (const chunk of chunks) {
    const query = chunk.map((id) => encodeURIComponent(id)).join(",");
    const listed = await downloaderFetch(settings, `/jobs?ids=${query}`, {
      method: "GET",
      headers,
    });
    if (listed.ok) {
      const body = (await listed.json()) as { jobs?: DownloadJob[] };
      if (Array.isArray(body.jobs)) {
        collected.push(...body.jobs);
        continue;
      }
    }
    if (listed.status !== 404 && listed.status !== 405 && listed.ok === false) {
      throw new Error(await readError(listed));
    }
    useFallback = true;
    break;
  }
  if (!useFallback) return [...apkValid, ...collected];
  const jobs: DownloadJob[] = [];
  const sliceSize = 6;
  for (let i = 0; i < unique.length; i += sliceSize) {
    const slice = unique.slice(i, i + sliceSize);
    const part = await Promise.all(
      slice.map(async (id) => {
        try {
          return await getDownloadJob(settings, token, id);
        } catch {
          return null;
        }
      }),
    );
    for (const job of part) {
      if (job) jobs.push(job);
    }
  }
  return [...apkValid, ...jobs];
}

export async function waitForDownloadJob(
  settings: DownloadSettings,
  token: string,
  jobId: string,
  onUpdate?: (job: DownloadJob) => void,
): Promise<DownloadJob> {
  const started = Date.now();
  let current = await getDownloadJob(settings, token, jobId);
  onUpdate?.(current);
  while (current.status === "queued" || current.status === "running") {
    if (Date.now() - started > 15 * 60 * 1000) {
      throw new Error(t("feedback.downloadSlow"));
    }
    await new Promise((r) => setTimeout(r, 1500));
    current = await getDownloadJob(settings, token, jobId);
    onUpdate?.(current);
  }
  return current;
}

export function jobStatusLabel(status: DownloadJobStatus): string {
  if (status === "queued") return t("downloadSheet.jobQueued");
  if (status === "running") return t("downloadSheet.jobRunning");
  if (status === "done") return t("downloadSheet.jobDone");
  return t("downloadSheet.jobError");
}
