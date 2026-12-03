const pkg = require("./package.json");
const fs = require("fs");
const path = require("path");

const EAS_PROJECT_ID = "eaae8e25-f5ae-48b4-9ca5-1023d77701f7";
const easBuild = process.env.EAS_BUILD === "true";
const googleServices = fs.existsSync(path.join(__dirname, "google-services.json"))
  ? "./google-services.json"
  : undefined;

const isExpoGo = process.env.EXPO_GO === "1";

export default {
  expo: {
    name: "NLC",
    slug: "nlc",
    version: pkg.version,
    // Same value locally and on EAS. Gating this on EAS_BUILD made the CLI
    // fingerprint exposdk:54.0.0 while the worker used appVersion, and
    // Configure expo-updates aborted.
    ...(isExpoGo ? {} : { runtimeVersion: { policy: "appVersion" } }),
    updates: isExpoGo
      ? { enabled: false }
      : {
          url: `https://u.expo.dev/${EAS_PROJECT_ID}`,
          fallbackToCacheTimeout: 0,
          // Native: only a new APK picks this up. JS also calls applyOtaUpdate on launch.
          checkAutomatically: "ON_LOAD",
        },
    scheme: "nlc",
    orientation: "portrait",
    icon: "./assets/icon.png",
    userInterfaceStyle: "dark",
    newArchEnabled: true,
    ios: {
      bundleIdentifier: process.env.NLC_IOS_BUNDLE_ID || "app.nlc.player",
      buildNumber: "1",
      supportsTablet: true,
      infoPlist: {
        UIBackgroundModes: ["audio"],
        NSAppTransportSecurity: {
          NSAllowsArbitraryLoads: true,
          NSAllowsLocalNetworking: true,
        },
        NSLocalNetworkUsageDescription:
          "NLC se conecta a tu NAS, WebDAV y Navidrome en la red local.",
        NSPhotoLibraryUsageDescription:
          "NLC usa las fotos que elijas para guardar fotos de progreso en este dispositivo.",
        NSCameraUsageDescription: "NLC usa la cámara para emparejar la TUI de escritorio.",
        ITSAppUsesNonExemptEncryption: false,
      },
    },
    android: {
      package: process.env.NLC_ANDROID_PACKAGE || "app.nlc.player",
      versionCode: 26,
      softwareKeyboardLayoutMode: "resize",
      usesCleartextTraffic: true,
      adaptiveIcon: {
        foregroundImage: "./assets/adaptive-icon.png",
        monochromeImage: "./assets/monochrome-icon.png",
        backgroundColor: "#F0EBE3",
      },
      ...(googleServices ? { googleServicesFile: googleServices } : {}),
      permissions: [
        "android.permission.INTERNET",
        "android.permission.FOREGROUND_SERVICE",
        "android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK",
        "android.permission.FOREGROUND_SERVICE_DATA_SYNC",
        "android.permission.WAKE_LOCK",
        "android.permission.POST_NOTIFICATIONS",
        "android.permission.SCHEDULE_EXACT_ALARM",
        "android.permission.REQUEST_INSTALL_PACKAGES",
      ],
      blockedPermissions: ["android.permission.RECORD_AUDIO"],
    },
    plugins: [
      "./plugins/with-gradle-memory.js",
      ["expo-router", { root: "./src/app" }],
      "expo-secure-store",
      "expo-web-browser",
      [
        "expo-splash-screen",
        {
          backgroundColor: "#000000",
          image: "./assets/splash-icon.png",
          imageWidth: 140,
        },
      ],
      [
        "expo-audio",
        {
          microphonePermission: false,
          recordAudioAndroid: false,
        },
      ],
      "./plugins/with-lan-bridge.js",
      [
        "expo-camera",
        {
          cameraPermission: "NLC uses the camera to pair the desktop TUI.",
        },
      ],
      "./plugins/with-media-skip-buttons.js",
      "./plugins/with-headless-video.js",
      ["expo-image-picker", {
        photosPermission: "NLC uses the photos you select to save progress photos on this device.",
        cameraPermission: "NLC uses the camera to pair the desktop TUI.",
        microphonePermission: false,
      }],
      ["expo-video", { supportsBackgroundPlayback: true, supportsPictureInPicture: true }],
      [
        "expo-screen-orientation",
        {
          initialOrientation: "PORTRAIT_UP",
        },
      ],
      "./plugins/with-lan-cleartext.js",
      "expo-sqlite",
      "expo-asset",
      "expo-updates",
      [
        "expo-notifications",
        {
          icon: "./assets/notification-icon.png",
          color: "#E4D5B8",
          defaultChannel: "ota",
        },
      ],
    ],
    web: {
      // "server" makes GET / HTML; Expo Go then fails to load the native bundle.
      output: process.env.EXPO_PUBLIC_NLC_WEB_REMOTE === "1" ? "single" : easBuild || process.env.EXPO_PUBLIC_NLC_DEMO === "1" ? "server" : "single",
    },
    experiments: {
      typedRoutes: true,
    },
    extra: {
      eas: {
        projectId: EAS_PROJECT_ID,
      },
      githubReleases: "https://github.com/JuanCarlosGP/NLC/releases/latest",
      githubApk: "https://github.com/JuanCarlosGP/NLC/releases/download/apk/NLC.apk",
    },
  },
};
