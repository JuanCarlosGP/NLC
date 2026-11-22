import { expose } from "./registry";
import { getDb } from "@/lib/db/client";
import { BackendError } from "./protocol";
import { loadNasSettings, loadNasPassword } from "@/lib/settings/storage.impl";
import { usesLocal, usesNas } from "@/lib/settings/service-source";
import { createVideoClient } from "@/lib/video/source";
import { listVideoShows, videoSeriesRoot, videoMoviesRoot, videoShareRoot } from "@/lib/video/catalog";
import { isLocalVideoPath, LOCAL_VIDEO_ROOT } from "@/lib/local/local-video";
import { toWebDavPath, type WebDavEntry } from "@/lib/nas/webdav";

function normalizePath(path: unknown): string | null {
  if (typeof path !== "string" || path.length > 4096 || !path.startsWith("/") || /[\\\u0000-\u001f]/.test(path)) return null;
  const normalized = toWebDavPath(path).replace(/\/+$/, "");
  const segments = normalized.slice(1).split("/");
  if (segments.length > 32 || segments.some(part => !part || part === ".." || part === ".")) return null;
  return normalized;
}

function parentPath(path: string) {
  return path.slice(0, path.lastIndexOf("/"));
}

function withinRoot(path: string, root: string) {
  return path === root || path.startsWith(`${root}/`);
}

async function remember(path: string, directory: boolean) {
  await (await getDb()).runAsync(
    "INSERT INTO backend_resources(kind, id, directory) VALUES ('video', ?, ?) ON CONFLICT(kind,id) DO UPDATE SET directory=excluded.directory",
    path, directory ? 1 : 0,
  );
}

async function knownVideo(path: string) {
  return (await getDb()).getFirstAsync<{ directory: number }>(
    "SELECT directory FROM backend_resources WHERE kind='video' AND id=?",
    path,
  );
}

async function openCatalog() {
  const [settings, password] = await Promise.all([loadNasSettings(), loadNasPassword()]);
  const share = videoShareRoot(settings);
  const nasRoots = usesNas(settings, "video") && share
    ? [videoSeriesRoot(settings), videoMoviesRoot(settings), share]
        .map(root => normalizePath(root.replace(/^\/{2,}/, "/")))
        .filter((root): root is string => root !== null)
    : [];
  const hasLocal = usesLocal(settings, "video") && Boolean(settings.videoLocalFolderUri.trim());
  return {
    settings,
    password,
    client: createVideoClient(settings, password),
    rootFor: (path: string) => isLocalVideoPath(path)
      ? (hasLocal ? LOCAL_VIDEO_ROOT : undefined)
      : nasRoots.find(root => withinRoot(path, root)),
  };
}

type VideoCatalog = Awaited<ReturnType<typeof openCatalog>>;

async function listChildren(catalog: VideoCatalog, path: string) {
  const entries = await catalog.client.listDir(path);
  const children: WebDavEntry[] = [];
  for (const entry of entries) {
    const id = normalizePath(entry.path);
    if (id && parentPath(id) === path && catalog.rootFor(id)) {
      await remember(id, entry.dir);
      children.push({ ...entry, path: id });
    }
  }
  return children;
}

async function requireFolder(catalog: VideoCatalog, path: string) {
  const root = catalog.rootFor(path);
  if (!root) throw new BackendError(404, "unknown_video_folder");

  // Links and watch history can skip straight to a directory the desktop has never listed.
  const unlisted: string[] = [];
  let parent = path;
  while (parent !== root && !(await knownVideo(parent))?.directory) {
    unlisted.push(parent);
    parent = parentPath(parent);
  }
  for (const child of unlisted.reverse()) {
    const entries = await listChildren(catalog, parent);
    if (!entries.some(entry => entry.dir && entry.path === child)) {
      throw new BackendError(404, "unknown_video_folder");
    }
    parent = child;
  }
}

async function requireFile(catalog: VideoCatalog, path: unknown) {
  const id = normalizePath(path);
  const root = id ? catalog.rootFor(id) : undefined;
  if (!id || !root || id === root) throw new BackendError(404, "unknown_video");
  const row = await knownVideo(id);
  if (row?.directory === 0) return id;

  const parent = parentPath(id);
  await requireFolder(catalog, parent);
  const entries = await listChildren(catalog, parent);
  if (!entries.some(entry => !entry.dir && entry.path === id)) throw new BackendError(404, "unknown_video");
  return id;
}

expose("video.shows", async () => {
  const catalog = await openCatalog();
  const shows = await listVideoShows(catalog.settings, catalog.password);
  for (const show of shows) {
    const path = normalizePath(show.path);
    if (path && catalog.rootFor(path)) await remember(path, !show.file);
  }
  return shows;
}, { domain: "video", atomic: false });

expose("video.list", async (path: string) => {
  const normalized = normalizePath(path);
  if (!normalized) throw new BackendError(400, "invalid_video");
  const catalog = await openCatalog();
  await requireFolder(catalog, normalized);
  return listChildren(catalog, normalized);
}, { domain: "video", atomic: false });

export async function resolveVideoFile(path: string) {
  return requireFile(await openCatalog(), path);
}

export async function videoMedia(path: string) {
  const catalog = await openCatalog();
  const id = await requireFile(catalog, path);
  const source = await catalog.client.playable(id);
  return typeof source === "string" ? { uri: source } : source;
}
