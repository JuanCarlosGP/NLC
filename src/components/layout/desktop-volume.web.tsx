import { useState, useSyncExternalStore } from "react";
import { Volume2, VolumeX } from "lucide-react-native";
import { remoteEnabled } from "@/lib/backend/profile";
import { useI18n } from "@/lib/i18n/context";
import { getBrowserMusicVolume, saveBrowserMusicVolume } from "@/lib/player/browser-music-volume";
import { usePlayer } from "@/lib/player/player-context";
import { mediaSession, playbackClientId } from "@/lib/player/session.web";

function canAdjustVolume() {
  const { owner, kind } = mediaSession.getSnapshot();
  return !remoteEnabled || (owner === playbackClientId && kind === "audio");
}

function sliderToVolume(sliderVal: number): number {
  const norm = Math.max(0, Math.min(1000, sliderVal)) / 1000;
  // Quadratic curve gives much more travel distance and precision to low volumes
  const v = norm * norm;
  return Math.round(v * 1000) / 1000;
}

function volumeToSlider(v: number): number {
  const clamped = Math.max(0, Math.min(1, v));
  return Math.round(Math.sqrt(clamped) * 1000);
}

export function DesktopVolume() {
  const { t } = useI18n();
  const { player } = usePlayer();
  const enabled = useSyncExternalStore(mediaSession.subscribe, canAdjustVolume, canAdjustVolume);
  const [volume, setVolume] = useState(getBrowserMusicVolume);
  const [prevVolume, setPrevVolume] = useState(() => (getBrowserMusicVolume() > 0 ? getBrowserMusicVolume() : 0.8));
  const isMuted = volume === 0;
  const Icon = isMuted ? VolumeX : Volume2;
  const pct = Math.round(volume * 100);
  const label = enabled ? `${t("chrome.browserVolume")}: ${pct}%` : t("chrome.browserVolumeHint");

  function updateVolume(next: number) {
    const clamped = Math.max(0, Math.min(1, next));
    saveBrowserMusicVolume(clamped);
    mediaSession.setMusicVolume(clamped);
    if (player) {
      try { (player as any).volume = clamped; } catch {}
    }
    setVolume(clamped);
  }

  function toggleMute() {
    if (!enabled) return;
    if (volume > 0) {
      setPrevVolume(volume);
      updateVolume(0);
    } else {
      updateVolume(prevVolume > 0 ? prevVolume : 0.8);
    }
  }

  function handleWheel(e: React.WheelEvent) {
    if (!enabled) return;
    e.preventDefault();
    // Fine-grained 1% adjustments for low volume, 2% otherwise
    const delta = volume < 0.1 ? 0.01 : 0.02;
    const step = e.deltaY < 0 ? delta : -delta;
    const next = Math.max(0, Math.min(1, Math.round((volume + step) * 1000) / 1000));
    updateVolume(next);
  }

  return (
    <div
      className="nlc-player-volume"
      title={label}
      onWheel={handleWheel}
    >
      <button
        type="button"
        className="nlc-volume-btn"
        disabled={!enabled}
        onClick={toggleMute}
        aria-label={isMuted ? t("player.unmute") : t("player.mute")}
        title={isMuted ? t("player.unmute") : `${pct}%`}
      >
        <Icon size={17} aria-hidden={true} />
      </button>
      <input
        type="range"
        min={0}
        max={1000}
        step={1}
        value={volumeToSlider(volume)}
        aria-label={label}
        aria-valuenow={pct}
        title={`${pct}%`}
        disabled={!enabled}
        onPointerDown={(event) => {
          try { event.currentTarget.setPointerCapture?.(event.pointerId); } catch {}
        }}
        onChange={(event) => {
          const next = sliderToVolume(event.currentTarget.valueAsNumber);
          updateVolume(next);
        }}
      />
    </div>
  );
}
