export const desktopCss = `
[data-nlc-ui="desktop-workspace"] {
  --nlc-page-max: 1440px;
  --nlc-workspace-gutter: clamp(24px, 3vw, 56px);
  --nlc-media-cell: 25%;
  --nlc-shortcut-basis: calc(33.333% - 8px);
  --nlc-shortcut-max: none;
}
[data-nlc-ui="desktop-workspace"] [data-nlc-ui="zone-hero"],
[data-nlc-ui="desktop-workspace"] [data-nlc-ui="zone-switch"] {
  display: none;
}
.nlc-settings-header,
[data-nlc-ui="settings-workspace"] {
  width: 100%;
  max-width: 920px;
  align-self: center;
}
.nlc-settings-header {
  color: var(--nlc-color-ink);
  font: 14px var(--nlc-font-sans);
}
.nlc-settings-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 16px;
  margin: 16px 0 20px;
}
.nlc-settings-header h1 {
  margin: 0;
  font: 600 30px/1.2 var(--nlc-font-sans);
}
.nlc-settings-nav {
  display: flex;
  align-items: stretch;
  flex-wrap: wrap;
  gap: 18px;
  border-bottom: 1px solid var(--nlc-color-rule);
}
.nlc-settings-nav button {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 42px;
  margin-bottom: -1px;
  padding: 0 8px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--nlc-color-inkSoft);
  font: inherit;
  cursor: pointer;
}
.nlc-settings-nav button[aria-pressed="true"] {
  border-bottom-color: var(--nlc-color-accent);
  color: var(--nlc-color-ink);
}
.nlc-settings-nav button:hover {
  background: var(--nlc-color-sheetHover);
  color: var(--nlc-color-ink);
}
.nlc-settings-nav button:focus-visible,
[data-nlc-ui="settings-workspace"] [data-nlc-ui="settings-row"]:focus-visible {
  outline: 1px solid var(--nlc-color-accent);
  outline-offset: -2px;
}
[data-nlc-ui="settings-workspace"] [data-nlc-ui="settings-group"] {
  display: grid;
  grid-template-columns: minmax(112px, 1fr) minmax(0, 4fr);
  align-items: start;
  column-gap: 20px;
  row-gap: 8px;
  border-bottom: 1px solid var(--nlc-color-rule);
  padding-block: 10px 16px;
}
[data-nlc-ui="settings-workspace"] [data-nlc-ui="settings-group-title"] {
  grid-column: 1;
  padding: 13px 0 0;
  color: var(--nlc-color-ink);
  font-size: 14px;
  letter-spacing: normal;
  text-transform: none;
}
[data-nlc-ui="settings-workspace"] [data-nlc-ui="settings-group-body"] {
  grid-column: 2;
  min-width: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
}
[data-nlc-ui="settings-workspace"] [data-nlc-ui="settings-group-hint"] {
  grid-column: 2;
  padding: 0 16px;
}
[data-nlc-ui="settings-workspace"] [data-nlc-ui="settings-row"] {
  min-height: 44px;
  padding-block: 11px;
  border-radius: 6px;
}
[data-nlc-ui="settings-workspace"] [data-nlc-ui="settings-row"][role="button"]:not([aria-disabled="true"]):hover {
  background: var(--nlc-color-sheetHover);
}
[data-nlc-ui="settings-workspace"] [data-nlc-ui="settings-row-meta"] {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  align-items: center;
  column-gap: 12px;
}
[data-nlc-ui="settings-workspace"] [data-nlc-ui="settings-row-meta"] > :last-child {
  text-align: right;
  overflow-wrap: anywhere;
}
[data-nlc-ui="settings-workspace"] [data-nlc-ui="settings-divider"] {
  margin-inline: 16px;
}
[data-nlc-ui="settings-workspace"] [data-nlc-ui="settings-source-picker"] {
  padding: 6px 16px;
}
[data-nlc-ui="settings-workspace"] .nlc-appearance-select {
  padding-inline: 10px !important;
  border: 1px solid var(--nlc-color-rule) !important;
  color: var(--nlc-color-inkSoft) !important;
}
html[data-nlc-theme="geist-pixel"] .nlc-settings-header h1 { font-weight: 400; }
@media (max-width: 700px) {
  [data-nlc-ui="settings-workspace"] [data-nlc-ui="settings-group"] {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    padding-block: 10px;
  }
  [data-nlc-ui="settings-workspace"] [data-nlc-ui="settings-group-title"] { padding-top: 0; }
}
@media (max-width: 480px) {
  .nlc-settings-nav { gap: 4px; }
  .nlc-settings-nav button { padding-inline: 6px; }
  .nlc-settings-nav button > svg { display: none; }
  [data-nlc-ui="settings-workspace"] [data-nlc-ui="settings-row-meta"] { display: flex; }
  [data-nlc-ui="settings-workspace"] [data-nlc-ui="settings-row-meta"] > :last-child { text-align: left; }
}

[data-nlc-ui="desktop-workspace"] [data-nlc-ui="health-actions"],
[data-nlc-ui="desktop-workspace"] [data-nlc-ui="record-cards"] {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr));
  gap: 12px;
}
@media (min-width: 1300px) {
  [data-nlc-ui="desktop-workspace"] {
    --nlc-media-cell: 20%;
    --nlc-shortcut-basis: calc(25% - 9px);
  }
}
@media (min-width: 1600px) {
  [data-nlc-ui="desktop-workspace"] { --nlc-media-cell: 16.6667%; }
}

.nlc-sidebar,
.nlc-desktop-toolbar,
.nlc-desktop-player {
  box-sizing: border-box;
  font: 14px var(--nlc-font-sans);
  color: var(--nlc-color-ink);
}
.nlc-sidebar {
  width: 224px;
  flex: 0 0 224px;
  min-height: 0;
  overflow: auto;
  padding: 20px 14px;
  border-right: 1px solid var(--nlc-color-rule);
  background: var(--nlc-color-sheet);
}
.nlc-sidebar-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 40px;
  margin: 0 4px 22px;
  color: inherit;
  font-size: 17px;
  font-weight: 700;
  text-decoration: none;
}
.nlc-sidebar-mark {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: var(--nlc-color-accent);
  color: var(--nlc-color-accentText);
}
.nlc-sidebar-nav {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.nlc-sidebar-zones {
  margin-top: 18px;
  padding-top: 16px;
  border-top: 1px solid var(--nlc-color-rule);
}
.nlc-sidebar-label {
  padding: 0 10px 6px;
  color: var(--nlc-color-muted);
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
}
.nlc-sidebar-item,
.nlc-desktop-icon,
.nlc-player-track {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  min-width: 0;
  border: 1px solid transparent;
  border-radius: 7px;
  background: transparent;
  color: var(--nlc-color-inkSoft);
  font: inherit;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
}
.nlc-sidebar-item {
  gap: 10px;
  min-height: 36px;
  padding: 6px 10px;
}
.nlc-sidebar-item > svg { flex: none; }
.nlc-sidebar-item[aria-current],
.nlc-sidebar-item[aria-pressed="true"],
.nlc-sidebar-item[aria-expanded="true"] {
  color: var(--nlc-color-ink);
  border-color: var(--nlc-color-rule);
  background: var(--nlc-color-sheetRaised);
}
.nlc-sidebar-item[aria-current] > svg,
.nlc-sidebar-item[aria-pressed="true"] > svg { color: var(--nlc-color-accent); }
.nlc-sidebar-item:hover,
.nlc-desktop-icon:hover,
.nlc-player-track:hover {
  color: var(--nlc-color-ink);
  background: var(--nlc-color-sheetHover);
}
.nlc-sidebar-badge {
  width: 7px;
  height: 7px;
  margin-left: auto;
  border-radius: 50%;
  background: var(--nlc-color-warn);
}
.nlc-desktop-toolbar {
  display: flex;
  flex: 0 0 52px;
  align-items: center;
  gap: 10px;
  padding: 0 var(--nlc-workspace-gutter);
  border-bottom: 1px solid var(--nlc-color-rule);
  background: var(--nlc-color-void);
  color: var(--nlc-color-muted);
}
.nlc-desktop-toolbar strong { color: var(--nlc-color-ink); font-weight: 600; }
.nlc-desktop-icon {
  width: 34px;
  height: 34px;
  justify-content: center;
  padding: 0;
}
.nlc-desktop-player {
  display: grid;
  grid-template-columns: minmax(135px, 1fr) minmax(235px, 2fr) minmax(190px, 1fr);
  flex: none;
  align-items: center;
  gap: 16px;
  padding: 8px 16px;
  border-top: 1px solid var(--nlc-color-rule);
  background: var(--nlc-color-sheet);
}
.nlc-player-track { gap: 10px; padding: 3px; }
.nlc-player-track > span { min-width: 0; }
.nlc-player-track strong,
.nlc-player-track small {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.nlc-player-track strong { color: var(--nlc-color-ink); font-weight: 600; }
.nlc-player-track small { margin-top: 3px; color: var(--nlc-color-muted); }
.nlc-player-transport { display: grid; gap: 2px; }
.nlc-player-buttons { display: flex; justify-content: center; gap: 6px; }
.nlc-player-buttons .nlc-desktop-icon[aria-pressed="true"] { color: var(--nlc-color-ink); }
.nlc-player-play {
  background: var(--nlc-color-accent);
  color: var(--nlc-color-accentText);
}
.nlc-player-play:hover { background: var(--nlc-color-ink); color: var(--nlc-color-accentText); }
.nlc-player-timeline {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  color: var(--nlc-color-muted);
}
.nlc-desktop-player input[type="range"] {
  min-height: 16px;
  margin: 0;
  accent-color: var(--nlc-color-accent);
}
.nlc-player-timeline input[type="range"] {
  width: 0;
  flex: 1;
}
.nlc-player-actions {
  display: flex;
  align-items: center;
  justify-self: end;
  gap: 10px;
}
.nlc-player-volume {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--nlc-color-inkSoft);
}
.nlc-volume-btn {
  box-sizing: border-box;
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  cursor: pointer;
}
.nlc-volume-btn:hover:not(:disabled) {
  color: var(--nlc-color-ink);
  background: var(--nlc-color-sheetHover);
}
.nlc-volume-btn:disabled {
  cursor: default;
  opacity: .5;
}
.nlc-player-volume input[type="range"] {
  width: 100px;
  cursor: pointer;
}
.nlc-player-volume:has(input:disabled) { opacity: .5; }
.nlc-player-volume input:disabled { cursor: default; }
[data-nlc-ui="desktop-workspace"] [data-nlc-ui="sheet"] {
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.45);
}
.nlc-sidebar :focus-visible,
.nlc-desktop-toolbar :focus-visible,
.nlc-desktop-player :focus-visible {
  outline: 1px solid var(--nlc-color-accent);
  outline-offset: 2px;
}
html[data-nlc-theme="geist-pixel"] :is(.nlc-sidebar-item, .nlc-sidebar-mark, .nlc-sidebar-badge) { border-radius: 0; }
html[data-nlc-theme="geist-pixel"] :is(.nlc-sidebar, .nlc-desktop-toolbar, .nlc-desktop-player) :is(strong, .nlc-sidebar-brand, .nlc-sidebar-label) { font-weight: 400; }
html[data-nlc-theme="geist-pixel"] .nlc-player-timeline input[type="range"] { min-height: 16px; }

@font-face {
  font-family: "Geist";
  src: url("/fonts/geist-latin.woff2") format("woff2");
  font-weight: 100 900;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: "Geist Mono";
  src: url("/fonts/geist-mono-latin.woff2") format("woff2");
  font-weight: 100 900;
  font-style: normal;
  font-display: swap;
}
html:has([data-nlc-ui="desktop-workspace"]) {
  --nlc-font-sans: "Geist", ui-sans-serif, system-ui, sans-serif;
  --nlc-font-sansMedium: "Geist", ui-sans-serif, system-ui, sans-serif;
  --nlc-font-sansSemiBold: "Geist", ui-sans-serif, system-ui, sans-serif;
  --nlc-font-sansBold: "Geist", ui-sans-serif, system-ui, sans-serif;
  --nlc-font-serif: "Geist", ui-sans-serif, system-ui, sans-serif;
  --nlc-color-void: #0a0a0a;
  --nlc-color-sheet: #0a0a0a;
  --nlc-color-sheetRaised: #141414;
  --nlc-color-sheetHover: #1a1a1a;
  --nlc-color-ink: #fafafa;
  --nlc-color-inkSoft: #a1a1a1;
  --nlc-color-muted: #8d8d8d;
  --nlc-color-rule: #2a2a2a;
  --nlc-color-ruleLight: #3a3a3a;
  --nlc-color-accent: #fafafa;
  --nlc-color-accentText: #0a0a0a;
  --nlc-color-warn: #c8c8c8;
  --nlc-color-danger: #e87878;
  --nlc-color-ok: #cfcfcf;
  --nlc-color-glass: rgba(10, 10, 10, 0.94);
  --nlc-color-glassSoft: rgba(10, 10, 10, 0.4);
  --nlc-color-backdrop: rgba(0, 0, 0, 0.72);
  --nlc-color-ripple: rgba(255, 255, 255, 0.12);
  --nlc-color-accentWash: rgba(255, 255, 255, 0.08);
  --nlc-color-accentWashSoft: rgba(255, 255, 255, 0.06);
  --nlc-color-accentWashFaint: rgba(255, 255, 255, 0.04);
  --nlc-cover-rail-cell: 210px;
  --nlc-color-accentRule: rgba(255, 255, 255, 0.28);
  --nlc-color-dangerWash: rgba(232, 120, 120, 0.12);
  --nlc-color-okWash: rgba(255, 255, 255, 0.08);
  background: #0a0a0a;
  color: #fafafa;
  font-family: "Geist", ui-sans-serif, system-ui, sans-serif;
}
html:has([data-nlc-ui="desktop-workspace"]) body,
html:has([data-nlc-ui="desktop-workspace"]) #root {
  background: #0a0a0a;
}
html:has([data-nlc-ui="desktop-workspace"]) :where(div, button, input, textarea, select, label, img, a) {
  border-radius: 0 !important;
  box-shadow: none !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
}
html:has([data-nlc-ui="desktop-workspace"]) :where([style*="uppercase"]) {
  font-family: "Geist Mono", ui-monospace, SFMono-Regular, Menlo, monospace !important;
  font-weight: 400 !important;
  letter-spacing: 0.06em !important;
}
html:has([data-nlc-ui="desktop-workspace"]) :where([style*="--nlc-font-serif"]) {
  font-weight: 500 !important;
  letter-spacing: -0.03em !important;
}
html:has([data-nlc-ui="desktop-workspace"]) :where(input:not([type="radio"]):not([type="checkbox"]):not([type="range"]), textarea) {
  border: 1px solid #3a3a3a !important;
  background-color: #0a0a0a !important;
  color: #fafafa !important;
  min-height: 32px;
}
html:has([data-nlc-ui="desktop-workspace"]) :focus-visible {
  outline: 2px solid #525252 !important;
  outline-offset: 2px;
}
html:has([data-nlc-ui="desktop-workspace"]) :is(.nlc-sidebar, .nlc-desktop-toolbar, .nlc-desktop-player) {
  background: #0a0a0a;
  font-family: "Geist", ui-sans-serif, system-ui, sans-serif;
}
html:has([data-nlc-ui="desktop-workspace"]) .nlc-sidebar-brand {
  font-size: 14px;
  font-weight: 500;
  letter-spacing: 0;
}
html:has([data-nlc-ui="desktop-workspace"]) .nlc-sidebar-mark {
  width: 22px;
  height: 22px;
  background: #fafafa;
  color: #0a0a0a;
}
html:has([data-nlc-ui="desktop-workspace"]) :is(.nlc-sidebar-label, .nlc-player-timeline, .nlc-desktop-toolbar > span) {
  font-family: "Geist Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  font-weight: 400;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
html:has([data-nlc-ui="desktop-workspace"]) .nlc-sidebar-item[aria-current],
html:has([data-nlc-ui="desktop-workspace"]) .nlc-sidebar-item[aria-pressed="true"],
html:has([data-nlc-ui="desktop-workspace"]) .nlc-sidebar-item[aria-expanded="true"] {
  border-color: transparent;
  background: transparent;
  color: #fafafa;
  box-shadow: inset 2px 0 0 #fafafa !important;
}
html:has([data-nlc-ui="desktop-workspace"]) .nlc-sidebar-item:hover,
html:has([data-nlc-ui="desktop-workspace"]) .nlc-desktop-icon:hover {
  background: #141414;
}
html:has([data-nlc-ui="desktop-workspace"]) .nlc-player-buttons .nlc-desktop-icon[aria-pressed="true"] {
  color: #fafafa;
  background: transparent;
}
html:has([data-nlc-ui="desktop-workspace"]) .nlc-desktop-toolbar strong {
  font-weight: 500;
}
html [data-nlc-ui="cover-rail"],
html [data-nlc-ui="cover-rail"] > div,
html [data-nlc-ui="listen-lead"],
html [data-nlc-ui="listen-lead"] > div,
html [data-nlc-ui="home-rail"],
html [data-nlc-ui="home-rail"] > div {
  scrollbar-width: thin;
  scrollbar-color: #3a3a3a transparent;
}
html [data-nlc-ui="cover-rail"]::-webkit-scrollbar,
html [data-nlc-ui="cover-rail"] > div::-webkit-scrollbar,
html [data-nlc-ui="listen-lead"]::-webkit-scrollbar,
html [data-nlc-ui="listen-lead"] > div::-webkit-scrollbar,
html [data-nlc-ui="home-rail"]::-webkit-scrollbar,
html [data-nlc-ui="home-rail"] > div::-webkit-scrollbar {
  height: 8px;
}
html [data-nlc-ui="cover-rail"]::-webkit-scrollbar-thumb,
html [data-nlc-ui="cover-rail"] > div::-webkit-scrollbar-thumb,
html [data-nlc-ui="listen-lead"]::-webkit-scrollbar-thumb,
html [data-nlc-ui="listen-lead"] > div::-webkit-scrollbar-thumb,
html [data-nlc-ui="home-rail"]::-webkit-scrollbar-thumb,
html [data-nlc-ui="home-rail"] > div::-webkit-scrollbar-thumb {
  background: #3a3a3a;
  border-radius: 4px;
}
html,
html * {
  scrollbar-width: thin;
  scrollbar-color: #3a3a3a transparent;
}
html ::-webkit-scrollbar {
  width: 10px;
  height: 8px;
}
html ::-webkit-scrollbar-track {
  background: transparent;
}
html ::-webkit-scrollbar-thumb {
  background: #2e2e2e;
  border-radius: 4px;
  border: 2px solid transparent;
  background-clip: padding-box;
}
html ::-webkit-scrollbar-thumb:hover {
  background: #4a4a4a;
  border-radius: 4px;
  border: 2px solid transparent;
  background-clip: padding-box;
}
html ::-webkit-scrollbar-corner {
  background: transparent;
}
html:has([data-nlc-ui="desktop-workspace"]) .nlc-player-play {
  background: #fafafa;
  color: #0a0a0a;
  border-color: #fafafa;
}
html:has([data-nlc-ui="desktop-workspace"]) .nlc-player-play:hover {
  background: #e6e6e6;
  color: #0a0a0a;
}
html:has([data-nlc-ui="desktop-workspace"]) [data-nlc-ui="sheet"] {
  border: 1px solid #2a2a2a;
  box-shadow: none !important;
}
html:has([data-nlc-ui="desktop-workspace"]) [data-nlc-ui="playlist-wash"] {
  display: none !important;
}
html:has([data-nlc-ui="desktop-workspace"]) [data-nlc-ui="playlist-stage"] {
  padding-top: 8px;
}
html:has([data-nlc-ui="desktop-workspace"]) [data-nlc-ui="playlist-stage"] > * {
  order: 3;
}
html:has([data-nlc-ui="desktop-workspace"]) [data-nlc-ui="playlist-hero"] {
  order: 1;
}
html:has([data-nlc-ui="desktop-workspace"]) [data-nlc-ui="playlist-actions"] {
  order: 2;
}
html:has([data-nlc-ui="desktop-workspace"]) [data-nlc-ui="playlist-search"] {
  order: 3;
  align-self: stretch;
  width: 100%;
  min-height: 0;
  margin-top: 6px;
  padding: 12px 14px !important;
  background-color: transparent !important;
  border-width: 0 !important;
  border-bottom: 1px solid #2a2a2a !important;
  border-radius: 0 !important;
  box-shadow: none !important;
  cursor: text;
}
html:has([data-nlc-ui="desktop-workspace"]) [data-nlc-ui="playlist-search"] input {
  border: 0 !important;
  background-color: transparent !important;
  box-shadow: none !important;
  min-height: 0 !important;
  height: 22px !important;
  padding: 0 !important;
  font-size: 14px !important;
  line-height: 22px !important;
}
html:has([data-nlc-ui="desktop-workspace"]) [data-nlc-ui="playlist-hero"] {
  display: grid !important;
  grid-template-columns: 200px minmax(0, 1fr);
  column-gap: 28px;
  align-items: center;
  padding: 4px 0 16px;
}
html:has([data-nlc-ui="desktop-workspace"]) [data-nlc-ui="playlist-cover"] {
  align-items: flex-start !important;
  padding-top: 0 !important;
  padding-bottom: 0 !important;
}
[data-nlc-ui="playlist-kicker"] { display: none; }
html:has([data-nlc-ui="desktop-workspace"]) [data-nlc-ui="playlist-copy"] {
  align-items: flex-start;
  justify-content: center;
  gap: 6px;
  min-width: 0;
}
html:has([data-nlc-ui="desktop-workspace"]) [data-nlc-ui="playlist-kicker"] {
  display: flex;
  margin: 0 0 2px;
  color: #a3a3a3;
  font-family: "Geist Mono", ui-monospace, SFMono-Regular, Menlo, monospace !important;
  font-size: 11px !important;
  font-weight: 400 !important;
  line-height: 14px !important;
  letter-spacing: 0.04em !important;
}
html:has([data-nlc-ui="desktop-workspace"]) [data-nlc-ui="playlist-title"] {
  font-family: "Geist", ui-sans-serif, system-ui, sans-serif !important;
  font-size: 32px !important;
  line-height: 38px !important;
  font-weight: 500 !important;
  letter-spacing: -0.03em !important;
}
html:has([data-nlc-ui="desktop-workspace"]) [data-nlc-ui="playlist-meta"] {
  gap: 0 !important;
}
html:has([data-nlc-ui="desktop-workspace"]) [data-nlc-ui="playlist-meta"] svg {
  display: none !important;
}
html:has([data-nlc-ui="desktop-workspace"]) [data-nlc-ui="playlist-meta"],
html:has([data-nlc-ui="desktop-workspace"]) [data-nlc-ui="playlist-meta"] * {
  font-family: "Geist", ui-sans-serif, system-ui, sans-serif !important;
  font-size: 13px !important;
  font-weight: 400 !important;
  line-height: 18px !important;
  letter-spacing: 0 !important;
  text-transform: none !important;
}
html:has([data-nlc-ui="desktop-workspace"]) [data-nlc-ui="playlist-actions"] {
  width: 100%;
  align-self: stretch;
  align-items: center;
  justify-content: flex-start !important;
  gap: 20px !important;
  padding: 18px 0 6px !important;
}
html:has([data-nlc-ui="desktop-workspace"]) [data-nlc-ui="playlist-actions"] > div:last-child {
  order: -1;
  gap: 20px !important;
}
html:has([data-nlc-ui="desktop-workspace"]) [data-nlc-ui="playlist-actions"] [role="button"] {
  width: 40px !important;
  height: 40px !important;
  background-color: transparent;
}
html:has([data-nlc-ui="desktop-workspace"]) [data-nlc-ui="playlist-actions"] svg {
  width: 22px !important;
  height: 22px !important;
}
html:has([data-nlc-ui="desktop-workspace"]) [data-nlc-ui="playlist-actions"] [role="button"]:hover {
  background: #141414;
}
html:has([data-nlc-ui="desktop-workspace"]) [data-nlc-ui="playlist-actions"] [data-nlc-ui="playlist-play"] {
  order: -1;
  width: 56px !important;
  height: 56px !important;
  border-radius: 0 !important;
  background-color: #fafafa !important;
}
html:has([data-nlc-ui="desktop-workspace"]) [data-nlc-ui="playlist-play"] svg {
  width: 26px !important;
  height: 26px !important;
}
html:has([data-nlc-ui="desktop-workspace"]) [data-nlc-ui="playlist-play"] > div {
  margin: 0 !important;
}
html:has([data-nlc-ui="desktop-workspace"]) [data-nlc-ui="playlist-play"]:hover {
  background-color: #e6e6e6 !important;
}
html:has([data-nlc-ui="desktop-workspace"]) [data-nlc-ui="playlist-row"] {
  margin-left: -8px;
  margin-right: -8px;
  padding-left: 8px;
  padding-right: 8px;
  border-bottom: 1px solid #1c1c1c;
}
html:has([data-nlc-ui="desktop-workspace"]) [data-nlc-ui="playlist-row"]:hover {
  background: #141414;
}
html:has([data-nlc-ui="desktop-workspace"]) [data-nlc-ui="listen-lead-title"] {
  font-family: "Geist", ui-sans-serif, system-ui, sans-serif !important;
  font-size: 16px !important;
  font-weight: 500 !important;
  letter-spacing: -0.02em !important;
  text-transform: none !important;
}
html:has([data-nlc-ui="desktop-workspace"]) [data-nlc-ui="listen-lead"] > div > div:first-child {
  width: 280px !important;
}
html:has([data-nlc-ui="desktop-workspace"]) [data-nlc-ui="listen-strip-section"] {
  margin-top: 8px;
}
html:has([data-nlc-ui="desktop-workspace"]) [data-nlc-ui="listen-strip-title"],
html:has([data-nlc-ui="desktop-workspace"]) [data-nlc-ui="home-sort-label"] {
  font-family: "Geist Mono", ui-monospace, SFMono-Regular, Menlo, monospace !important;
  font-size: 11px !important;
  font-weight: 400 !important;
  letter-spacing: 0.06em !important;
  text-transform: uppercase !important;
}
html:has([data-nlc-ui="desktop-workspace"]) [data-nlc-ui="listen-strip"] > div > div {
  width: 148px !important;
}
html:has([data-nlc-ui="desktop-workspace"]) [data-nlc-ui="home-sort"] {
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid #1c1c1c;
}
html:has([data-nlc-ui="desktop-workspace"]) :is([data-nlc-ui="listen-lead"], [data-nlc-ui="listen-strip"], [data-nlc-ui="home-rail"]) > div > div:hover {
  background: #141414;
}
`;
