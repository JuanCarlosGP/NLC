import { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { Download } from "lucide-react-native";
import { Text, TextInput } from "@/components/ui/themed-text";
import { useDownloadSettings } from "@/hooks/use-download-settings";
import { createStyles } from "@/lib/appearance/density";
import { useThemeId } from "@/lib/appearance/use-theme-id";
import { useI18n } from "@/lib/i18n/context";
import type { DownloadMediaKind } from "@/lib/podcasts/downloader.impl";
import { colors, fonts, type } from "@/lib/theme";
import { triggerUiHaptic } from "@/lib/ui-haptics";

type QuickDownloadBarProps = {
  kind: DownloadMediaKind;
  onDone?: () => void;
};

/** Inline YouTube URL bar to enqueue a song or podcast download directly from a library screen. */
export function QuickDownloadBar({ kind, onDone }: QuickDownloadBarProps) {
  useThemeId();
  const { t } = useI18n();
  const download = useDownloadSettings();
  const [url, setUrl] = useState("");
  const lastDoneIdRef = useRef<string | null>(null);

  useEffect(() => {
    const job = download.job;
    if (job?.status === "done" && job.id && lastDoneIdRef.current !== job.id) {
      lastDoneIdRef.current = job.id;
      onDone?.();
    }
  }, [download.job, onDone]);

  async function onSubmit() {
    if (!url.trim() || download.busy || !download.settings.enabled) return;
    triggerUiHaptic();
    try {
      await download.enqueue(url.trim(), kind);
      setUrl("");
    } catch {
      // feedback is already updated by download context
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.addBar}>
        <TextInput
          value={url}
          onChangeText={setUrl}
          placeholder="https://www.youtube.com/watch?v=…"
          placeholderTextColor={colors.muted}
          autoCapitalize="none"
          autoCorrect={false}
          editable={download.settings.enabled && !download.busy}
          onSubmitEditing={() => void onSubmit()}
          returnKeyType="go"
          style={styles.addInput}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("downloadSheet.send")}
          disabled={!download.settings.enabled || download.busy || !url.trim()}
          onPress={() => void onSubmit()}
          style={({ pressed }) => [
            styles.addBtn,
            {
              opacity:
                !download.settings.enabled || download.busy || !url.trim()
                  ? 0.45
                  : pressed
                    ? 0.8
                    : 1,
            },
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
    </View>
  );
}

const styles = createStyles(() => ({
  container: { gap: 6 },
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
