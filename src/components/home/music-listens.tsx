import { useThemeId } from "@/lib/appearance/use-theme-id";
import { createStyles, densityData } from "@/lib/appearance/density";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Platform, Pressable, View, type DimensionValue } from "react-native";
import { Text } from "@/components/ui/themed-text";
import { Play } from "lucide-react-native";
import { useFocusEffect } from "expo-router";
import { CoverRail } from "@/components/home/cover-rail";
import { LibraryTile } from "@/components/library/library-tile";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Cover } from "@/components/ui/cover";
import { useTrackArtwork } from "@/hooks/use-cover-url";
import { onBackendChange } from "@/lib/backend/remote";
import { subscribeCatalog } from "@/lib/db/catalog";
import { useI18n } from "@/lib/i18n/context";
import { clearListenStats, loadListenRows, playableLibrary, savedMusic, subscribeListens } from "@/lib/library/listens";
import type { ListenMode, ListenRow } from "@/lib/library/listen-queue";
import type { Track } from "@/lib/nas/types";
import { usePlayer } from "@/lib/player/player-context";
import { useTrackActions } from "@/lib/player/track-actions-context";
import { colors, fonts, type } from "@/lib/theme";

let playError = "";
const playErrorListeners = new Set<() => void>();

function setPlayError(message: string) {
  playError = message;
  for (const listener of playErrorListeners) listener();
}

function usePlayError() {
  const [message, setMessage] = useState(playError);
  useEffect(() => {
    const update = () => setMessage(playError);
    playErrorListeners.add(update);
    return () => {
      playErrorListeners.delete(update);
    };
  }, []);
  return message;
}

const coverCell = (Platform.OS === "web" ? "var(--nlc-cover-rail-cell, 210px)" : 168) as DimensionValue;

export function useLibraryPlayback() {
  const { playTracks } = usePlayer();
  const playMode = useCallback(
    async (mode: ListenMode, startId?: string, recents: Track[] = []) => {
      try {
        const queue = await playableLibrary(mode, startId, recents);
        if (queue.length) await playTracks(queue, 0);
        setPlayError("");
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        setPlayError(/phone_unavailable/i.test(message) ? "phone" : message);
      }
    },
    [playTracks],
  );
  return { playMode };
}

export function MusicListens({ compact = false }: { compact?: boolean }) {
  useThemeId();
  const { t } = useI18n();
  const { playMode } = useLibraryPlayback();
  const { playTracks } = usePlayer();
  const playError = usePlayError();
  const [tracks, setTracks] = useState<Track[]>([]);
  const [rows, setRows] = useState<ListenRow[]>([]);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);
  const limit = compact ? 24 : 48;

  const refresh = useCallback(async () => {
    const [music, stats] = await Promise.all([savedMusic(), loadListenRows()]);
    setTracks(music);
    setRows(stats);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  useEffect(() => subscribeListens(() => void refresh()), [refresh]);
  useEffect(() => subscribeCatalog(() => void refresh()), [refresh]);

  useEffect(
    () =>
      onBackendChange((domain) => {
        if (domain === "catalog" || domain === "*") void refresh();
      }),
    [refresh],
  );

  const ranked = useMemo(() => {
    const byId = new Map(tracks.map((track) => [track.id, track]));
    const heard = rows
      .map((row) => ({ row, track: byId.get(row.id) }))
      .filter((item): item is { row: ListenRow; track: Track } => Boolean(item.track));
    const top = heard
      .filter((item) => item.row.plays >= 2)
      .sort((a, b) => b.row.plays - a.row.plays || b.row.lastPlayedAt - a.row.lastPlayedAt);
    const latest = [...heard].sort((a, b) => b.row.lastPlayedAt - a.row.lastPlayedAt);
    const plays = heard.reduce((sum, item) => sum + item.row.plays, 0);
    return { top: top.slice(0, limit), latest: latest.slice(0, limit), plays, heard: heard.length };
  }, [limit, rows, tracks]);

  return (
    <View style={styles.wrap}>
      {playError ? (
        <Text style={styles.error}>{playError === "phone" ? t("music.phoneUnavailable") : playError}</Text>
      ) : null}
      {ranked.plays ? (
        <View style={styles.statsRow}>
          <Text style={type.meta}>
            {t(ranked.plays === 1 ? "music.statsPlaysOne" : "music.statsPlays", { count: ranked.plays })} ·{" "}
            {t(ranked.heard === 1 ? "music.statsHeardOne" : "music.statsHeard", { count: ranked.heard })}
          </Text>
          <Pressable
            onPress={() => setConfirmReset(true)}
            style={({ pressed }) => ({ opacity: pressed ? 0.6 : 0.75 })}
          >
            <Text style={styles.resetLink}>{t("music.resetStats")}</Text>
          </Pressable>
        </View>
      ) : (
        <Text style={type.meta}>{t("music.statsEmpty")}</Text>
      )}
      {ranked.top.length ? (
        <ListenCovers
          tone="lead"
          title={t("music.mostPlayed")}
          items={ranked.top}
          onPlay={() => void playMode("plays")}
          onPress={(track) => void playMode("plays", track.id)}
        />
      ) : null}
      {ranked.latest.length ? (
        <LatestBanner
          title={t("music.latestTitle")}
          items={ranked.latest}
          countLabel={t(ranked.latest.length === 1 ? "music.songOne" : "music.songMany", { count: ranked.latest.length })}
          onPress={() => void playTracks(ranked.latest.map((item) => item.track), 0)}
        />
      ) : null}
      <ConfirmDialog
        open={confirmReset}
        title={t("music.resetStatsTitle")}
        message={t("music.resetStatsMessage")}
        confirmLabel={t("music.resetStats")}
        cancelLabel={t("common.cancel")}
        destructive
        busy={resetting}
        onCancel={() => {
          if (!resetting) setConfirmReset(false);
        }}
        onConfirm={() => {
          setResetting(true);
          void clearListenStats()
            .then(() => refresh())
            .catch(() => {})
            .finally(() => {
              setResetting(false);
              setConfirmReset(false);
            });
        }}
      />
    </View>
  );
}

function ListenCovers({
  tone,
  title,
  items,
  onPlay,
  onPress,
}: {
  tone: "lead" | "strip";
  title: string;
  items: { row: ListenRow; track: Track }[];
  onPlay: () => void;
  onPress: (track: Track) => void;
}) {
  useThemeId();
  return (
    <View style={styles.section} {...densityData(tone === "lead" ? "listen-lead-section" : "listen-strip-section")}>
      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle} {...densityData(tone === "lead" ? "listen-lead-title" : "listen-strip-title")}>{title}</Text>
        <Pressable accessibilityLabel={title} onPress={onPlay} style={({ pressed }) => [styles.play, { opacity: pressed ? 0.7 : 1 }]}>
          <Play size={14} color={colors.ink} strokeWidth={2} />
        </Pressable>
      </View>
      <CoverRail role={tone === "lead" ? "listen-lead" : "listen-strip"}>
        {items.map(({ track }) => (
          <View key={`${title}-${track.id}`} style={styles.cell}>
            <ListenTile track={track} onPress={() => onPress(track)} />
          </View>
        ))}
      </CoverRail>
    </View>
  );
}

function ListenTile({ track, onPress }: { track: Track; onPress: () => void }) {
  useThemeId();
  const cover = useTrackArtwork(track);
  const { openTrackActions } = useTrackActions();
  return (
    <LibraryTile
      id={track.id}
      title={track.title}
      subtitle={track.artistName}
      uri={cover}
      onPress={onPress}
      onLongPress={() => openTrackActions(track)}
    />
  );
}

function LatestBanner({
  title,
  items,
  countLabel,
  onPress,
}: {
  title: string;
  items: { row: ListenRow; track: Track }[];
  countLabel: string;
  onPress: () => void;
}) {
  useThemeId();
  const first = items[0]!.track;
  const cover = useTrackArtwork(first);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => [styles.banner, { opacity: pressed ? 0.85 : 1 }]}
    >
      <Cover id={first.id} uri={cover} size={104} radius={10} label={first.title} />
      <View style={styles.bannerMeta}>
        <Text style={styles.bannerTitle} numberOfLines={1}>{title}</Text>
        <Text style={styles.bannerSub} numberOfLines={1}>
          {first.title} · {first.artistName} · {countLabel}
        </Text>
      </View>
      <View style={styles.bannerPlay}>
        <Play size={24} color={colors.accentText} fill={colors.accentText} strokeWidth={2} />
      </View>
    </Pressable>
  );
}

const styles = createStyles(() => ({
  wrap: { gap: 12 },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  resetLink: {
    fontFamily: fonts.sansMedium,
    fontSize: 12,
    color: colors.muted,
  },
  error: { ...type.body, color: colors.danger },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 20,
    minHeight: 140,
    paddingHorizontal: 24,
    paddingVertical: 22,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.rule,
    backgroundColor: colors.sheetRaised,
  },
  bannerMeta: {
    flex: 1,
    gap: 6,
    minWidth: 0,
  },
  bannerTitle: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 22,
    color: colors.ink,
  },
  bannerSub: {
    fontFamily: fonts.sans,
    fontSize: 15,
    color: colors.muted,
  },
  bannerPlay: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  section: { gap: 8 },
  sectionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  sectionTitle: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.ink },
  play: { width: 28, height: 28, alignItems: "center", justifyContent: "center" },
  cell: {
    width: coverCell,
    flexGrow: 0,
    flexShrink: 0,
    paddingHorizontal: 6,
    paddingBottom: 18,
  },
}));
