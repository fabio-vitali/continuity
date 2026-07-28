/**
 * The whole stylesheet, as one string, because the page the product writes is
 * **self-contained**: every byte of style is inlined into the artifact, and a
 * separate `.css` file would need a second pipeline to get there.
 *
 * The visual vocabulary is carried over from the Stage-0 prototype that was
 * retired with it (ADR-0031 D-I) — the palette, the radii, the panel and the
 * key/value list. What is not carried over is everything the prototype had that
 * a page rendering real records has no use for: a sidebar, a command palette, a
 * project switcher, a verbosity selector, and a toast.
 *
 * Two rules from D-G are enforced here rather than described:
 *
 * - **status never depends on colour alone.** Every state chip renders a word;
 *   the colour is a second channel over the top of it, never the only one;
 * - **the focus indicator is visible**, on everything focusable, in both the
 *   light and the dark scheme.
 */
export const STUDIO_CSS = `
:root {
  color-scheme: dark;
  --bg: #070a11;
  --surface: #101621;
  --surface-2: #141c29;
  --surface-3: #192333;
  --line: #263144;
  --line-soft: #1c2534;
  --text: #f1f5fb;
  --text-soft: #c3cbd7;
  --muted: #8490a3;
  --dim: #606c7f;
  --accent: #61d4f4;
  --accent-soft: rgb(97 212 244 / 11%);
  --violet: #a698ff;
  --violet-soft: rgb(166 152 255 / 11%);
  --positive: #55d6a0;
  --positive-soft: rgb(85 214 160 / 10%);
  --warning: #f2bb62;
  --warning-soft: rgb(242 187 98 / 11%);
  --critical: #ff7182;
  --critical-soft: rgb(255 113 130 / 10%);
  --radius: 10px;
  font-family: Inter, ui-sans-serif, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  font-synthesis: none;
}

* { box-sizing: border-box; }

html { min-width: 320px; background: var(--bg); }

body {
  margin: 0;
  min-height: 100vh;
  background: var(--bg);
  color: var(--text);
  font-size: 13.5px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
}

h1, h2, h3, h4, p, dl, dd, ul, ol, figure { margin: 0; }
ul, ol { padding: 0; list-style: none; }

h1 { font-size: 21px; font-weight: 680; letter-spacing: -0.02em; }
h2 { font-size: 17px; font-weight: 660; letter-spacing: -0.018em; }
h3 { font-size: 14px; font-weight: 640; }
h4 { font-size: 13px; font-weight: 620; }

a { color: var(--accent); }

code, .mono, pre {
  font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', monospace;
  font-size: 11.5px;
  font-variant-ligatures: none;
}

:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
  border-radius: 4px;
}

.skip-link {
  position: absolute;
  left: -9999px;
  top: 0;
  padding: 10px 14px;
  background: var(--surface-3);
  color: var(--text);
  z-index: 5;
}
.skip-link:focus { left: 8px; top: 8px; }

.page { max-width: 1120px; margin: 0 auto; padding: 28px 22px 72px; }

.masthead {
  display: flex;
  flex-wrap: wrap;
  gap: 14px 26px;
  align-items: baseline;
  border-bottom: 1px solid var(--line);
  padding-bottom: 16px;
}
.masthead h1 span { color: var(--muted); font-weight: 520; }
.masthead__meta { color: var(--muted); font-size: 12px; }

.snapshot-note {
  margin-top: 14px;
  padding: 12px 14px;
  border: 1px solid var(--line);
  border-left: 3px solid var(--warning);
  border-radius: var(--radius);
  background: var(--warning-soft);
  color: var(--text-soft);
  font-size: 12.5px;
}
.snapshot-note strong { color: var(--text); }

.viewnav {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 18px 0 6px;
}
.viewnav a {
  display: inline-flex;
  gap: 8px;
  align-items: baseline;
  padding: 7px 12px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--surface);
  color: var(--text);
  font-size: 12.5px;
  text-decoration: none;
}
.viewnav a em { color: var(--muted); font-style: normal; font-size: 11.5px; }

.view { margin-top: 34px; scroll-margin-top: 12px; }
.view__head { border-bottom: 1px solid var(--line-soft); padding-bottom: 10px; }
.view__question { color: var(--muted); font-size: 12.5px; margin-top: 3px; }

.panel {
  margin-top: 12px;
  padding: 14px 16px;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: var(--surface);
}
.panel--nested { background: var(--surface-2); }

.panel__head {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
  align-items: baseline;
  justify-content: space-between;
}

.chips { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }

.chip {
  display: inline-flex;
  gap: 6px;
  align-items: baseline;
  padding: 2px 9px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--surface-3);
  color: var(--text-soft);
  font-size: 11.5px;
  white-space: nowrap;
}
.chip b { color: var(--text); font-weight: 620; }
.chip--positive { border-color: rgb(85 214 160 / 45%); background: var(--positive-soft); }
.chip--warning { border-color: rgb(242 187 98 / 45%); background: var(--warning-soft); }
.chip--critical { border-color: rgb(255 113 130 / 45%); background: var(--critical-soft); }
.chip--accent { border-color: rgb(97 212 244 / 45%); background: var(--accent-soft); }
.chip--violet { border-color: rgb(166 152 255 / 45%); background: var(--violet-soft); }

.register {
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--surface-3);
  color: var(--dim);
  font-size: 10px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.register--observed { color: var(--warning); }
.register--derived { color: var(--violet); }
.register--recorded { color: var(--accent); }

dl.kv { display: grid; grid-template-columns: minmax(140px, max-content) 1fr; gap: 5px 16px; margin-top: 10px; }
dl.kv dt { color: var(--muted); font-size: 12px; }
dl.kv dd { color: var(--text-soft); font-size: 12.5px; overflow-wrap: anywhere; }

.note { color: var(--muted); font-size: 12px; margin-top: 8px; }
.note--tight { margin-top: 4px; }

table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 12.5px; }
caption { text-align: left; color: var(--muted); font-size: 12px; padding-bottom: 6px; }
th, td { text-align: left; padding: 7px 10px; border-bottom: 1px solid var(--line-soft); vertical-align: top; }
th { color: var(--muted); font-weight: 600; font-size: 11.5px; letter-spacing: 0.02em; }
tbody tr:last-child td { border-bottom: 0; }

details { margin-top: 10px; border: 1px solid var(--line); border-radius: var(--radius); background: var(--surface-2); }
details > summary {
  padding: 10px 14px;
  cursor: pointer;
  color: var(--text);
  font-size: 13px;
  font-weight: 600;
}
details > summary:focus-visible { outline-offset: -2px; }
details[open] > summary { border-bottom: 1px solid var(--line-soft); }
details .details__body { padding: 12px 14px 14px; }

pre.output {
  margin-top: 10px;
  padding: 10px 12px;
  border: 1px solid var(--line-soft);
  border-radius: 8px;
  background: var(--bg);
  color: var(--text-soft);
  overflow-x: auto;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.command {
  margin-top: 10px;
  border: 1px solid var(--line);
  border-left: 3px solid var(--accent);
  border-radius: 8px;
  background: var(--surface-3);
  padding: 11px 13px;
}
.command--incomplete { border-left-color: var(--warning); }
.command__what { color: var(--text); font-size: 12.5px; }
.command code {
  display: block;
  margin-top: 8px;
  padding: 8px 10px;
  border-radius: 6px;
  background: var(--bg);
  color: var(--text);
  user-select: all;
  overflow-x: auto;
}
.command__note { color: var(--muted); font-size: 11.5px; margin-top: 7px; }

.three-rows { margin-top: 10px; }
.three-rows > div {
  display: grid;
  grid-template-columns: minmax(96px, max-content) 1fr;
  gap: 4px 14px;
  padding: 7px 0;
  border-bottom: 1px solid var(--line-soft);
}
.three-rows > div:last-child { border-bottom: 0; }
.three-rows span:first-child { color: var(--muted); font-size: 11.5px; }
.three-rows span:last-child { color: var(--text-soft); font-size: 12.5px; overflow-wrap: anywhere; }

.empty { color: var(--muted); font-size: 12.5px; margin-top: 10px; }

.page-foot {
  margin-top: 46px;
  padding-top: 16px;
  border-top: 1px solid var(--line);
  color: var(--muted);
  font-size: 12px;
}
.page-foot p + p { margin-top: 8px; }

@media (max-width: 720px) {
  dl.kv { grid-template-columns: 1fr; }
  .three-rows > div { grid-template-columns: 1fr; }
}
`;
