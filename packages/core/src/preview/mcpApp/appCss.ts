// Layout the preview MCP App adds to the shared preview chrome (chromeCss.ts):
// a fixed-height stage inline, the full window in fullscreen, the export
// buttons, the fallback screenshot, the exploration grid, and the pickers
// (openspec add-mcp-app-pickers): example cards, design-system tiles and the
// campaign sheet, and the ask view and feedback chips (add-mcp-app-ask-view).
// Colors come from the --od-* tokens, so the host's light or
// dark theme carries through; only design previews keep a white ground.
export const MCP_APP_CSS = `
  html, body { margin: 0; background: var(--od-bg); }
  body { overflow: hidden; }
  #root { height: 600px; }
  body.od-fullscreen #root { height: 100vh; }
  .od-stage { position: relative; flex: 1; min-height: 0; }
  .od-preview { width: 100%; height: 100%; border: 0; display: block; background: #fff; }
  .od-toolbar .od-title { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; font-size: 13px; color: var(--od-text-strong); }
  .od-export-group { display: flex; align-items: center; gap: 4px; padding-left: 8px; border-left: 1px solid var(--od-border-soft); }
  @container (max-width: 640px) { .od-export-group .od-label, #od-apply .od-label { display: none; } }

  .od-toast {
    position: fixed; left: 50%; bottom: 20px; transform: translateX(-50%); z-index: 20; max-width: calc(100% - 32px);
    padding: 10px 14px; border-radius: var(--od-radius-md); background: var(--od-accent-fill); color: var(--od-accent-contrast);
    font-size: 13px; box-shadow: var(--od-shadow-md);
  }
  .od-toast[hidden] { display: none; }

  .od-message { padding: 24px 16px; font-size: 13px; color: var(--od-text-muted); }
  .od-fallback { height: 100%; overflow: auto; padding: 16px; display: flex; flex-direction: column; gap: 12px; }
  .od-fallback p { margin: 0; font-size: 12px; font-weight: 500; color: var(--od-text-muted); }
  .od-fallback figure { margin: 0; display: flex; flex-direction: column; gap: 4px; }
  .od-fallback figcaption { font-size: 11px; color: var(--od-text-soft); }
  .od-fallback img { max-width: 100%; height: auto; border: 1px solid var(--od-border-soft); border-radius: var(--od-radius-sm); background: #fff; }

  .od-directions { height: 100%; overflow: auto; padding: 12px; display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 12px; align-content: start; }
  .od-direction { display: flex; flex-direction: column; border: 1px solid var(--od-border-soft); border-radius: var(--od-radius-md); overflow: hidden; background: var(--od-bg); }
  .od-direction.chosen { border-color: var(--od-accent-fill); box-shadow: 0 0 0 1px var(--od-accent-fill); }
  .od-direction-frame { position: relative; height: 320px; overflow: hidden; background: #fff; border-bottom: 1px solid var(--od-border-soft); }
  .od-direction-frame iframe { position: absolute; left: 0; top: 0; width: 1280px; height: 1280px; border: 0; transform-origin: 0 0; pointer-events: none; }
  .od-direction-frame img { width: 100%; height: 100%; object-fit: cover; object-position: top; }
  .od-direction-frame .od-message { padding: 16px; }
  .od-direction-body { display: flex; flex-direction: column; gap: 6px; padding: 10px 12px; }
  .od-direction-body h2 { margin: 0; font-size: 13px; color: var(--od-text-strong); }
  .od-direction-body p { margin: 0; font-size: 12px; font-weight: 500; color: var(--od-text-muted); }
  .od-direction-body .od-btn { align-self: flex-start; height: 28px; font-size: 12px; }
  .od-card-actions { display: flex; flex-wrap: wrap; gap: 6px; }
  .od-card-actions .od-btn { height: 28px; font-size: 12px; }

  .od-scroll { overflow: auto; height: 100%; }
  .od-stage.od-scroll { height: auto; }
  .od-toolbar-note { font-size: 12px; color: var(--od-text-muted); font-variant-numeric: tabular-nums; }
  .od-card-meta { font-size: 11px; color: var(--od-text-soft); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .od-badge { display: inline-block; padding: 1px 6px; border-radius: var(--od-radius-pill); background: var(--od-accent-fill); color: var(--od-accent-contrast); font-size: 10px; font-weight: 600; vertical-align: middle; }

  .od-chips { display: flex; flex-wrap: wrap; gap: 6px; padding: 12px 12px 0; }
  .od-chip { height: 26px; padding: 0 10px; border: 1px solid var(--od-border); border-radius: var(--od-radius-pill); background: var(--od-bg); color: var(--od-text); font: inherit; font-size: 12px; cursor: pointer; }
  .od-chip:hover { border-color: var(--od-border-strong); }
  .od-chip.active { background: var(--od-accent-fill); border-color: var(--od-accent-fill); color: var(--od-accent-contrast); }

  .od-cards { padding: 12px; display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 12px; }
  .od-card { display: flex; flex-direction: column; border: 1px solid var(--od-border-soft); border-radius: var(--od-radius-md); overflow: hidden; background: var(--od-bg); }
  .od-card-frame { position: relative; height: 180px; overflow: hidden; background: #fff; border-bottom: 1px solid var(--od-border-soft); }
  .od-card-frame iframe, .od-ds-frame iframe { position: absolute; left: 0; top: 0; width: 1280px; height: 1280px; border: 0; transform-origin: 0 0; pointer-events: none; }
  .od-card-frame .od-message { padding: 16px; color: #6b6b6b; }
  .od-card-body { display: flex; flex-direction: column; gap: 4px; padding: 10px 12px; flex: 1; }
  .od-card-body h2 { margin: 0; font-size: 13px; color: var(--od-text-strong); }
  .od-card-body p { margin: 0 0 4px; font-size: 12px; color: var(--od-text-muted); flex: 1; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
  .od-card-body .od-btn { align-self: flex-start; height: 28px; font-size: 12px; }
  .od-more { display: flex; justify-content: center; padding: 0 12px 16px; }

  .od-ds-tiles { padding: 12px; display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 10px; }
  .od-ds-tile { display: flex; flex-direction: column; align-items: stretch; gap: 4px; padding: 0 0 10px; text-align: left; border: 1px solid var(--od-border-soft); border-radius: var(--od-radius-md); overflow: hidden; background: var(--od-bg); color: var(--od-text); font: inherit; cursor: pointer; }
  .od-ds-tile:hover { border-color: var(--od-border-strong); }
  .od-ds-tile.active { border-color: var(--od-accent-fill); box-shadow: 0 0 0 1px var(--od-accent-fill); }
  .od-ds-tile > :not(.od-swatches) { padding: 0 10px; }
  .od-swatches { display: flex; height: 44px; margin-bottom: 4px; border-bottom: 1px solid var(--od-border-soft); }
  .od-swatches span { flex: 1; }
  .od-swatches span + span { box-shadow: inset 1px 0 0 color-mix(in srgb, var(--od-text) 12%, transparent); }
  .od-ds-name { font-size: 13px; font-weight: 600; color: var(--od-text-strong); }
  .od-ds-fonts { font-size: 11px; color: var(--od-text-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .od-ds-detail { position: absolute; inset: 0; z-index: 4; display: flex; flex-direction: column; background: var(--od-bg); }
  .od-ds-detail[hidden] { display: none; }
  .od-ds-detail-bar { display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-bottom: 1px solid var(--od-border-soft); }
  .od-ds-detail-bar .od-title { font-size: 13px; color: var(--od-text-strong); }
  .od-ds-detail-bar .od-btn { height: 28px; font-size: 12px; }
  .od-ds-frame { position: relative; flex: 1; min-height: 0; overflow: hidden; background: #fff; }

  .od-campaign-sheet { display: block; max-width: calc(100% - 24px); margin: 12px; border: 1px solid var(--od-border-soft); border-radius: var(--od-radius-sm); }
  .od-campaign-tiles { padding: 12px; display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 12px; align-items: start; }
  .od-campaign-tile { margin: 0; display: flex; flex-direction: column; border: 1px solid var(--od-border-soft); border-radius: var(--od-radius-md); overflow: hidden; background: var(--od-bg); }
  .od-campaign-tile.bad { border-color: color-mix(in srgb, var(--od-red) 60%, transparent); }
  .od-campaign-image { display: flex; align-items: center; justify-content: center; height: 180px; padding: 8px; background: var(--od-bg-muted); border-bottom: 1px solid var(--od-border-soft); }
  .od-campaign-image[role="button"] { cursor: pointer; }
  .od-campaign-image img { max-width: 100%; max-height: 100%; box-shadow: var(--od-shadow-sm); }
  .od-campaign-tile figcaption { display: flex; flex-direction: column; gap: 4px; padding: 10px 12px; }
  .od-tile-label { display: flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 600; color: var(--od-text-strong); }
  .od-dot { width: 10px; height: 10px; border-radius: 50%; flex: none; }
  .od-dot.ok { background: var(--od-green); }
  .od-dot.bad { background: var(--od-red); }
  .od-tile-errors { margin: 0; padding-left: 16px; font-size: 12px; color: var(--od-text-muted); }
  .od-tile-errors code { color: var(--od-red); }

  .od-feedback { display: flex; flex-wrap: wrap; gap: 6px; padding: 8px 12px; border-top: 1px solid var(--od-border-soft); }
  body.od-fullscreen .od-feedback { display: none; }

  body.od-ask-view:not(.od-fullscreen) #root { height: auto; }
  body.od-ask-view:not(.od-fullscreen) .od-stage.od-scroll { overflow: visible; }
  .od-ask { display: flex; flex-direction: column; gap: 14px; padding: 14px 12px 16px; }
  .od-ask-question { margin: 0; padding: 0; border: 0; min-width: 0; display: flex; flex-direction: column; gap: 8px; }
  .od-ask-question legend { padding: 0; margin-bottom: 8px; font-size: 13px; font-weight: 600; color: var(--od-text-strong); }
  .od-ask-options { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 8px; }
  .od-ask-option { display: inline-flex; flex-direction: column; align-items: stretch; min-height: 32px; padding: 0; border: 1px solid var(--od-border); border-radius: var(--od-radius-pill); background: var(--od-bg); color: var(--od-text); font: inherit; font-size: 13px; cursor: pointer; overflow: hidden; }
  .od-ask-option .od-ask-label { padding: 6px 12px; }
  .od-ask-option:hover:not(:disabled) { border-color: var(--od-border-strong); }
  .od-ask-option:focus-visible, .od-ask-text:focus-visible { outline: 2px solid var(--od-accent-fill); outline-offset: 2px; }
  .od-ask-option.active { background: var(--od-accent-fill); border-color: var(--od-accent-fill); color: var(--od-accent-contrast); }
  .od-ask-option.you-pick:not(.active) { border-style: dashed; color: var(--od-text-muted); }
  .od-ask-option.has-image { width: 150px; border-radius: var(--od-radius-md); text-align: left; }
  .od-ask-image { position: relative; display: block; height: 96px; overflow: hidden; background: #fff; border-bottom: 1px solid var(--od-border-soft); }
  .od-ask-image.empty { background: var(--od-bg-muted); }
  .od-ask-image img { width: 100%; height: 100%; object-fit: cover; object-position: top; display: block; }
  .od-ask-image iframe { position: absolute; left: 0; top: 0; width: 1280px; height: 1280px; border: 0; transform-origin: 0 0; pointer-events: none; }
  .od-ask-image .od-swatches { height: 100%; margin: 0; border: 0; }
  .od-ask-text { width: 100%; max-width: 480px; box-sizing: border-box; height: 32px; padding: 0 10px; border: 1px solid var(--od-border); border-radius: var(--od-radius-sm); background: var(--od-bg); color: var(--od-text); font: inherit; font-size: 13px; }
  .od-ask-footer { display: flex; align-items: center; gap: 10px; }
  .od-ask-footer .od-btn { height: 32px; }
  .od-ask.sent .od-ask-option:not(.active), .od-ask.sent .od-ask-text { opacity: .6; }
  .od-ask-copy { display: flex; flex-direction: column; gap: 6px; }
  .od-ask-copy[hidden] { display: none; }
  .od-ask-copy p { margin: 0; font-size: 12px; color: var(--od-text-muted); }
  .od-ask-copy textarea { width: 100%; box-sizing: border-box; font: 12px/1.4 ui-monospace, monospace; }
  .od-ask-copy .od-btn { align-self: flex-start; height: 28px; font-size: 12px; }

  /* The sidebar home page (openspec add-sidebar-home-page). */
  /* Home page (Iven, 23 Dec 2026): use the width, and colour in the Feima palette (lime, coral, violet, sky). */
  .od-home { --od-home-lime: #87ea5c; --od-home-coral: #ff6b4a; --od-home-violet: #8b5cf6; --od-home-sky: #38bdf8;
    width: 100%; padding: 0 clamp(16px, 4vw, 48px) 160px; box-sizing: border-box; }
  .od-home > :not(.od-home-hero) { max-width: 1240px; margin-inline: auto; }
  .od-home-hero { position: relative; text-align: center; margin: 0 calc(-1 * clamp(16px, 4vw, 48px)) 28px; padding: 56px clamp(16px, 4vw, 48px) 36px;
    background: radial-gradient(60% 120% at 10% 0%, color-mix(in srgb, var(--od-home-lime) 22%, transparent), transparent 70%),
      radial-gradient(50% 120% at 90% 10%, color-mix(in srgb, var(--od-home-violet) 18%, transparent), transparent 70%),
      radial-gradient(60% 100% at 50% 100%, color-mix(in srgb, var(--od-home-sky) 14%, transparent), transparent 70%); }
  .od-home-brand { margin: 0 0 10px; font-size: 14px; font-weight: 700; letter-spacing: 0.02em;
    background: linear-gradient(90deg, #4caf2a, var(--od-home-violet)); -webkit-background-clip: text; background-clip: text; color: transparent; }
  .od-home-hero h1 { margin: 0 0 22px; font-size: clamp(30px, 5vw, 52px); line-height: 1.08; letter-spacing: -0.025em; font-weight: 700;
    background: linear-gradient(95deg, #2f9e44 0%, #0ea5e9 45%, var(--od-home-violet) 100%); -webkit-background-clip: text; background-clip: text; color: transparent; }
  .od-home-hero h1 span { color: inherit; }
  .od-home-starters { justify-content: center; gap: 8px; }
  .od-home-starters .od-chip { display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 14px; font-size: 13px; background: var(--od-bg); box-shadow: 0 1px 2px rgba(0,0,0,.06); }
  .od-home-starters .od-chip:hover, .od-home-starters .od-chip:focus-visible { border-color: var(--od-home-violet); }
  .od-home-starters .od-chip svg { color: var(--chip-color, var(--od-home-violet)); }
  .od-home-note { margin: 12px 0 0; font-size: 12px; color: var(--od-text-soft); }
  .od-home-browse { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; margin-bottom: 32px; }
  .od-home-card { position: relative; display: flex; align-items: center; gap: 16px; min-height: 96px; padding: 18px 20px; text-align: left; font: inherit; cursor: pointer; overflow: hidden;
    border: 0; border-radius: 16px; color: var(--od-text-muted); background: color-mix(in srgb, var(--card-color) 16%, var(--od-bg)); transition: transform .12s ease, box-shadow .12s ease; }
  .od-home-card:hover, .od-home-card:focus-visible { transform: translateY(-1px); box-shadow: 0 6px 18px color-mix(in srgb, var(--card-color) 30%, transparent); }
  .od-home-card-icon { flex: 0 0 auto; display: flex; align-items: center; justify-content: center; width: 48px; height: 48px; border-radius: 14px; color: #fff; background: var(--card-color); }
  .od-home-card-text { display: flex; flex-direction: column; gap: 4px; }
  .od-home-card strong { font-size: 16px; color: var(--od-text-strong); }
  .od-home-card-text span { font-size: 13px; }
  .od-home-featured { margin: 0 0 32px; }
  .od-home-featured .od-cards { padding: 0; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 16px; }
  .od-home-featured .od-card, .od-home-recent-card { border-radius: 14px; }
  .od-home-section-head { display: flex; align-items: baseline; justify-content: space-between; margin: 0 0 8px; }
  .od-home-section-head h2 { margin: 0; font-size: 16px; color: var(--od-text-strong); }
  .od-link-btn { padding: 0; border: 0; background: none; color: var(--od-text-muted); font: inherit; font-size: 12px; text-decoration: underline; cursor: pointer; }
  .od-home-recent h2 { margin: 0 0 10px; font-size: 16px; color: var(--od-text-strong); }
  .od-home-recent-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 16px; margin: 0 0 32px; }
  .od-home-recent-card { display: flex; flex-direction: column; border: 1px solid var(--od-border-soft); border-radius: var(--od-radius-md); overflow: hidden; background: var(--od-bg); }
  .od-home-thumb { position: relative; display: block; width: 100%; height: 140px; padding: 0; border: 0; border-bottom: 1px solid var(--od-border-soft); overflow: hidden; background: #fff; cursor: pointer; text-align: left; }
  .od-home-thumb iframe { position: absolute; left: 0; top: 0; width: 1280px; height: 1280px; border: 0; transform-origin: 0 0; pointer-events: none; }
  .od-home-thumb .od-message { padding: 12px; color: #6b6b6b; font-size: 12px; }
  .od-home-thumb-empty { display: flex; align-items: center; justify-content: center; color: var(--od-text-muted); cursor: default; }
  .od-home-recent-body { display: flex; flex-direction: column; gap: 2px; padding: 8px 10px 4px; min-width: 0; }
  .od-home-recent-actions .od-btn { height: 28px; font-size: 12px; padding: 0 10px; gap: 5px; }
  .od-home-recent-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; color: var(--od-text-strong); }
  .od-card-frame { cursor: zoom-in; }
  .od-card-enlarge { position: absolute; right: 8px; top: 8px; z-index: 1; display: flex; align-items: center; justify-content: center; width: 28px; height: 28px; padding: 0; border: 1px solid var(--od-border-soft); border-radius: 6px; background: rgba(255,255,255,.92); color: var(--od-text-strong); cursor: zoom-in; }
  .od-lightbox { position: fixed; inset: 0; z-index: 50; display: flex; flex-direction: column; background: var(--od-bg, #fff); }
  .od-lightbox-stage { position: relative; flex: 1; min-height: 0; overflow: hidden; background: #fff; }
  .od-lightbox-stage iframe { position: absolute; left: 0; top: 0; width: 1280px; border: 0; transform-origin: 0 0; }
  .od-lightbox-stage.od-lightbox-scroll { overflow: auto; }
  .od-lightbox-image { display: block; width: 100%; height: auto; }
  .od-home-thumb-image { display: block; width: 100%; height: 100%; object-fit: cover; object-position: top; }
  .od-lightbox-stage .od-message { padding: 16px; color: #6b6b6b; }
  /* Top right of the hero: ChatGPT's chat box covers the bottom of the fullscreen page (Iven, 23 Dec 2026). */
  .od-home-recent-actions { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin: 4px 10px 10px; }
  .od-btn-quiet { background: transparent; text-decoration: none; }
  .od-home-links { position: absolute; top: 12px; right: clamp(16px, 4vw, 48px); display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 6px; }
  .od-home-links .od-btn { background: color-mix(in srgb, var(--od-bg, #fff) 70%, transparent); text-decoration: none; }
  @media (max-width: 720px) { .od-home-links { position: static; justify-content: center; margin: -40px 0 24px; } }
  /* Browser side panels are about 400 px wide (openspec add-browser-side-panel): one column, nothing wider than the panel. */
  @media (max-width: 480px) {
    .od-directions, .od-cards, .od-campaign-tiles, .od-home-browse, .od-home-featured .od-cards, .od-home-recent-grid { grid-template-columns: minmax(0, 1fr); }
    .od-ds-tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .od-ask-option.has-image { width: calc(50% - 4px); }
    .od-toolbar { flex-wrap: wrap; }
  }
`;
