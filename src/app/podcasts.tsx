import { useThemeId } from "@/lib/appearance/use-theme-id";
import { createStyles } from "@/lib/appearance/density";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { Text, TextInput } from "@/components/ui/themed-text";
import { useFocusEffect, useRouter } from "expo-router";
import { Download, Mic } from "lucide-react-native";
import { AlbumRow } from "@/components/library/album-row";
import { TrackRow } from "@/components/library/track-row";
import { Screen } from "@/components/ui/screen";
import { useDownloadSettings } from "@/hooks/use-download-settings";
import { getAlbum, getAlbums, getTracks } from "@/lib/db/catalog";
import { nasScanOk } from "@/lib/db/from-source";
import { albumHref } from "@/lib/library/href";
import type { Album, Track } from "@/lib/nas/types";
import { usePlayer } from "@/lib/player/player-context";
import { useSettings } from "@/lib/settings/settings-context";
import { useI18n } from "@/lib/i18n/context";
import { triggerUiHaptic } from "@/lib/ui-haptics";
import { colors, fonts, type } from "@/lib/theme";

export default function PodcastsScreen() {
  useThemeId();
  const router = useRouter();
  const { t } = useI18n();
  const { source, ready, settings } = useSettings();
  const download = useDownloadSettings();
  const { playTracks, current, shuffle, toggleShuffle } = usePlayer();
  const [albums, setAlbums] = useState<Album[]>([]);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [url, setUrl] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const offlineOnly = !(await nasScanOk(source));
      const podcasts = await getAlbums({ home: "podcast", offlineOnly });
      setAlbums(podcasts);
      if (podcasts.length === 1) {
        const detail = await getAlbum(podcasts[0]!.id, offlineOnly);
        setTracks(detail?.tracks ?? []);
      } else if (!podcasts.length) {
        // yt-dlp dumps land as one file per album (podcast_episode), not as shows.
        setTracks(await getTracks({ kind: "podcast", offlineOnly }));
      } else {
        setTracks([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t("podcasts.loadError"));
    } finally {
      setLoading(false);
    }
  }, [source, t]);

  useFocusEffect(
    useCallback(() => {
      if (ready) void refresh();
    }, [ready, refresh]),
  );

  useEffect(() => {
    if (ready) void refresh();
  }, [ready, refresh]);

  useEffect(() => {
    if (download.job?.status === "done") {
      void refresh();
    }
  }, [download.job?.status, refresh]);

  async function onAddPodcast() {
    if (!url.trim() || download.busy || !download.settings.enabled) return;
    triggerUiHaptic();
    try {
      await download.enqueue(url.trim(), "podcast");
      setUrl("");
    } catch {
      // feedback is already updated by download context
    }
  }

  const episodeCount = useMemo(() => {
    if (tracks.length) return tracks.length;
    return albums.reduce((sum, album) => sum + (album.trackCount ?? 0), 0);
  }, [albums, tracks]);

  return (
    <Screen>
      <View style={styles.header}>
        <View style={styles.art}>
          <Mic color={colors.accent} size={36} strokeWidth={1.8} />
        </View>
        <Text style={type.label}>{t("common.list")}</Text>
        <Text style={type.pageTitle}>{t("podcasts.title")}</Text>
        <Text style={type.meta}>
          {loading
            ? t("common.loading")
            : episodeCount
              ? t(episodeCount === 1 ? "podcasts.episodeOne" : "podcasts.episodeMany", {
                  count: episodeCount,
                })
              : t("podcasts.emptyInPath", { path: settings.podcastSharePath || "Podcasts" })}
        </Text>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <View style={styles.addBar}>
        <TextInput
          value={url}
          onChangeText={setUrl}
          placeholder="https://www.youtube.com/watch?v=…"
          placeholderTextColor={colors.muted}
          autoCapitalize="none"
          autoCorrect={false}
          editable={download.settings.enabled && !download.busy}
          onSubmitEditing={() => void onAddPodcast()}
          returnKeyType="go"
          style={styles.addInput}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("downloadSheet.send")}
          disabled={!download.settings.enabled || download.busy || !url.trim()}
          onPress={() => void onAddPodcast()}
          style={({ pressed }) => [
            styles.addBtn,
            { opacity: !download.settings.enabled || download.busy || !url.trim() ? 0.45 : pressed ? 0.8 : 1 },
          ]}
        >
          <Download size={18} color={colors.accentText} strokeWidth={2} />
        </Pressable>
      </View>
      {!download.settings.enabled ? (
        <Text style={type.meta}>{t("downloadSheet.enable")}</Text>
      ) : download.feedback ? (
        <Text style={[type.meta, { color: download.feedback.color }]}>{download.feedback.text}</Text>
      ) : null}

      {!loading && !albums.length && !tracks.length ? (
        <Text style={type.body}>
          {t("podcasts.emptyHintDownload", { path: settings.podcastSharePath || "Podcasts" })}
        </Text>
      ) : null}

      {tracks.length ? (
        <>
          <View style={styles.actions}>
            <Pressable
              onPress={() => void playTracks(tracks, 0)}
              style={({ pressed }) => [styles.btn, styles.solid, { opacity: pressed ? 0.8 : 1 }]}
            >
              <Text style={styles.solidText}>{t("common.play")}</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                void (async () => {
                  if (!shuffle) await toggleShuffle();
                  await playTracks(tracks, Math.floor(Math.random() * tracks.length));
                })();
              }}
              style={({ pressed }) => [styles.btn, styles.ghost, { opacity: pressed ? 0.8 : 1 }]}
            >
              <Text style={styles.ghostText}>{t("common.shuffle")}</Text>
            </Pressable>
          </View>
          {tracks.map((track, index) => (
            <TrackRow
              key={track.id}
              track={track}
              index={index + 1}
              active={current?.id === track.id}
              onPress={() => void playTracks(tracks, index)}
            />
          ))}
        </>
      ) : (
        albums.map((album) => (
          <AlbumRow
            key={album.id}
            album={album}
            subtitle={t("podcasts.kind")}
            onPress={() => router.push(albumHref(album.id))}
          />
        ))
      )}
    </Screen>
  );
}

const styles = createStyles(() => ({
  header: { gap: 6, paddingTop: 8 },
  art: {
    width: 96,
    height: 96,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#2A322E",
    marginBottom: 8,
  },
  actions: { flexDirection: "row", gap: 10 },
  btn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
  },
  solid: { backgroundColor: colors.accent },
  ghost: { borderWidth: 1, borderColor: colors.rule },
  solidText: { fontFamily: fonts.sansMedium, color: colors.accentText, fontSize: 14 },
  ghostText: { fontFamily: fonts.sansMedium, color: colors.ink, fontSize: 14 },
  error: { ...type.body, color: colors.danger },
  addBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  addInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.rule,
    backgroundColor: colors.sheetRaised,
    color: colors.ink,
    fontFamily: fonts.sans,
    fontSize: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
  },
  addBtn: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
}));
