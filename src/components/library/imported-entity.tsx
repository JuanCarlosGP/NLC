import { useThemeId } from "@/lib/appearance/use-theme-id";
import { createStyles, densityData } from "@/lib/appearance/density";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AppState, Platform, Pressable, View } from "react-native";
import { Text, TextInput } from "@/components/ui/themed-text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { runOnJS, useSharedValue } from "react-native-reanimated";
import {
  ArrowDownCircle,
  CircleCheck,
  Heart,
  Globe,
  Pause,
  Play,
  Search,
  Shuffle,
  Trash2,
  X,
} from "lucide-react-native";
import { SortablePlaylistTracks } from "@/components/library/sortable-playlist-tracks";
import { Cover } from "@/components/ui/cover";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { TintWash } from "@/components/ui/tint-wash";
import { mergeDockOnScroll, useDock } from "@/lib/dock-context";
import { useDownloadSettings } from "@/hooks/use-download-settings";
import { usePlayer } from "@/lib/player/player-context";
import { usePlayerUi } from "@/lib/player/player-ui-context";
import {
  downloadSearchQuery,
  enqueueSearchDownloads,
  checkDownloaderHealth,
} from "@/lib/podcasts/downloader";
import { watchNasDownloads } from "@/lib/podcasts/download-progress";
import { matchedNasTracks } from "@/lib/spotify/match";
import { useSpotify } from "@/lib/spotify/spotify-context";
import { formatPlaylistDuration } from "@/lib/spotify/txt";
import type { ImportedPlaylist } from "@/lib/spotify/types";
import { usePlaylistActions } from "@/lib/spotify/playlist-actions-context";
import { triggerUiHaptic } from "@/lib/ui-haptics";
import { useI18n } from "@/lib/i18n/context";
import { colors, coverTint, fonts, layout, type } from "@/lib/theme";

const PAGE = 20;
const COVER = 200;

export function ImportedEntityView({
  playlist,
  onDelete,
  onToggleLiked,
}: {
  playlist: ImportedPlaylist;
  onDelete?: () => void | Promise<void>;
  onToggleLiked?: () => void;
}) {
  useThemeId();
  const { t } = useI18n();
  const { playTracks, current, playing, togglePlay, shuffle, toggleShuffle } = usePlayer();
  const { miniPlayerDismissed } = usePlayerUi();
  const { settings, token, ready: downloadReady } = useDownloadSettings();
  const { rematchPlaylist, reorderPlaylistTracks } = useSpotify();
  const { openPlaylistActions } = usePlaylistActions();
  const dock = useDock();
  const insets = useSafeAreaInsets();
  const mini =
    dock?.enabled !== false && current && !miniPlayerDismissed
      ? layout.miniPlayerHeight + layout.miniPlayerGap
      : 0;
  const reserved = dock?.reservedBottom ?? insets.bottom + layout.dockHeight + layout.dockMargin;
  const bottomInset = reserved + mini + 24;
  const scrollRef = useRef<Animated.ScrollView>(null);
  const scrollY = useSharedValue(0);
  const viewportTop = useSharedValue(0);
  const viewportHeight = useSharedValue(0);
  const maxScroll = useSharedValue(0);
  const [dragging, setDragging] = useState(false);
  const scrollNative = useMemo(() => Gesture.Native(), []);
  const [visible, setVisible] = useState(PAGE);
  const [query, setQuery] = useState("");
  const searchRef = useRef<TextInput>(null);
  const focusSearch = () => searchRef.current?.focus();
  const searchTap = useMemo(
    () =>
      Gesture.Tap()
        .maxDistance(12)
        .maxDeltaX(12)
        .maxDeltaY(12)
        .maxDuration(300)
        .onEnd((_event, success) => {
          if (success) {
            runOnJS(focusSearch)();
          }
        }),
    [],
  );
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [confirmSuccess, setConfirmSuccess] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [fetchNote, setFetchNote] = useState<string | null>(null);
  const playable = matchedNasTracks(playlist.tracks);
  const missing = useMemo(
    () => playlist.tracks.filter((track) => !track.matched),
    [playlist.tracks],
  );
  const nasStats = useMemo(() => {
    const inMobile = playlist.tracks.length;
    const onNas = playlist.tracks.filter((track) => Boolean(track.matched)).length;
    const offTime = playlist.tracks.filter((track) => {
      const local = track.matched;
      if (!local) return true;
      if (!track.durationMs || !local.durationMs) return false;
      return Math.abs(track.durationMs - local.durationMs) > 3000;
    });
    const exact = offTime.length === 0 && onNas === inMobile && inMobile > 0;
    const offTitles = offTime.map((track) => track.title);
    const offLabel =
      offTitles.length <= 4
        ? offTitles.join(", ")
        : t("importedEntity.andMore", { list: offTitles.slice(0, 4).join(", "), count: offTitles.length - 4 });
    return { inMobile, onNas, exact, offLabel, offCount: offTime.length };
  }, [playlist.tracks, t]);
  const rematchTried = useRef<string | null>(null);
  const rematchRef = useRef(rematchPlaylist);
  rematchRef.current = rematchPlaylist;

  const local = playlist.kind === "local";

  // Re-link after NAS downloads / previous broken matches, including on return to the app.
  useEffect(() => {
    const tryRematch = () => {
      if (!missing.length) {
        rematchTried.current = null;
        return;
      }
      if (rematchTried.current === playlist.id) return;
      rematchTried.current = playlist.id;
      void rematchPlaylist(playlist.id);
    };
    tryRematch();
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;
      rematchTried.current = null;
      tryRematch();
    });
    return () => sub.remove();
  }, [missing.length, playlist.id, rematchPlaylist]);
  const liked = Boolean(playlist.liked);
  const totalMs = useMemo(
    () => playlist.tracks.reduce((sum, track) => sum + (track.durationMs || 0), 0),
    [playlist.tracks],
  );
  const playingHere = Boolean(current && playable.some((track) => track.id === current.id));
  const tint = coverTint(playlist.id);
  const nasLabel = missing.length
    ? t("importedEntity.downloadPending", { count: missing.length })
    : playable.length
      ? t("importedEntity.onNas", { count: playable.length })
      : t("importedEntity.nothingOnNas");
  const nasColor = missing.length
    ? colors.accent
    : playable.length
      ? colors.ok
      : colors.muted;

  function playFrom(index = 0) {
    if (!playable.length) return;
    void playTracks(playable, index);
  }

  function onMainPlay() {
    triggerUiHaptic();
    if (playingHere) {
      void togglePlay();
      return;
    }
    playFrom(0);
  }

  function onNasPress() {
    if (!missing.length) {
      setInfoOpen(true);
      return;
    }
    if (!downloadReady) {
      setFetchNote(t("importedEntity.configureYtdlp"));
      return;
    }
    setConfirmSuccess(false);
    setConfirmOpen(true);
  }

  async function runNasFetch() {
    if (!missing.length || fetching) return;
    setFetching(true);
    setFetchNote(null);
    const queue = [...missing];

    try {
      await checkDownloaderHealth(settings, token);
    } catch (err) {
      setFetchNote(err instanceof Error ? err.message : t("importedEntity.downloaderFail"));
      setFetching(false);
      return;
    }

    setConfirmSuccess(true);
    await new Promise((resolve) => setTimeout(resolve, 520));
    setConfirmOpen(false);
    setConfirmSuccess(false);

    void (async () => {
      try {
        setFetchNote(t("importedEntity.fetchQueuing", { count: queue.length }));
        const jobs = await enqueueSearchDownloads(
          settings,
          token,
          queue.map((track) => ({
            query: downloadSearchQuery(track.title, track.artistName),
            title: track.title,
            artist: track.artistName,
            kind: "song",
            durationMs: track.durationMs || null,
          })),
        );
        setFetchNote(
          jobs.length < queue.length
            ? t("importedEntity.fetchQueuedPartial", { done: jobs.length, total: queue.length })
            : t("importedEntity.fetchQueued", { count: jobs.length }),
        );
        const playlistId = playlist.id;
        void watchNasDownloads(
          settings,
          token,
          jobs.map((job) => job.id),
          (summary) => {
            rematchTried.current = null;
            setFetchNote(
              summary.failed
                ? t("importedEntity.fetchPartialRematch", {
                    done: summary.done,
                    failed: summary.failed,
                  })
                : t("importedEntity.fetchOkRematch", { done: summary.done }),
            );
            void (async () => {
              await new Promise((resolve) => setTimeout(resolve, 1500));
              await rematchRef.current(playlistId);
              setFetchNote(
                summary.failed
                  ? t("importedEntity.fetchPartialDone", {
                      done: summary.done,
                      failed: summary.failed,
                    })
                  : t("importedEntity.fetchOkDone", { done: summary.done }),
              );
            })();
          },
        );
      } catch (err) {
        setFetchNote(err instanceof Error ? err.message : t("importedEntity.downloadFail"));
      } finally {
        setFetching(false);
      }
    })();
  }

  const searching = Boolean(query.trim());
  const filtered = useMemo(() => {
    const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!tokens.length) return playlist.tracks;
    return playlist.tracks.filter((track) => {
      const blob = `${track.title} ${track.artistName} ${track.albumName}`.toLowerCase();
      return tokens.every((token) => blob.includes(token));
    });
  }, [playlist.tracks, query]);
  const shown = searching ? filtered : filtered.slice(0, visible);

  function commitReorder(from: number, to: number) {
    if (searching || from === to) return;
    const nextShown = [...shown];
    const [moved] = nextShown.splice(from, 1);
    if (!moved) return;
    nextShown.splice(to, 0, moved);
    void reorderPlaylistTracks(playlist.id, [...nextShown, ...playlist.tracks.slice(visible)]);
  }

  return (
    <View style={styles.page}>
    <TintWash
      id={playlist.id}
      role="playlist-wash"
      from={tint}
      to={colors.void}
      style={[
        styles.wash,
        { height: insets.top + 560 },
        Platform.OS === "web" ? ({ "--nlc-playlist-tint": tint } as object) : null,
      ]}
    />
    <GestureDetector gesture={scrollNative}>
    <Animated.ScrollView
      ref={scrollRef}
      style={styles.page}
      contentContainerStyle={[
        styles.pageContent,
        { paddingTop: insets.top + 8, paddingBottom: bottomInset },
      ]}
      scrollEnabled={!dragging}
      keyboardShouldPersistTaps="always"
      scrollEventThrottle={16}
      showsVerticalScrollIndicator={false}
      onScroll={mergeDockOnScroll(dock, (event) => {
        scrollY.value = event.nativeEvent.contentOffset.y;
      })}
      onLayout={(event) => {
        viewportHeight.value = event.nativeEvent.layout.height;
        const node = scrollRef.current as unknown as {
          measureInWindow?: (callback: (x: number, y: number) => void) => void;
        } | null;
        node?.measureInWindow?.((_x, y) => {
          viewportTop.value = y;
        });
      }}
      onContentSizeChange={(_w, height) => {
        maxScroll.value = Math.max(0, height - viewportHeight.value);
      }}
    >
    <View style={styles.wrap} {...densityData("playlist-stage")}>
      <GestureDetector gesture={searchTap}>
      <Pressable
        accessibilityRole="search"
        accessibilityLabel={t("importedEntity.searchTracks")}
        onPress={focusSearch}
        style={styles.searchBox}
        {...densityData("playlist-search")}
      >
        <Search size={16} color={colors.muted} strokeWidth={2} />
        <TextInput
          ref={searchRef}
          value={query}
          onChangeText={setQuery}
          placeholder={t("importedEntity.searchTracks")}
          placeholderTextColor={colors.muted}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          showSoftInputOnFocus
          style={styles.searchInput}
        />
        {searching ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("importedEntity.clearSearch")}
            hitSlop={8}
            onPress={() => setQuery("")}
          >
            <X size={16} color={colors.inkSoft} strokeWidth={2} />
          </Pressable>
        ) : null}
      </Pressable>
      </GestureDetector>
      <View style={styles.hero} {...densityData("playlist-hero")}>
      <View style={styles.coverWrap} {...densityData("playlist-cover")}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("importedEntity.options")}
          delayLongPress={350}
          onLongPress={() => openPlaylistActions(playlist)}
          style={styles.coverShadow}
        >
          <Cover id={playlist.id} label={playlist.name} uri={playlist.coverUrl} size={COVER} radius={6} />
        </Pressable>
      </View>

      <View style={styles.copy} {...densityData("playlist-copy")}>
      {Platform.OS === "web" ? (
        <Text style={type.label} {...densityData("playlist-kicker")}>
          {t(playlist.kind === "album" ? "playlistActions.album" : "playlistActions.playlist")}
        </Text>
      ) : null}
      <Text style={styles.name} {...densityData("playlist-title")}>{playlist.name}</Text>

      <View style={styles.metaRow} {...densityData("playlist-meta")}>
        <Globe size={13} color={colors.muted} strokeWidth={2} />
        <Text style={styles.meta}>
          {[
            formatPlaylistDuration(totalMs),
            t(
              playlist.tracks.length === 1 ? "importedEntity.tracksOne" : "importedEntity.tracksMany",
              { count: playlist.tracks.length },
            ),
            local ? t("importSheet.nas") : t("importedEntity.onNas", { count: playable.length }),
          ]
            .filter(Boolean)
            .join(" · ")}
        </Text>
      </View>
      </View>
      </View>

      <View style={styles.actionBar} {...densityData("playlist-actions")}>
        <View style={styles.actionLeft}>
          <IconButton label={nasLabel} disabled={fetching} onPress={onNasPress}>
            {!missing.length && playable.length ? (
              <CircleCheck size={24} color={colors.ok} strokeWidth={1.75} />
            ) : (
              <ArrowDownCircle size={24} color={nasColor} strokeWidth={1.75} />
            )}
          </IconButton>
          <IconButton
            label={liked ? t("importedEntity.removeHome") : t("importedEntity.addHome")}
            onPress={() => onToggleLiked?.()}
          >
            <Heart
              size={22}
              color={liked ? colors.accent : colors.inkSoft}
              fill={liked ? colors.accent : "transparent"}
              strokeWidth={1.75}
            />
          </IconButton>
          {onDelete ? (
            <IconButton
              label={t("importedEntity.removePlaylist")}
              onPress={() => setConfirmRemove(true)}
            >
              <Trash2 size={20} color={colors.danger} strokeWidth={1.75} />
            </IconButton>
          ) : null}
        </View>
        <View style={styles.actionRight}>
          <IconButton label={shuffle ? t("importedEntity.shuffleOff") : t("importedEntity.shuffleOn")} onPress={toggleShuffle}>
            <Shuffle size={22} color={shuffle ? colors.accent : colors.inkSoft} strokeWidth={1.75} />
          </IconButton>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={playingHere && playing ? t("common.pause") : t("common.play")}
            disabled={!playable.length && !playingHere}
            onPress={onMainPlay}
            style={({ pressed }) => [
              styles.play,
              { opacity: !playable.length && !playingHere ? 0.4 : pressed ? 0.86 : 1 },
            ]}
            {...densityData("playlist-play")}
          >
            {playingHere && playing ? (
              <Pause color={colors.accentText} size={28} fill={colors.accentText} />
            ) : (
              <View style={styles.playIcon}>
                <Play color={colors.accentText} size={28} fill={colors.accentText} />
              </View>
            )}
          </Pressable>
        </View>
      </View>

      {fetchNote ? <Text style={styles.fetchNote}>{fetchNote}</Text> : null}

      {searching && !filtered.length ? (
        <Text style={styles.fetchNote}>{t("importedEntity.emptySearch", { query: query.trim() })}</Text>
      ) : null}

      <SortablePlaylistTracks
        tracks={shown}
        playlistId={playlist.id}
        playlistCover={playlist.kind === "album" ? null : playlist.coverUrl}
        currentId={current?.id}
        scrollRef={scrollRef}
        scrollY={scrollY}
        viewportTop={viewportTop}
        viewportHeight={viewportHeight}
        maxScroll={maxScroll}
        sortable={!searching}
        onDragActiveChange={setDragging}
        onPlay={(track) => {
          const local = track.matched;
          if (!local) return;
          void playTracks(
            playable,
            Math.max(
              0,
              playable.findIndex((item) => item.id === local.id),
            ),
          );
        }}
        scrollNative={scrollNative}
        onReorder={commitReorder}
      />

      {!searching && visible < playlist.tracks.length ? (
        <Pressable
          onPress={() => setVisible((count) => count + PAGE)}
          style={({ pressed }) => [styles.more, { opacity: pressed ? 0.8 : 1 }]}
        >
          <Text style={styles.moreText}>
            {t("importedEntity.showMore", { count: playlist.tracks.length - visible })}
          </Text>
        </Pressable>
      ) : null}

      <ConfirmDialog
        open={confirmRemove}
        title={t("importedEntity.deleteTitle")}
        message={t("importedEntity.deleteMessage")}
        confirmLabel={t("common.delete")}
        cancelLabel={t("common.cancel")}
        destructive
        busy={removing}
        onCancel={() => {
          if (!removing) setConfirmRemove(false);
        }}
        onConfirm={() => {
          if (!onDelete || removing) return;
          setRemoving(true);
          void Promise.resolve(onDelete()).finally(() => {
            setRemoving(false);
            setConfirmRemove(false);
          });
        }}
      />

      <ConfirmDialog
        open={confirmOpen}
        title={t("importedEntity.downloadTitle")}
        message={t("importedEntity.downloadMessage", { count: missing.length })}
        confirmLabel={t("importedEntity.downloadTitle")}
        cancelLabel={t("common.cancel")}
        destructive={false}
        busy={fetching && confirmOpen && !confirmSuccess}
        success={confirmSuccess}
        onCancel={() => {
          if (!fetching && !confirmSuccess) setConfirmOpen(false);
        }}
        onConfirm={() => void runNasFetch()}
      />

      <ConfirmDialog
        open={infoOpen}
        title={t("importedEntity.nasState")}
        message={[
          t("importedEntity.nasTracksOnNas", { count: nasStats.onNas }),
          t("importedEntity.nasTracksOnPhone", { count: nasStats.inMobile }),
          nasStats.exact
            ? t("importedEntity.nasExactMatch")
            : nasStats.offCount
              ? t("importedEntity.nasOffTime", { labels: nasStats.offLabel })
              : t("importedEntity.nasNoExactMatch"),
        ].join("\n")}
        confirmLabel={t("common.understood")}
        info
        destructive={false}
        onCancel={() => setInfoOpen(false)}
        onConfirm={() => setInfoOpen(false)}
      />
    </View>
    </Animated.ScrollView>
    </GestureDetector>
    </View>
  );
}

function IconButton({
  label,
  onPress,
  disabled,
  children,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  useThemeId();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      hitSlop={8}
      onPress={() => {
        triggerUiHaptic();
        onPress();
      }}
      style={({ pressed }) => [styles.iconBtn, { opacity: disabled ? 0.4 : pressed ? 0.7 : 1 }]}
    >
      {children}
    </Pressable>
  );
}

const styles = createStyles(() => ({
  page: { flex: 1, backgroundColor: "transparent" },
  pageContent: { flexGrow: 1, paddingHorizontal: layout.screenPad },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: colors.rule,
    backgroundColor: colors.sheet,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    ...Platform.select({
      web: { boxShadow: "0 10px 28px rgba(0,0,0,0.35)" } as object,
      ios: {
        shadowColor: "#000",
        shadowOpacity: 0.35,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 6 },
      },
      android: { elevation: 8 },
      default: {},
    }),
  },
  searchInput: {
    flex: 1,
    color: colors.ink,
    fontFamily: fonts.sans,
    fontSize: 16,
    padding: 0,
    ...Platform.select({
      web: { outlineStyle: "none" } as object,
      default: {},
    }),
  },
  wrap: { gap: 10, position: "relative" },
  hero: { gap: 10 },
  copy: { gap: 10 },
  wash: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 560,
    zIndex: 0,
  },
  coverWrap: { alignItems: "center", paddingTop: 22, paddingBottom: 10 },
  coverShadow: {
    borderRadius: 6,
    ...Platform.select({
      web: { boxShadow: "0 18px 44px rgba(0,0,0,0.55)" } as object,
      ios: {
        shadowColor: "#000",
        shadowOpacity: 0.5,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 12 },
      },
      android: { elevation: 14 },
      default: {},
    }),
  },
  name: {
    fontFamily: fonts.sansBold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.4,
    color: colors.ink,
  },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  meta: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted, flex: 1 },
  fetchNote: {
    fontFamily: fonts.sans,
    fontSize: 13,
    lineHeight: 18,
    color: colors.inkSoft,
  },
  actionBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 4,
    paddingBottom: 2,
  },
  actionLeft: { flexDirection: "row", alignItems: "center", gap: 14 },
  actionRight: { flexDirection: "row", alignItems: "center", gap: 12 },
  iconBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  play: {
    width: 56,
    height: 56,
    borderRadius: 999,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  playIcon: { marginLeft: 3 },
  more: {
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.rule,
    backgroundColor: colors.sheet,
    marginTop: 4,
  },
  moreText: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.ink },
}));
