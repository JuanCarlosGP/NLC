import { useRouter, usePathname } from "expo-router";
import { watchRoute } from "@/lib/video/onepiece";
import { useState, useSyncExternalStore } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/themed-text";
import { mediaSession, playbackClientId } from "@/lib/player/session.web";
import { remoteEnabled } from "@/lib/backend/profile";
import { colors, type } from "@/lib/theme";
import { useThemeId } from "@/lib/appearance/use-theme-id";
export function MediaDestination() {
  useThemeId();
  const router = useRouter();
  const path = usePathname();
  const state = useSyncExternalStore(mediaSession.subscribe, mediaSession.getSnapshot, mediaSession.getSnapshot);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!remoteEnabled) return null;

  async function transfer(target: "browser" | "phone") {
    setBusy(true);
    setError("");
    try {
      await mediaSession.transfer(target);
      const current = mediaSession.getSnapshot();
      if (target === "browser" && current.kind === "video" && current.videoPath && !path.startsWith("/watch/")) {
        router.push(watchRoute(current.videoPath, current.videoPath.slice(0, current.videoPath.lastIndexOf("/"))));
      }
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View
      style={{
        gap: 4,
        paddingHorizontal: 16,
        paddingVertical: 7,
        borderBottomWidth: 1,
        borderColor: colors.rule,
        backgroundColor: colors.sheet,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Text style={[type.meta, { color: colors.muted }]}>Reproducir en:</Text>
        {(["browser", "phone"] as const).map((target) => {
          const active = target === "phone" ? state.owner === "phone" : state.owner === playbackClientId;
          return (
            <Pressable
              key={target}
              disabled={busy}
              accessibilityRole="radio"
              aria-checked={active}
              accessibilityState={{ checked: active }}
              onPress={() => void transfer(target)}
              style={({ pressed }) => [
                {
                  paddingHorizontal: 10,
                  paddingVertical: 3,
                  borderRadius: 6,
                  borderWidth: 1,
                  borderColor: active ? colors.rule : "transparent",
                  backgroundColor: active ? colors.sheetRaised : "transparent",
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <Text
                style={[
                  type.meta,
                  {
                    color: active ? colors.ink : colors.inkSoft,
                    fontWeight: active ? "600" : "400",
                  },
                ]}
              >
                {target === "phone" ? "Móvil" : "Este navegador"}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {!!error && <Text style={[type.meta, { color: colors.danger }]}>{error}</Text>}
    </View>
  );
}
