// Layout the browser preview shell adds to the shared preview chrome
// (chromeCss.ts): the full-window frame, the grouped index, the viewer's
// toolbar additions (switcher, platform and layout toggles, stage controls),
// the flow overview, the comments list, the Checks panel, the shortcut sheet,
// the auto-update status and the toast (openspec improve-preview-navigation,
// improve-preview-stage).
export const SHELL_CSS = `
  html, body { height: 100%; }
  body { overflow: hidden; }
  #root { height: 100%; }
  .od-shell { display: flex; flex-direction: column; height: 100%; }
  /* Panels open below the toolbar, over the stage. */
  .od-body { position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column; }
  a.od-btn, a.od-icon-btn { text-decoration: none; }
  .od-sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  kbd { display: inline-block; min-width: 18px; padding: 1px 5px; border: 1px solid var(--od-border); border-bottom-width: 2px; border-radius: var(--od-radius-sm); font: 600 11px/1.4 var(--od-font); color: var(--od-text-muted); text-align: center; background: var(--od-bg); }

  /* ── Viewer toolbar ── */
  .od-toolbar .od-back { padding: 0 10px 0 6px; }
  .od-toolbar .od-title { flex: 0 1 auto; min-width: 0; margin: 0; display: flex; align-items: baseline; gap: 6px; overflow: hidden; font-size: 13px; font-weight: 600; color: var(--od-text-strong); }
  .od-title > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .od-title-group { flex: 0 2 auto; min-width: 0; font-weight: 500; color: var(--od-text-muted); }
  .od-title-sep { flex: none; color: var(--od-text-faint); }
  .od-title-screen { flex: 0 1 auto; min-width: 0; }
  .od-switcher { display: flex; align-items: center; gap: 2px; }
  .od-switcher .od-icon-btn:disabled { opacity: .35; cursor: default; }
  .od-switcher-pos { font-variant-numeric: tabular-nums; gap: 4px; }
  .od-live { display: inline-flex; align-items: center; gap: 6px; font-size: 11px; font-weight: 500; color: var(--od-text-soft); }
  .od-live::before { content: ''; width: 7px; height: 7px; border-radius: 50%; background: var(--od-green); }
  .od-live.off::before { background: var(--od-text-faint); }
  .od-stage-controls { display: flex; align-items: center; gap: 4px; }
  .od-stage-controls [hidden] { display: none !important; }
  .od-select { height: 28px; padding: 0 6px; font: 500 12px var(--od-font); color: var(--od-text-strong); background: var(--od-bg); border: 1px solid var(--od-border); border-radius: var(--od-radius-sm); }
  .od-device-name { font-size: 12px; font-weight: 500; color: var(--od-text-muted); padding: 0 4px; }
  .od-seg-btn .od-count { margin-left: 4px; min-width: 16px; height: 16px; padding: 0 4px; border-radius: var(--od-radius-pill); background: var(--od-pin); color: #fff; font-size: 10px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center; }
  .od-seg-btn .od-count[hidden] { display: none; }
  #od-checks-toggle.active, #od-comments-toggle.active { background: var(--od-bg-subtle); border-color: var(--od-border-strong); }
  #od-checks-toggle[data-tone="bad"] .od-label { color: var(--od-red); }
  #od-checks-toggle[data-tone="good"] .od-label { color: var(--od-brand-ink); }
  #od-help { font-weight: 700; font-size: 13px; }
  .od-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--od-pin); }
  .od-dot[hidden] { display: none; }
  @container (max-width: 1100px) { .od-title-group, .od-title-sep, .od-live span { display: none; } }
  @container (max-width: 900px) { .od-back .od-label, .od-platforms .od-label, [data-layout] .od-label, .od-device-name { display: none; } }
  @container (max-width: 640px) { .od-stage-controls, #od-help { display: none; } }

  /* ── Stage: framed sizes, fit and zoom ── */
  .od-stage.od-device-stage { overflow: auto; display: flex; align-items: flex-start; justify-content: center; padding: 24px; background: var(--od-bg-panel); }
  body.od-dark .od-stage.od-device-stage { background: #161616; }
  .od-sized { flex: none; border: 1px solid var(--od-border); border-radius: var(--od-radius-md); overflow: hidden; box-shadow: var(--od-shadow-md); background: #fff; }
  .od-sized > iframe { display: block; border: 0; }
  .od-hint { position: absolute; left: 50%; bottom: 20px; transform: translateX(-50%); z-index: 6; width: min(460px, calc(100% - 32px)); display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: var(--od-radius-lg); background: var(--od-bg); border: 1px solid var(--od-border); box-shadow: var(--od-shadow-lg); font-size: 12px; color: var(--od-text); }
  .od-hint p { margin: 0; line-height: 1.45; }
  .od-hint strong { color: var(--od-text-strong); }

  .od-toast {
    position: fixed; left: 50%; bottom: 20px; transform: translateX(-50%); z-index: 20; max-width: calc(100% - 32px);
    padding: 10px 14px; border-radius: var(--od-radius-md); background: var(--od-accent-fill); color: var(--od-accent-contrast);
    font-size: 13px; box-shadow: var(--od-shadow-md);
  }
  .od-toast[hidden] { display: none; }

  /* ── Popover, comments list, shortcuts ── */
  .od-popover { position: fixed; z-index: 15; width: 290px; max-height: min(420px, calc(100% - 80px)); overflow: auto; padding: 6px; background: var(--od-bg); border: 1px solid var(--od-border); border-radius: var(--od-radius-md); box-shadow: var(--od-shadow-lg); }
  .od-popover[hidden] { display: none; }
  .od-screens-list { list-style: none; margin: 0; padding: 0; }
  .od-screens-list a { display: flex; align-items: center; gap: 8px; padding: 7px 8px; border-radius: var(--od-radius-sm); font-size: 12px; font-weight: 500; color: var(--od-text-strong); text-decoration: none; }
  .od-screens-list a > span:nth-child(2) { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .od-screens-list a:hover, .od-screens-list a:focus-visible { background: var(--od-bg-subtle); outline: none; }
  .od-screens-list a[aria-current] { background: var(--od-bg-subtle); font-weight: 700; }
  .od-comments { top: 12px; bottom: 12px; right: 12px; width: min(360px, calc(100% - 24px)); max-height: none; }
  .od-comment-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
  .od-comment-list > li { display: flex; gap: 10px; padding-bottom: 10px; border-bottom: 1px solid var(--od-border-soft); }
  .od-comment-list > li:last-child { border-bottom: 0; }
  .od-pin-mini { flex: none; width: 22px; height: 22px; border-radius: 50% 50% 50% 4px; background: var(--od-pin); color: #fff; font-size: 11px; font-weight: 700; display: flex; align-items: center; justify-content: center; }
  .od-comment-item { min-width: 0; flex: 1; }
  .od-comment-item p { margin: 0 0 4px; }
  .od-comment-meta { font-size: 11px; color: var(--od-text-soft); }
  .od-comment-actions { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 6px; }
  .od-comment-actions .od-btn { height: 26px; padding: 0 8px; font-size: 11px; gap: 4px; }
  .od-shortcuts { top: 12px; right: 12px; bottom: auto; width: 280px; }
  .od-keys { display: grid; grid-template-columns: auto 1fr; gap: 8px 14px; margin: 0; align-items: center; font-size: 12px; }
  .od-keys dt { white-space: nowrap; }
  .od-keys dd { margin: 0; color: var(--od-text-muted); }

  /* ── Checks ── */
  .od-checks { top: 12px; bottom: 12px; right: 12px; width: min(760px, calc(100% - 24px)); max-height: none; }
  .od-checks .od-panel-body { gap: 12px; }
  .od-check-verdict { display: flex; flex-direction: column; gap: 2px; padding: 10px 12px; border-radius: var(--od-radius-md); border: 1px solid var(--od-border-soft); font-size: 12px; color: var(--od-text-muted); }
  .od-check-verdict strong { font-size: 15px; color: var(--od-text-strong); }
  .od-check-verdict.od-tone-bad { border-color: color-mix(in srgb, var(--od-red) 45%, transparent); }
  .od-check-verdict.od-tone-bad strong { color: var(--od-red); }
  .od-check-verdict.od-tone-good strong { color: var(--od-brand-ink); }
  #od-fix-request { align-self: flex-start; }
  .od-check-runs { display: flex; flex-wrap: wrap; gap: 6px; }
  .od-check-run { height: 28px; padding: 0 10px; font-size: 12px; }
  .od-check-run.active { background: var(--od-bg-subtle); border-color: var(--od-border-strong); }
  .od-check-pair { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  @media (max-width: 560px) { .od-check-pair { grid-template-columns: 1fr; } }
  .od-check-pair figure { margin: 0; display: flex; flex-direction: column; gap: 4px; min-width: 0; }
  .od-check-pair figcaption { font-size: 11px; color: var(--od-text-muted); }
  .od-check-pair img { width: 100%; height: auto; border: 1px solid var(--od-border-soft); border-radius: var(--od-radius-sm); background: #fff; }
  .od-check-empty { font-size: 12px; font-weight: 500; color: var(--od-text-soft); border: 1px dashed var(--od-border); border-radius: var(--od-radius-sm); padding: 16px; text-align: center; }
  .od-check-label { font-size: 12px; color: var(--od-text-strong); margin-top: 6px; }
  .od-check-summary { font-size: 12px; font-weight: 500; color: var(--od-text-muted); margin: 0; }
  .od-comment-crop { max-width: 100%; border: 1px solid var(--od-border-soft); border-radius: var(--od-radius-sm); margin-top: 8px; }
  .od-copy-text { width: 100%; min-height: 84px; }
  .od-copy-hint { margin: 8px 0 0; font-size: 12px; color: var(--od-text-muted); }

  /* ── Status words shared by the index and the overview ── */
  .od-status { display: inline-flex; align-items: center; gap: 5px; font-size: 11px; font-weight: 600; color: var(--od-text-soft); }
  .od-status::before, .od-dot-status { content: ''; flex: none; width: 7px; height: 7px; border-radius: 50%; background: var(--od-text-faint); display: inline-block; }
  .od-status.od-tone-good { color: var(--od-brand-ink); }
  .od-status.od-tone-good::before, .od-dot-status.od-tone-good { background: var(--od-green); }
  .od-status.od-tone-bad { color: var(--od-red); }
  .od-status.od-tone-bad::before, .od-dot-status.od-tone-bad { background: var(--od-red); }
  .od-chip-count { display: inline-flex; align-items: center; gap: 3px; font-size: 11px; font-weight: 600; color: var(--od-pin); }
  .od-eyebrow { font-size: 10px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--od-text-soft); }
  .od-card-pos { flex: none; display: inline-flex; align-items: center; justify-content: center; min-width: 18px; height: 18px; padding: 0 4px; margin-right: 6px; border-radius: var(--od-radius-pill); background: var(--od-bg-subtle); color: var(--od-text-muted); font-size: 10px; font-weight: 700; font-variant-numeric: tabular-nums; }

  /* ── Index ── */
  .od-index { height: 100%; display: flex; flex-direction: column; }
  .od-index-bar { display: flex; align-items: center; gap: 12px; padding: 10px 20px; min-height: 52px; border-bottom: 1px solid var(--od-border-soft); background: var(--od-bg); }
  .od-brand { display: inline-flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 700; color: var(--od-text-strong); }
  .od-brand-mark { display: inline-flex; align-items: center; justify-content: center; width: 26px; height: 26px; border-radius: var(--od-radius-md); background: var(--od-brand); color: #0b3b00; font: 700 12px/1 ui-monospace, monospace; }
  .od-brand-sub { font-weight: 500; color: var(--od-text-soft); }
  .od-search { display: flex; align-items: center; gap: 6px; width: min(320px, 50vw); height: 32px; padding: 0 8px; border: 1px solid var(--od-border); border-radius: var(--od-radius-md); background: var(--od-bg); color: var(--od-text-soft); }
  .od-search[hidden] { display: none; }
  .od-search input { flex: 1; min-width: 0; border: 0; outline: none; background: none; font: 500 13px var(--od-font); color: var(--od-text-strong); }
  .od-search:focus-within { border-color: var(--od-blue); box-shadow: 0 0 0 3px color-mix(in srgb, var(--od-blue) 18%, transparent); }
  .od-index-main { flex: 1; overflow: auto; padding: 28px 20px 48px; }
  .od-index-main > * { max-width: 1180px; margin-left: auto; margin-right: auto; }
  .od-index-intro h1 { margin: 0 0 4px; font-size: 22px; color: var(--od-text-strong); }
  .od-index-intro p { margin: 0; font-size: 13px; font-weight: 500; color: var(--od-text-muted); }
  .od-index-stopped { color: var(--od-red) !important; }
  .od-filters { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 16px; }
  .od-chip { height: 28px; padding: 0 10px; border: 1px solid var(--od-border); border-radius: var(--od-radius-pill); background: var(--od-bg); font: 600 12px var(--od-font); color: var(--od-text-muted); cursor: pointer; }
  .od-chip span { color: var(--od-text-soft); font-weight: 500; margin-left: 2px; }
  .od-chip.active { background: var(--od-accent-fill); border-color: var(--od-accent-fill); color: var(--od-accent-contrast); }
  .od-chip.active span { color: inherit; opacity: .7; }
  .od-groups { display: flex; flex-direction: column; gap: 32px; margin-top: 24px; }
  .od-group-head { display: flex; align-items: flex-end; flex-wrap: wrap; gap: 8px 12px; margin-bottom: 12px; }
  .od-group-title { display: flex; flex-direction: column; gap: 2px; flex: 1; min-width: 200px; }
  .od-group-title h2 { margin: 0; font-size: 16px; color: var(--od-text-strong); }
  .od-group-time { font-size: 12px; color: var(--od-text-soft); }
  .od-group-head .od-btn { height: 30px; padding: 0 12px; font-size: 12px; gap: 6px; }
  .od-cards { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 14px; }
  .od-card { position: relative; display: flex; flex-direction: column; border: 1px solid var(--od-border-soft); border-radius: var(--od-radius-lg); background: var(--od-bg); overflow: hidden; transition: border-color 100ms, box-shadow 100ms; }
  .od-card:hover { border-color: var(--od-border-strong); box-shadow: var(--od-shadow-md); }
  .od-card:focus-within { border-color: var(--od-blue); }
  .od-card-thumb { aspect-ratio: 4 / 3; background: var(--od-bg-panel); border-bottom: 1px solid var(--od-border-soft); overflow: hidden; display: flex; align-items: flex-start; justify-content: center; }
  .od-card-thumb img { width: 100%; height: 100%; object-fit: cover; object-position: top center; }
  .od-card-thumb-empty { align-items: center; color: var(--od-text-faint); }
  .od-card-thumb-live { position: relative; display: block; background: #fff; }
  .od-card-thumb-live iframe { position: absolute; left: 0; top: 0; border: 0; transform-origin: 0 0; pointer-events: none; }
  .od-card-body { display: flex; flex-direction: column; gap: 4px; padding: 10px 12px 10px; }
  .od-card-link { display: flex; align-items: center; min-width: 0; font-size: 13px; font-weight: 600; color: var(--od-text-strong); text-decoration: none; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  /* The whole card is the link's target. */
  .od-card-link::after { content: ''; position: absolute; inset: 0; z-index: 1; }
  .od-card-link:focus-visible { outline: none; }
  .od-card-meta { font-size: 11px; font-weight: 500; color: var(--od-text-soft); }
  .od-card-status { display: flex; align-items: center; gap: 8px; min-height: 24px; }
  .od-card-copy { position: relative; z-index: 2; margin-left: auto; width: 24px; height: 24px; opacity: 0; }
  .od-card:hover .od-card-copy, .od-card-copy:focus-visible { opacity: 1; }
  .od-index-none { color: var(--od-text-muted); font-size: 13px; }
  .od-empty { margin-top: 24px; padding: 20px; border: 1px dashed var(--od-border); border-radius: var(--od-radius-lg); }
  .od-empty h2 { margin: 0 0 12px; font-size: 14px; color: var(--od-text-strong); }
  .od-empty ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
  .od-empty li { display: flex; align-items: center; gap: 12px; font-size: 13px; color: var(--od-text); }
  .od-empty li span { flex: 1; }
  .od-empty .od-btn { height: 28px; gap: 4px; font-size: 12px; }
  @media (max-width: 560px) { .od-brand-sub { display: none; } .od-cards { grid-template-columns: 1fr 1fr; gap: 10px; } }

  /* ── Flow overview ── */
  .od-stage-overview { overflow: auto; background: var(--od-bg-panel); }
  .od-overview { position: relative; min-width: 100%; width: max-content; padding: 24px 28px 48px; display: flex; flex-direction: column; gap: 28px; }
  .od-ov-links { position: absolute; left: 0; top: 0; pointer-events: none; color: var(--od-text-soft); overflow: visible; z-index: 2; }
  .od-ov-link { fill: none; stroke: currentColor; stroke-width: 1.5; stroke-dasharray: 4 3; }
  .od-ov-row { display: flex; flex-direction: column; gap: 10px; }
  .od-ov-cards { list-style: none; margin: 0; padding: 0; display: flex; align-items: flex-start; gap: 56px; }
  .od-shot { position: relative; display: flex; flex-direction: column; gap: 8px; color: inherit; text-decoration: none; }
  .od-shot-frame { position: relative; display: block; overflow: hidden; border-radius: var(--od-radius-md); border: 1px solid var(--od-border); background: #fff; box-shadow: var(--od-shadow-sm); transition: box-shadow 100ms, border-color 100ms; }
  .od-shot-frame iframe { position: absolute; left: 0; top: 0; border: 0; transform-origin: 0 0; pointer-events: none; }
  .od-shot:hover .od-shot-frame, .od-shot:focus-visible .od-shot-frame { border-color: var(--od-border-strong); box-shadow: var(--od-shadow-md); }
  .od-shot:focus-visible { outline: none; }
  .od-shot:focus-visible .od-shot-frame { outline: 2px solid var(--od-blue); outline-offset: 2px; }
  .od-shot-current .od-shot-frame { border-color: var(--od-blue); box-shadow: 0 0 0 2px color-mix(in srgb, var(--od-blue) 35%, transparent); }
  .od-shot-label { display: flex; align-items: center; gap: 6px; max-width: 100%; font-size: 12px; font-weight: 600; color: var(--od-text-strong); }
  .od-shot-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .od-shot-comments { flex: none; font-size: 11px; font-weight: 600; color: var(--od-pin); }
  .od-shot-badge { position: absolute; top: -9px; right: 8px; padding: 2px 8px; border-radius: var(--od-radius-pill); background: var(--od-blue); color: #fff; font-size: 10px; font-weight: 700; }

  /* ── Libraries (openspec add-library-preview-views) ── */
  .od-library-head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; margin-top: 14px; padding: 10px 12px; border: 1px solid var(--od-border-soft); border-radius: var(--od-radius-md); background: var(--od-bg-subtle); font-size: 12px; font-weight: 500; color: var(--od-text-muted); }
  .od-library-head strong { font-size: 13px; color: var(--od-text-strong); }
  .od-library-head .od-btn { margin-left: auto; }
  .od-tag { display: inline-flex; align-items: center; gap: 4px; max-width: 100%; height: 20px; padding: 0 7px; border-radius: var(--od-radius-pill); background: var(--od-bg-subtle); border: 1px solid var(--od-border-soft); font-size: 11px; font-weight: 600; color: var(--od-text-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .od-tag.od-tone-bad { color: var(--od-red); }
  .od-subhead { margin: 28px 0 4px; font-size: 13px; font-weight: 700; color: var(--od-text-strong); }
  .od-side-list { list-style: none; margin: 8px 0 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 6px 16px; }
  .od-side-list li { display: flex; flex-direction: column; gap: 1px; padding: 8px 10px; border: 1px solid var(--od-border-soft); border-radius: var(--od-radius-sm); font-size: 12px; color: var(--od-text-muted); min-width: 0; }
  .od-side-list li > :first-child { font-weight: 600; color: var(--od-text-strong); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .od-side-list .od-side-note { font-size: 11px; color: var(--od-text-soft); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .od-history { z-index: 6; top: 12px; bottom: 12px; right: 12px; width: min(380px, calc(100% - 24px)); max-height: none; }
  .od-history-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
  .od-history-item { padding: 10px; border: 1px solid var(--od-border-soft); border-radius: var(--od-radius-sm); }
  .od-history-item.active { border-color: var(--od-blue); }
  .od-history-head { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; font-size: 13px; color: var(--od-text-strong); }
  .od-history-note { font-size: 12px; font-weight: 600; color: var(--od-brand-ink); }
  .od-history-meta { margin-top: 2px; font-size: 12px; color: var(--od-text-muted); }
  .od-history-actions { display: flex; gap: 6px; margin-top: 8px; }
  .od-compare { position: absolute; inset: 0; z-index: 5; display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: 1fr auto; gap: 12px; padding: 12px; padding-right: min(404px, 40%); background: var(--od-bg-subtle); }
  .od-compare figure { margin: 0; display: flex; flex-direction: column; gap: 4px; min-width: 0; }
  .od-compare figcaption { font-size: 12px; font-weight: 600; color: var(--od-text-muted); }
  .od-compare iframe { flex: 1; width: 100%; border: 1px solid var(--od-border-soft); border-radius: var(--od-radius-sm); background: #fff; }
  .od-compare-close { justify-self: start; }
  .od-card-tags { display: flex; flex-wrap: wrap; gap: 4px; }
`;
