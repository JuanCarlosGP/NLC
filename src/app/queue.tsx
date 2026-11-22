import { useEffect } from "react";
import { Platform, Pressable, View, useWindowDimensions } from "react-native";
import { useRouter } from "expo-router";
import { ListMusic } from "lucide-react-native";
import { Screen } from "@/components/ui/screen";
import { Text } from "@/components/ui/themed-text";
import { TrackRow } from "@/components/library/track-row";
import { useNowPlaying } from "@/hooks/use-now-playing";
import { usePlayerUi } from "@/lib/player/player-ui-context";
import { useI18n } from "@/lib/i18n/context";
import { useThemeId } from "@/lib/appearance/use-theme-id";
import { createStyles } from "@/lib/appearance/density";
import { colors, fonts, type } from "@/lib/theme";

export default function QueueRoute() {
  useThemeId();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { t } = useI18n();
  const { openNowPlaying } = usePlayerUi();
  const { queue, index, current, playTracks, toggleShuffle, shuffle } = useNowPlaying();

  const desktop = Platform.OS === "web" && width >= 1000;

  useEffect(() => {
    if (!desktop) {
      openNowPlaying();
      if (router.canGoBack()) router.back();
      else router.replace("/");
    }
  }, [desktop, openNowPlaying, router]);

  if (!desktop) return null;

  return (
    <Screen>
      <View style={styles.header}>
        <View style={styles.art}>
          <ListMusic color={colors.accent} size={36} strokeWidth={1.8} />
        </View>
        <Text style={type.label}>{t("common.list")}</Text>
        <Text style={type.pageTitle}>{t("player.queueTitle")}</Text>
        <Text style={type.meta}>
          {queue.length
            ? t(queue.length === 1 ? "music.songOne" : "music.songMany", { count: queue.length })
            : t("player.queueEmpty")}
        </Text>
      </View>

      {queue.length ? (
        <>
          <View style={styles.actions}>
            <Pressable
              onPress={() => void playTracks(queue, 0)}
              style={({ pressed }) => [styles.btn, styles.solid, { opacity: pressed ? 0.8 : 1 }]}
            >
              <Text style={styles.solidText}>{t("common.play")}</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                toggleShuffle();
                if (!shuffle) {
                  void playTracks(queue, Math.floor(Math.random() * queue.length));
                }
              }}
              style={({ pressed }) => [
                styles.btn,
                styles.ghost,
                shuffle ? styles.activeGhost : null,
                { opacity: pressed ? 0.8 : 1 },
              ]}
            >
              <Text style={[styles.ghostText, shuffle ? styles.activeGhostText : null]}>
                {t("common.shuffle")}
              </Text>
            </Pressable>
          </View>
          {queue.map((track, i) => (
            <TrackRow
              key={`${track.id}-${i}`}
              track={track}
              index={i + 1}
              active={current?.id === track.id && i === index}
              onPress={() => void playTracks(queue, i)}
            />
          ))}
        </>
      ) : (
        <Text style={type.body}>{t("player.queueEmpty")}</Text>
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
    backgroundColor: "#2A3038",
    marginBottom: 8,
  },
  actions: { flexDirection: "row", gap: 10, marginVertical: 8 },
  btn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
  },
  solid: { backgroundColor: colors.accent },
  ghost: { borderWidth: 1, borderColor: colors.rule },
  activeGhost: { borderColor: colors.accent, backgroundColor: "rgba(224, 169, 109, 0.15)" },
  solidText: { fontFamily: fonts.sansMedium, color: colors.accentText, fontSize: 14 },
  ghostText: { fontFamily: fonts.sansMedium, color: colors.ink, fontSize: 14 },
  activeGhostText: { color: colors.accent },
}));
