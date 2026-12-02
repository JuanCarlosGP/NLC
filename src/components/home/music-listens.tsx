import { useThemeId } from "@/lib/appearance/use-theme-id";
import { createStyles, densityData } from "@/lib/appearance/density";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Platform, Pressable, View, type DimensionValue } from "react-native";
import { Text } from "@/components/ui/themed-text";
import { Play } from "lucide-react-native";
import { useFocusEffect } from "expo-router";
import { CoverRail } from "@/components/home/cover-rail";
import { LibraryTile } from "@/components/library/library-tile";
import { useTrackArtwork } from "@/hooks/use-cover-url";
import { onBackendChange } from "@/lib/backend/remote";
import { subscribeCatalog } from "@/lib/db/catalog";
import { useI18n } from "@/lib/i18n/context";
import { loadListenRows, playableLibrary, savedMusic, subscribeListens } from "@/lib/library/listens";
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

const HEADING_MODES: { id: ListenMode; label: string }[] = [
  { id: "likes", label: "music.liked" },
  { id: "shuffle", label: "music.shuffleAll" },
  { id: "library", label: "music.allSongs" },
];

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
  const playError = usePlayError();
  const [tracks, setTracks] = useState<Track[]>([]);
  const [rows, setRows] = useState<ListenRow[]>([]);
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
    const top = [...heard].sort((a, b) => b.row.plays - a.row.plays || b.row.lastPlayedAt - a.row.lastPlayedAt);
    const latest = [...heard].sort((a, b) => b.row.lastPlayedAt - a.row.lastPlayedAt);
    const plays = heard.reduce((sum, item) => sum + item.row.plays, 0);
    return { top: top.slice(0, limit), latest: latest.slice(0, limit), plays, heard: heard.length };
  }, [limit, rows, tracks]);

  return (
    <View style={styles.wrap}>
      <View style={styles.heading}>
        <Text style={type.sectionTitle}>{t("music.stats")}</Text>
        <View style={styles.headingActions}>
          {HEADING_MODES.map((mode) => (
            <Pressable key={mode.id} onPress={() => void playMode(mode.id)} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
              <Text style={styles.headingAction}>{t(mode.label)}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      {playError ? (
        <Text style={styles.error}>{playError === "phone" ? t("music.phoneUnavailable") : playError}</Text>
      ) : null}
      {ranked.plays ? (
        <Text style={type.meta}>
          {t(ranked.plays === 1 ? "music.statsPlaysOne" : "music.statsPlays", { count: ranked.plays })} ·{" "}
          {t(ranked.heard === 1 ? "music.statsHeardOne" : "music.statsHeard", { count: ranked.heard })}
        </Text>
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
        <ListenCovers
          tone="strip"
          title={t("music.latest")}
          items={ranked.latest}
          onPlay={() => void playMode("latest")}
          onPress={(track) => void playMode("latest", track.id)}
        />
      ) : null}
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

const styles = createStyles(() => ({
  wrap: { gap: 12 },
  heading: { flexDirection: "row", alignItems: "center", gap: 20 },
  headingActions: { flexDirection: "row", alignItems: "center", gap: 16 },
  headingAction: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.ink },
  error: { ...type.body, color: colors.danger },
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
