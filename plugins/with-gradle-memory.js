/**
 * The release KSP worker runs out of metaspace on GitHub-hosted runners
 * and then the Gradle daemon never exits. Give it room and do not keep a daemon.
 */
const { withAppBuildGradle, withGradleProperties } = require("expo/config-plugins");

function upsert(items, key, value) {
  const row = items.find((item) => item.type === "property" && item.key === key);
  if (row) row.value = value;
  else items.push({ type: "property", key, value });
}

function withGradleMemory(config) {
  config = withGradleProperties(config, (mod) => {
    upsert(mod.modResults, "org.gradle.jvmargs", "-Xmx4096m -XX:MaxMetaspaceSize=1024m -Dfile.encoding=UTF-8");
    upsert(mod.modResults, "kotlin.daemon.jvmargs", "-Xmx2048m -XX:MaxMetaspaceSize=1024m");
    upsert(mod.modResults, "org.gradle.daemon", "false");
    upsert(mod.modResults, "reactNativeArchitectures", "arm64-v8a");
    upsert(mod.modResults, "expo.useLegacyPackaging", "true");
    upsert(mod.modResults, "android.packagingOptions.doNotStrip", "**/libffmpeg.zip.so,**/libpython.zip.so");
    return mod;
  });

  config = withAppBuildGradle(config, (mod) => {
    const contents = mod.modResults.contents;
    if (!contents.includes("abiFilters")) {
      mod.modResults.contents = contents.replace(
        /defaultConfig\s*\{/,
        'defaultConfig {\n        ndk {\n            abiFilters "arm64-v8a"\n        }',
      );
    }
    return mod;
  });

  return config;
}

module.exports = withGradleMemory;
