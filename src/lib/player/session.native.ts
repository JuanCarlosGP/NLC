import { openIsolatedHealthDb } from "@/lib/db/sqlite-client";
import { readMediaRemap, onMediaRemap } from "./media-remap";
import { getDb } from "@/lib/db/client";
import { serialize, assertWriteAvailable } from "@/lib/backend/native";
import { markWatching, flushWatchProgress } from "@/lib/video/watch-history.impl";
import { seriesFromPath, episodeLocation } from "@/lib/video/browse";
import { parseEpisodeName } from "@/lib/video/onepiece";
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";
import { createVideoPlayer, type VideoPlayer } from "expo-video";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createMediaSession, type MediaState, type PreparedMedia } from "./session-core";
import { createMusicSource } from "@/lib/nas/source-factory.internal";
import { createVideoClient } from "@/lib/video/source";
import { loadNasSettings, loadNasPassword } from "@/lib/settings/storage.impl";
import { getLocalUri, noteListen, pushRecent } from "@/lib/db/catalog.impl";
import { publishWebEvent } from "@/lib/backend/native-module";
import { LOCK_SCREEN_OPTIONS, lockScreenMetadata, resolveLockScreenArtwork } from "./lock-screen";
import { onLocalMoveLock } from "@/lib/local/move-lock";
import { onLocalMoveRemap } from "@/lib/local/move/service";
const KEY = "nlc.media-session.v1";
let lastPlaying=false;let lastEvent = 0; let lastRevision = -1; let saveQueue: Promise<unknown> = Promise.resolve();
let sessionDb:ReturnType<typeof openIsolatedHealthDb>|null=null;
function saveSession(state:MediaState){const value=JSON.stringify(state);const result=saveQueue.then(async()=>{const db=await (sessionDb??=openIsolatedHealthDb());await db.runAsync("INSERT OR REPLACE INTO meta(key,value) VALUES (?,?)",KEY,value);});saveQueue=result.catch(()=>{});return result;}
export const mediaSession = createMediaSession({
 changed: state => { if (state.playing!==lastPlaying || state.revision !== lastRevision || (state.owner === "phone" && Date.now() - lastEvent > 900)) { lastEvent = Date.now(); lastRevision = state.revision;lastPlaying=state.playing; publishWebEvent({ type: "change", domain: "playback" }); } },
 save: saveSession,
 prepare: async (state, report) => {
  const settings = await loadNasSettings(), password = await loadNasPassword();
  if (state.kind === "video") {
   const path = state.videoPath!, series = seriesFromPath(path), location = episodeLocation(path);
   const episode = watchedEpisode(path, series.title);
   await markWatching({ seriesId: series.id, seriesTitle: series.title, path, ...location, ...episode, positionSec: state.currentTime, durationSec: state.duration });
   let savedAt = 0;
   const progress = (position: number, duration: number, playing: boolean, ended = false) => { report(position, duration, playing, ended); if (Date.now() - savedAt > 3500 || ended) { savedAt = Date.now(); void serialize(async()=>{await assertWriteAvailable();await flushWatchProgress(position, duration, path);}).catch(()=>{}); } };
   const source = await createVideoClient(settings, password).playable(state.videoPath!);
   const player = createVideoPlayer(source); player.timeUpdateEventInterval = 1; player.staysActiveInBackground = true; player.showNowPlayingNotification = true;
   const listeners = [player.addListener("timeUpdate", value => progress(value.currentTime, player.duration, player.playing)), player.addListener("playingChange", value => progress(player.currentTime, player.duration, value.isPlaying)), player.addListener("playToEnd", () => progress(player.duration, player.duration, false, true))];
   try { await waitReady(() => player.status === "readyToPlay", () => player.status === "error"); } catch (error) { listeners.forEach(item => item.remove()); player.release(); throw error; }
   return { object: player, play: () => player.play(), pause: () => player.pause(), seek: seconds => { player.currentTime = seconds; }, dispose: () => { listeners.forEach(item => item.remove()); player.release(); } };
  }
  await setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: "doNotMix", interruptionModeAndroid: "doNotMix" });
  const track = state.queue[state.index]; const uri = await getLocalUri(track.id); const source = uri || await createMusicSource(settings, password).streamUrl(track.id);
  const player = createAudioPlayer(source, { updateInterval: 250 });
  let sawPlayback = false;
  let listenedMs = 0;
  let lastTickAt = 0;
  let listenRecorded = false;
  const subscription = player.addListener("playbackStatusUpdate", value => {
    const nowMs = Date.now();
    if (value.playing) {
      sawPlayback = true;
      if (lastTickAt > 0) listenedMs += Math.min(1000, Math.max(0, nowMs - lastTickAt));
      lastTickAt = nowMs;
      const thresholdMs = value.duration > 0 && value.duration < 40 ? value.duration * 500 : 20000;
      if (!listenRecorded && listenedMs >= thresholdMs) {
        listenRecorded = true;
        void serialize(async()=>{await assertWriteAvailable();await noteListen(track);}).catch(()=>{});
      }
    } else {
      lastTickAt = 0;
    }
    const isEnded = Boolean(value.didJustFinish || (sawPlayback && !value.playing && value.duration > 0.5 && value.currentTime >= value.duration - 0.35));
    report(value.currentTime, value.duration, value.playing, isEnded);
  });
  const skip = (player as any).addListener("lockScreenSkip", (value: { direction: string }) => { void mediaSession.next(value.direction === "previous" ? -1 : 1).catch(()=>{}); });
  try { await waitReady(() => player.isLoaded, () => player.currentStatus.playbackState === "error"); } catch (error) { subscription.remove(); skip.remove(); player.remove(); throw error; }
  void serialize(async()=>{await assertWriteAvailable();await pushRecent(track);}).catch(()=>{});
  let disposed = false;
  return {
    object: player,
    play: () => { player.play(); },
    committed: () => {
      try {
        player.setActiveForLockScreen(true, lockScreenMetadata(track), LOCK_SCREEN_OPTIONS);
      } catch {}
      void resolveLockScreenArtwork(track).then(artworkUrl => {
        if (disposed || !artworkUrl) return;
        try { player.updateLockScreenMetadata(lockScreenMetadata(track, artworkUrl)); } catch {}
      }).catch(() => {});
    },
    pause: () => player.pause(),
    seek: seconds => player.seekTo(seconds),
    dispose: () => {
      disposed = true;
      subscription.remove();
      skip.remove();
      try { player.clearLockScreenControls(); } catch {}
      player.remove();
    },
  };
 },
});
async function waitReady(ready: () => boolean, failed: () => boolean) { const end = Date.now() + 15000; while (!ready()) { if (failed() || Date.now() > end) throw new Error("media_unavailable"); await new Promise(resolve => setTimeout(resolve, 50)); } }
let loaded: Promise<void> | null = null;
export function loadMediaSession() {return loaded??=(async()=>{
 const db=await getDb(),stored=await db.getFirstAsync<{value:string}>("SELECT value FROM meta WHERE key=?",KEY);
 const raw=stored?.value??await AsyncStorage.getItem(KEY);
 if(raw){const value=JSON.parse(raw);if(Array.isArray(value.queue)&&value.queue.length<=10000){const mapping=await readMediaRemap(db);mediaSession.restore(remapState(value,mapping.ids,mapping.uris));if(!stored)await saveSession(mediaSession.getSnapshot());}}
})().catch(error=>{loaded=null;throw error;});}

onLocalMoveLock(active => { if (active) void mediaSession.control("pause"); });
onLocalMoveRemap((ids, uris) => { const state = mediaSession.getSnapshot(); const queue = state.queue.map(track => ({ ...track, id: ids.get(track.id) ?? track.id, coverId: track.coverId ? uris.get(track.coverId) ?? track.coverId : track.coverId, artworkUrl: track.artworkUrl ? uris.get(track.artworkUrl) ?? track.artworkUrl : track.artworkUrl })); mediaSession.restore({ ...state, queue, videoPath: state.videoPath ? ids.get(state.videoPath) ?? state.videoPath : null });void saveSession(mediaSession.getSnapshot()).catch(()=>{}); });

import { bindGlobalDevicePlayer, findDeviceTrack } from "@/lib/bridge/device-player";
import { decodeVideoId } from "@/lib/video/onepiece";
bindGlobalDevicePlayer(query => serialize(async () => {
 await loadMediaSession();
 if(query.op?.startsWith("web-"))return handleTuiWebMedia(query);
 const state = mediaSession.getSnapshot(), op = query.op || "status";
 if (op === "play") {
  if (query.id?.startsWith("video:")) await mediaSession.video(decodeVideoId(query.id.slice(6)));
  else await findDeviceTrack(query.id).then(track => { if (track) return mediaSession.play([track]); });
 } else if (op === "pause") { if ((query.paused !== "0") === state.playing) await mediaSession.control("toggle"); }
 else if (op === "stop") await mediaSession.control("pause");
 return { ok: true, pos: state.currentTime, dur: state.duration, paused: !state.playing, ended: !state.playing && state.duration > 0 && state.currentTime >= state.duration - 0.5 };
}));

setInterval(() => mediaSession.expireBrowser(), 2000);

import { knownTrack, knownTracks } from "@/lib/backend/known-media.native";
import { resolveVideoFile } from "@/lib/backend/video.native";
const tuiQueues=new Map<string,{stage:string;part:number;tracks:import("@/lib/nas/types").Track[];expires:number}>();
async function handleTuiWebMedia(query:Record<string,string>):Promise<Record<string,unknown>> {
 const client=query.client;if(!/^[a-zA-Z0-9_-]{16,80}$/.test(client||""))throw new Error("invalid_client");
 const op=query.op.slice(4);
 if(op==="state"){const state=mediaSession.getSnapshot();return {ok:true,state:state.revision===Number(query.revision)?{...state,queue:undefined}:state};}
 if(op==="queue") {
  for(const [id,value] of tuiQueues)if(value.expires<Date.now())tuiQueues.delete(id);
  const ids=JSON.parse(query.queue),part=Number(query.part);
  if(!/^[a-zA-Z0-9_-]{16,80}$/.test(query.stage||"")||!Array.isArray(ids)||ids.length>10||ids.some(id=>typeof id!=="string")||!Number.isInteger(part)||part<0)throw new Error("invalid_queue");
  let entry=tuiQueues.get(client);
  if(part===0){if(tuiQueues.size>=8&&!entry)throw new Error("too_many_clients");entry={stage:query.stage,part:0,tracks:[],expires:Date.now()+60000};tuiQueues.set(client,entry);}
  if(!entry||entry.stage!==query.stage||entry.part!==part||entry.tracks.length+ids.length>10000)throw new Error("invalid_queue_sequence");
  const tracks=await knownTracks(ids);entry.tracks.push(...tracks);entry.part++;entry.expires=Date.now()+60000;return {ok:true,count:entry.tracks.length};
 }
 if(op==="prepare") {
  const id=query.id||"", position=Number(query.position||0);if(!Number.isFinite(position)||position<0)throw new Error("invalid_position");
  let selection;
  if (id.startsWith("video:")) {
    const videoPath = await resolveVideoFile(decodeVideoId(id.slice(6)));
    selection = { videoPath, position };
  }
  else {const track=await knownTrack(id), current=mediaSession.getSnapshot(),staged=tuiQueues.get(client),queue=staged&&staged.expires>Date.now()?staged.tracks:current.queue,index=queue.findIndex(item=>item.id===track.id);selection={queue:index>=0?queue:[track],index:Math.max(0,index),position};tuiQueues.delete(client);}
  return {ok:true,...mediaSession.prepareSelection(client,query.lease,selection)};
 }
 if(op==="confirm")return {ok:true,state:await mediaSession.confirmTransfer(client,query.lease)};
 if(op==="control") {const state=mediaSession.getSnapshot();if(state.owner!==client)return {ok:true,state};if(!["pause","toggle","seek"].includes(query.method))throw new Error("unknown_media_control");await mediaSession.control(query.method,query.method==="seek"?Number(query.position):undefined,Number(query.revision));return {ok:true,state:mediaSession.getSnapshot()};}
 if(op==="progress") {await reportRemotePlayback(client,Number(query.revision),Number(query.sequence),Number(query.position),Number(query.duration),query.playing==="1",query.ended==="1");return {ok:true};}
 throw new Error("unknown_media_control");
}

function watchedEpisode(path: string, seriesTitle: string): { number: number; title: string } {
 const file = path.split("/").pop() || "";
 const parsed = parseEpisodeName(file);
 if (parsed && parsed.number > 0 && parsed.number < 99_000) return parsed;
 return { number: 0, title: file || seriesTitle };
}

function remapState(state:MediaState, ids:Record<string,string>, uris:Record<string,string>) {
 return {...state,queue:state.queue.map(track=>({...track,id:ids[track.id]??track.id,coverId:track.coverId?uris[track.coverId]??track.coverId:track.coverId,artworkUrl:track.artworkUrl?uris[track.artworkUrl]??track.artworkUrl:track.artworkUrl})),videoPath:state.videoPath?ids[state.videoPath]??state.videoPath:null};
}
onMediaRemap(async(ids,uris)=>{await loadMediaSession();const state=remapState(mediaSession.getSnapshot(),ids,uris);mediaSession.restore(state);await saveSession(mediaSession.getSnapshot());publishWebEvent({type:"change",domain:"playback"});});

let lastRemoteVideoSave = 0;
export async function reportRemotePlayback(client:string,revision:number,sequence:number,position:number,duration:number,playing:boolean,ended:boolean) {
 const before=mediaSession.getSnapshot();
 const accepted=mediaSession.reportBrowser(client,revision,sequence,position,duration,playing,ended);
 if(accepted&&ended)await mediaSession.settleBrowserEnd();
 if(accepted&&before.kind==="video"&&before.videoPath&&(Date.now()-lastRemoteVideoSave>3500||ended)) {
  lastRemoteVideoSave=Date.now();const path=before.videoPath,series=seriesFromPath(path),location=episodeLocation(path);
  await assertWriteAvailable();
  await markWatching({seriesId:series.id,seriesTitle:series.title,path,...location,...watchedEpisode(path,series.title),positionSec:position,durationSec:duration});
  publishWebEvent({type:"change",domain:"preferences"});
 }
 return accepted;
}
