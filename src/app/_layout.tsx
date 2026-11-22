import { setEditPath } from "@/lib/backend/edit-drafts";
import { usePathname } from "expo-router";
import { WebHostBootstrap } from "@/lib/backend/host-bootstrap";
import { MediaDestination } from "@/components/player/media-destination";
import { RemoteGate } from "@/lib/backend/remote-gate";
import { LocalMoveRecovery } from "@/components/settings/local-move-sheet";
import { useThemeId } from "@/lib/appearance/use-theme-id";
import { IntegrationsProvider } from "@/lib/integrations/integrations-context";
import { createStyles, densityData } from "@/lib/appearance/density";
import { AppearanceProvider } from "@/lib/appearance/context";
import "@/lib/health/backup/service";
import { NutritionProvider } from "@/lib/health/nutrition/nutrition-context";
import { BodyPhotosProvider } from "@/lib/health/body-photos/body-context";
import { MedicationProvider } from "@/lib/health/medication/medication-context";
import { TrainingProvider } from "@/lib/health/training/training-context";
import { type ReactNode, useEffect, useState } from "react";
import { LogBox, Platform, StyleSheet, View, useWindowDimensions } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import {
  useFonts,
  Figtree_400Regular,
  Figtree_500Medium,
  Figtree_600SemiBold,
  Figtree_700Bold,
} from "@expo-google-fonts/figtree";
import { InstrumentSerif_400Regular } from "@expo-google-fonts/instrument-serif";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { ChatSheet } from "@/components/chat/chat-sheet";
import { Dock } from "@/components/layout/dock";
import { DesktopPlayer, DesktopSidebar, DesktopToolbar } from "@/components/layout/desktop-workspace";
import { MiniPlayer } from "@/components/layout/mini-player";
import { NowPlayingSheet } from "@/components/player/now-playing-sheet";
import { PlaylistActionsSheet } from "@/components/library/playlist-actions-sheet";
import { TrackActionsSheet } from "@/components/player/track-actions-sheet";
import { VideoActionsSheet } from "@/components/video/video-actions-sheet";
import { DockProvider, useDock } from "@/lib/dock-context";
import { FavoritesProvider } from "@/lib/favorites/favorites-context";
import { CursorProvider } from "@/lib/cursor/cursor-context";
import { DownloadSettingsProvider } from "@/lib/podcasts/download-settings-context";
import { DownloadProgressHost } from "@/lib/podcasts/download-progress-host";
import { PlayerProvider } from "@/lib/player/player-context";
import { PlayerUiProvider } from "@/lib/player/player-ui-context";
import { TrackActionsProvider } from "@/lib/player/track-actions-context";
import { VideoActionsProvider } from "@/lib/video/video-actions-context";
import { OfflineProvider } from "@/lib/offline/offline-context";
import { BridgeHost } from "@/lib/bridge/bridge-host";
import { SettingsProvider, useSettings } from "@/lib/settings/settings-context";
import { LocaleProvider, useI18n } from "@/lib/i18n/context";
import { ProductivityProvider } from "@/lib/productivity/productivity-context";
import { RemindersProvider } from "@/lib/reminders/reminders-context";
import { WealthProvider } from "@/lib/wealth/wealth-context";
import { TxActionsProvider } from "@/lib/wealth/tx-actions-context";
import { TaskActionsProvider } from "@/lib/productivity/task-actions-context";
import { WeightProvider } from "@/lib/health/weight/weight-context";
import { ZoneProvider } from "@/lib/zone/zone-context";
import { TaskActionsSheet } from "@/components/productivity/task-actions-sheet";
import { TxActionsSheet } from "@/components/wealth/tx-composer-sheet";
import { PlaylistActionsProvider } from "@/lib/spotify/playlist-actions-context";
import { SpotifyProvider } from "@/lib/spotify/spotify-context";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { Onboarding } from "@/components/onboarding/onboarding";
import { OtaBootstrap } from "@/lib/ota/ota-bootstrap";
import { colors } from "@/lib/theme";

LogBox.ignoreLogs(["expo-notifications: Android Push notifications"]);

SplashScreen.preventAutoHideAsync().catch(() => {});

const fonts = {
  Figtree_400Regular,
  Figtree_500Medium,
  Figtree_600SemiBold,
  Figtree_700Bold,
  InstrumentSerif_400Regular,
  GeistPixelSquare: require("../../assets/fonts/geist/GeistPixel-Square.otf"),
};

export default function RootLayout() {
  const editPath = usePathname();
  useEffect(() => setEditPath(editPath), [editPath]);
  useThemeId();
  const [loaded] = useFonts(fonts);
  const [timedOut, setTimedOut] = useState(false);
  const ready = loaded || timedOut;

  useEffect(() => {
    const timer = setTimeout(() => setTimedOut(true), 12_000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) {
    return <View style={{ flex: 1, backgroundColor: colors.void }} />;
  }

  return (
    <ErrorBoundary>
    <RemoteGate>
    <AppearanceProvider>
    <SafeAreaProvider>
      <SettingsProvider>
        <BridgeHost>
        <LocaleProvider>
        <OtaBootstrap />
        <WebHostBootstrap />
        <LocalMoveRecovery />
        <OnboardingGate>
        <IntegrationsProvider>
        <ZoneProvider>
        <WeightProvider>
        <TrainingProvider>
        <MedicationProvider>
        <BodyPhotosProvider>
        <NutritionProvider>
        <ProductivityProvider>
        <WealthProvider>
        <RemindersProvider>
        <TxActionsProvider>
        <TaskActionsProvider>
        <OfflineProvider>
        <DownloadSettingsProvider>
        <DownloadProgressHost />
        <CursorProvider>
        <SpotifyProvider>
          <FavoritesProvider>
            <PlayerProvider>
              <PlayerUiProvider>
                <TrackActionsProvider>
                <VideoActionsProvider>
                <PlaylistActionsProvider>
                <DockChrome>
                  <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.void }}>
                    <StatusBar style="light" />
                    <WorkspaceChrome>
                    <Stack
                      screenOptions={{
                        headerShown: false,
                        contentStyle: {
                          backgroundColor: colors.void,
                          elevation: 0,
                          ...(Platform.OS === "web" ? { flex: 1 } : null),
                        },
                      }}
                    >
                      <Stack.Screen name="(tabs)" />
                      <Stack.Screen name="album/[id]" />
                      <Stack.Screen name="artist/[id]" />
                      <Stack.Screen name="imported/[id]" />
                      <Stack.Screen name="favorites" />
                      <Stack.Screen name="music" />
                      <Stack.Screen name="podcasts" />
                      <Stack.Screen name="video/browse/[id]" />
                      <Stack.Screen name="video/onepiece" />
                      <Stack.Screen name="video/series/[id]" />
                      <Stack.Screen name="video/saga/[id]" />
                      <Stack.Screen name="video/arc/[id]" />
                      <Stack.Screen name="watch/[...path]" options={{ animation: "fade" }} />
                      <Stack.Screen name="task/[id]" />
                      <Stack.Screen name="focus/today" />
                      <Stack.Screen name="focus/inbox" />
                      <Stack.Screen name="focus/reminders" />
                      <Stack.Screen name="projects" />
                      <Stack.Screen name="project/[id]" />
                      <Stack.Screen name="service-backup" />
                      <Stack.Screen name="health/backup" />
                      <Stack.Screen name="health/nutrition" />
                      <Stack.Screen name="health/body-photos" />
                      <Stack.Screen name="health/medication" />
                      <Stack.Screen name="health/weight" />
                      <Stack.Screen name="health/training/analytics" />
                      <Stack.Screen name="health/training/index" />
                      <Stack.Screen name="health/training/calendar" />
                      <Stack.Screen name="health/training/session/[id]" />
                      <Stack.Screen name="health/whoop" />
                      <Stack.Screen name="wealth/mercury" />
                      <Stack.Screen name="wealth/activity" />
                      <Stack.Screen name="wealth/assets" />
                      <Stack.Screen name="wealth/accounts" />
                      <Stack.Screen name="wealth/asset/[id]" />
                      <Stack.Screen name="now-playing" />
                      <Stack.Screen name="queue" />
                      <Stack.Screen name="desktop-bridge" />
                    </Stack>
                    </WorkspaceChrome>
                    <ChatSheet />
                    <NowPlayingSheet />
                    <TrackActionsSheet />
                    <VideoActionsSheet />
                    <PlaylistActionsSheet />
                    <TaskActionsSheet />
                    <TxActionsSheet />
                  </GestureHandlerRootView>
                </DockChrome>
                </PlaylistActionsProvider>
                </VideoActionsProvider>
                </TrackActionsProvider>
              </PlayerUiProvider>
          </PlayerProvider>
          </FavoritesProvider>
        </SpotifyProvider>
        </CursorProvider>
        </DownloadSettingsProvider>
        </OfflineProvider>
        </TaskActionsProvider>
        </TxActionsProvider>
        </RemindersProvider>
        </WealthProvider>
        </ProductivityProvider>
        </NutritionProvider>
        </BodyPhotosProvider>
        </MedicationProvider>
        </TrainingProvider>
        </WeightProvider>
        </ZoneProvider>
        </IntegrationsProvider>
        </OnboardingGate>
        </LocaleProvider>
        </BridgeHost>
      </SettingsProvider>
    </SafeAreaProvider>
    </AppearanceProvider>
    </RemoteGate>
    </ErrorBoundary>
  );
}

function OnboardingGate({ children }: { children: ReactNode }) {
  useThemeId();
  const { ready, onboardingNeeded } = useSettings();
  const { ready: i18nReady } = useI18n();
  if (!ready || !i18nReady) {
    return <View style={styles.boot} />;
  }
  return (
    <View style={styles.boot}>
      {children}
      {onboardingNeeded ? (
        <View style={styles.onboarding} pointerEvents="auto">
          <Onboarding />
        </View>
      ) : null}
    </View>
  );
}

function DockChrome({ children }: { children: ReactNode }) {
  useThemeId();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const desktop = Platform.OS === "web" && width >= 1000;
  return (
    <DockProvider enabled={!desktop} bottomInset={insets.bottom}>
      {children}
    </DockProvider>
  );
}

function WorkspaceChrome({ children }: { children: ReactNode }) {
  const desktop = useDock()?.enabled === false;
  const pathname = usePathname();
  const watching = pathname === "/watch" || pathname.startsWith("/watch/");
  const showWorkspace = desktop && !watching;

  return (
    <>
      {!desktop && <MediaDestination />}
      <View style={styles.workspace} {...(showWorkspace ? densityData("desktop-workspace") : {})}>
        {showWorkspace && <DesktopSidebar />}
        <View style={styles.workspaceBody}>
          {showWorkspace && <MediaDestination />}
          {showWorkspace && <DesktopToolbar />}
          {children}
          {showWorkspace && <DesktopPlayer />}
        </View>
      </View>
      {!desktop && <><MiniPlayer /><Dock /></>}
    </>
  );
}

const styles = createStyles(() => ({
  workspace: { flex: 1, minHeight: 0, flexDirection: "row" },
  workspaceBody: { flex: 1, minWidth: 0, minHeight: 0 },
  boot: {
    flex: 1,
    backgroundColor: colors.void,
  },
  onboarding: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 200,
    elevation: 200,
    backgroundColor: colors.void,
  },
}));
