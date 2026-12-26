import { useThemeId } from "@/lib/appearance/use-theme-id";
import { createStyles, insetSpace, pageFrame, space } from "@/lib/appearance/density";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, Platform, Pressable, View } from "react-native";
import { Text } from "@/components/ui/themed-text";
import { useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Music2 } from "lucide-react-native";
import { MusicListens } from "@/components/home/music-listens";
import { AlbumRow } from "@/components/library/album-row";
import { QuickDownloadBar } from "@/components/library/quick-download-bar";
import { TrackRow } from "@/components/library/track-row";
import { Screen } from "@/components/ui/screen";
import { mergeDockOnScroll, useDock } from "@/lib/dock-context";
import { getAlbum, getAlbums } from "@/lib/db/catalog";
import { nasScanOk } from "@/lib/db/from-source";
import { albumHref } from "@/lib/library/href";
import { isLooseSongsAlbum, isPodcastAlbum } from "@/lib/nas/webdav";
import type { Album, Track } from "@/lib/nas/types";
import { usePlayer } from "@/lib/player/player-context";
import { usePlayerUi } from "@/lib/player/player-ui-context";
import { useSettings } from "@/lib/settings/settings-context";
import { useI18n } from "@/lib/i18n/context";
import { colors, fonts, layout, type } from "@/lib/theme";

export default function MusicScreen() {
  useThemeId();
  const router = useRouter();
  const { t } = useI18n();
  const { source, ready } = useSettings();
  const { playTracks, current, shuffle, toggleShuffle } = usePlayer();
  const { miniPlayerDismissed } = usePlayerUi();
  const dock = useDock();
  const insets = useSafeAreaInsets();
  const [albums, setAlbums] = useState<Album[]>([]);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(
    async (forceRescan = false) => {
      setLoading(true);
      setError(null);
      try {
        if (forceRescan && source.refresh) {
          await source.refresh().catch(() => {});
        }
        const offlineOnly = !(await nasScanOk(source));
      const all = await getAlbums({ offlineOnly });
      const loose = all.filter(isLooseSongsAlbum);
      const music = all.filter((album) => !isPodcastAlbum(album) && !isLooseSongsAlbum(album));
      setAlbums(music);
      if (!music.length && loose.length) {
        const details = await Promise.all(loose.map((album) => getAlbum(album.id, offlineOnly)));
        setTracks(details.flatMap((detail) => detail?.tracks ?? []));
      } else if (music.length === 1 && !loose.length) {
        const detail = await getAlbum(music[0]!.id, offlineOnly);
        setTracks(detail?.tracks ?? []);
      } else {
        setTracks([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t("music.loadError"));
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

  const trackCount = useMemo(() => {
    if (tracks.length) return tracks.length;
    return albums.reduce((sum, album) => sum + (album.trackCount ?? 0), 0);
  }, [albums, tracks]);

  const mini =
    dock?.enabled !== false && current && !miniPlayerDismissed
      ? layout.miniPlayerHeight + layout.miniPlayerGap
      : 0;
  const reserved = dock?.reservedBottom ?? insets.bottom + layout.dockHeight + layout.dockMargin;
  const bottom = reserved + mini + 16;
  const pagePadding =
    dock?.enabled === false
      ? ("var(--nlc-workspace-gutter, 24px)" as unknown as number)
      : space(layout.screenPad);

  const listHeader = (
    <>
      <View style={styles.header}>
        <View style={styles.art}>
          <Music2 color={colors.accent} size={36} strokeWidth={1.8} />
        </View>
        <Text style={type.pageTitle}>{t("music.title")}</Text>
        <Text style={type.meta}>
          {loading
            ? t("common.loading")
            : trackCount
              ? t(trackCount === 1 ? "music.songOne" : "music.songMany", { count: trackCount })
              : t("music.empty")}
        </Text>
      </View>

      <MusicListens />

      <QuickDownloadBar kind="song" onDone={() => void refresh(true)} />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {tracks.length ? (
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
      ) : null}
    </>
  );

  return (
    <Screen scroll={false} flush>
      <FlatList
        data={tracks}
        keyExtractor={(item) => item.id}
        initialNumToRender={14}
        maxToRenderPerBatch={12}
        windowSize={5}
        removeClippedSubviews={Platform.OS === "android"}
        scrollEventThrottle={16}
        onScroll={mergeDockOnScroll(dock)}
        contentContainerStyle={[
          styles.listContent,
          pageFrame,
          {
            paddingTop: insetSpace(insets.top, 12),
            paddingBottom: bottom,
            paddingHorizontal: pagePadding,
          },
        ]}
        ListHeaderComponent={listHeader}
        ListHeaderComponentStyle={styles.listHeader}
        renderItem={({ item, index }) => (
          <TrackRow
            track={item}
            index={index + 1}
            active={current?.id === item.id}
            onPress={() => void playTracks(tracks, index)}
          />
        )}
        ListEmptyComponent={
          albums.length ? (
            <View style={styles.albumsList}>
              {albums.map((album) => (
                <AlbumRow
                  key={album.id}
                  album={album}
                  subtitle={t("music.albumBy", { artist: album.artistName })}
                  onPress={() => router.push(albumHref(album.id))}
                />
              ))}
            </View>
          ) : null
        }
      />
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
    backgroundColor: "#2A3038",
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
  listContent: { gap: 18 },
  listHeader: { gap: 18 },
  albumsList: { gap: 18 },
}));
