import { createElement, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/ui/themed-text";
import { attachBrowserVideo, mediaSession, loadMediaSession, playbackClientId } from "@/lib/player/session.web";
import { Smartphone, MonitorPlay, Play, AlertCircle } from "lucide-react-native";
import { colors, fonts } from "@/lib/theme";

export function ControlledVideo({
  path,
  startAt,
  onPlayingChange,
  onEnded,
}: {
  source?: unknown;
  path: string;
  startAt: number;
  onPlayingChange(playing: boolean): void;
  onEnded(): void;
}) {
  const state = useSyncExternalStore(mediaSession.subscribe, mediaSession.getSnapshot, mediaSession.getSnapshot);
  const container = useRef<HTMLDivElement>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void loadMediaSession()
      .then(async () => {
        const current = mediaSession.getSnapshot();
        if (current.kind !== "video" || current.videoPath !== path) {
          await mediaSession.video(path, startAt);
        }
      })
      .catch((err) => {
        if (active) setError(String(err));
      });
    return () => {
      active = false;
    };
  }, [path, startAt]);

  useEffect(() => {
    if (container.current) {
      attachBrowserVideo(container.current);
    }
  }, [state.videoPath, state.playNonce, state.owner]);

  // Capture native ended event from video child
  useEffect(() => {
    const el = container.current;
    if (!el) return;
    const handleEndedCapture = () => {
      onEnded();
    };
    el.addEventListener("ended", handleEndedCapture, true);
    return () => {
      el.removeEventListener("ended", handleEndedCapture, true);
    };
  }, [onEnded]);

  useEffect(() => {
    onPlayingChange(state.playing);
  }, [state.playing, onPlayingChange]);

  useEffect(() => {
    if (
      state.kind === "video" &&
      state.videoPath === path &&
      state.duration > 0 &&
      state.currentTime >= state.duration - 0.5 &&
      !state.playing
    ) {
      onEnded();
    }
  }, [state.kind, state.videoPath, path, state.duration, state.currentTime, state.playing, onEnded]);

  const isLocalPlayback = state.kind === "video" && state.videoPath === path && state.owner === playbackClientId;

  const handleTransfer = () => {
    setError("");
    void (state.kind === "video" && state.videoPath === path
      ? mediaSession.transfer("browser")
      : mediaSession.video(path, startAt)
    ).catch((err) => setError(String(err)));
  };

  return (
    <View style={styles.root}>
      {isLocalPlayback ? (
        createElement("div", {
          ref: container,
          style: { width: "100%", height: "100%", flex: 1, backgroundColor: "#000" },
        })
      ) : (
        <View style={styles.fallbackContainer}>
          <View style={styles.card}>
            {state.owner === "phone" ? (
              <Smartphone color={colors.accent} size={40} strokeWidth={1.8} />
            ) : (
              <MonitorPlay color={colors.accent} size={40} strokeWidth={1.8} />
            )}
            <Text style={styles.title}>
              {state.kind !== "video" || state.videoPath !== path
                ? "Vídeo listo para reproducir"
                : state.owner === "phone"
                ? "Reproduciendo en el dispositivo móvil"
                : "Reproduciendo en otro navegador"}
            </Text>
            <Text style={styles.subtitle}>
              Puedes transferir la reproducción a este navegador en cualquier momento.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={handleTransfer}
              style={({ pressed }) => [styles.actionButton, pressed && { opacity: 0.85 }]}
            >
              <Play color={colors.accentText} size={18} fill={colors.accentText} />
              <Text style={styles.actionButtonText}>Reproducir en este navegador</Text>
            </Pressable>
          </View>
        </View>
      )}

      {!!error && (
        <View style={styles.errorBanner}>
          <AlertCircle color={colors.accent} size={18} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#000",
  },
  fallbackContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  card: {
    maxWidth: 420,
    width: "100%",
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 16,
    padding: 28,
    alignItems: "center",
    gap: 12,
  },
  title: {
    fontSize: 17,
    fontFamily: fonts.sansSemiBold,
    color: "#fff",
    textAlign: "center",
  },
  subtitle: {
    fontSize: 13,
    fontFamily: fonts.sans,
    color: "rgba(255, 255, 255, 0.6)",
    textAlign: "center",
    lineHeight: 18,
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.accent,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 24,
    marginTop: 8,
  },
  actionButtonText: {
    color: colors.accentText,
    fontSize: 14,
    fontFamily: fonts.sansSemiBold,
  },
  errorBanner: {
    position: "absolute",
    bottom: 24,
    left: 24,
    right: 24,
    backgroundColor: "rgba(20, 20, 20, 0.95)",
    borderWidth: 1,
    borderColor: "rgba(240, 80, 80, 0.4)",
    borderRadius: 10,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  errorText: {
    color: "#f87171",
    fontSize: 13,
    fontFamily: fonts.sansMedium,
    flex: 1,
  },
});
