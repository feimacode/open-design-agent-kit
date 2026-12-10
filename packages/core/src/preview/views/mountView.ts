// Draws a design view around the design's iframe (openspec add-design-views):
// frames (paper, slide, feed card, inbox), the print guides overlay, and
// mockup scenes. Never touches the design's document. The device frame stays
// in deviceShell.ts. Self-contained like mountDeviceShell: export capture
// inlines it as source (export/viewImage.ts), so it uses nothing outside its
// body.
import type { ViewMount } from './types';

/**
 * Wraps `iframe` in the view's chrome, or removes it when `mount` is
 * undefined or names `plain` or `device`. Returns the design's size inside the
 * view in CSS px (the iframe's size), or undefined when nothing is drawn.
 */
export function mountView(doc: Document, iframe: HTMLIFrameElement, mount: ViewMount | undefined): { width: number; height: number } | undefined {
  const PX_PER_MM = 96 / 25.4;
  const find = (): HTMLElement | null => {
    let el: HTMLElement | null = iframe.parentElement;
    while (el && !el.classList.contains('od-view')) el = el.parentElement;
    return el;
  };
  // The same view again keeps what is up: moving the iframe would reload the design.
  const key = mount ? JSON.stringify(mount) : '';
  type Kept = HTMLElement & { odViewKey?: string; odViewSize?: { width: number; height: number }; odFrameBox?: [string, string] };
  const old = find() as Kept | null;
  if (old && key && old.odViewKey === key && old.odViewSize) {
    // A caller may have cleared the iframe's size (unmounting a device shell): put it back.
    if (old.odFrameBox) [iframe.style.width, iframe.style.height] = old.odFrameBox;
    return old.odViewSize;
  }
  if (old) {
    const host = old.parentElement;
    if (host) {
      host.insertBefore(iframe, old);
      host.classList.remove('od-device-stage');
      host.classList.remove('od-view-stage');
    }
    old.remove();
    ['width', 'height', 'transform', 'transform-origin', 'position', 'left', 'top'].forEach((p) => iframe.style.removeProperty(p));
    if (iframe.hasAttribute('data-od-view-noscroll')) {
      iframe.removeAttribute('data-od-view-noscroll');
      iframe.removeAttribute('scrolling');
    }
  }
  if (!mount || mount.view === 'plain' || mount.view === 'device') return undefined;
  const stage = iframe.parentElement;
  if (!stage) return undefined;
  if (!doc.getElementById('od-view-css')) {
    const style = doc.createElement('style');
    style.id = 'od-view-css';
    style.textContent = [
      '.od-view-stage{overflow:auto!important;display:flex!important;align-items:flex-start;justify-content:center;padding:24px;box-sizing:border-box;background:#e9e9ee}',
      '.od-view{position:relative;flex:none;box-sizing:border-box;font-family:-apple-system,system-ui,"Segoe UI",sans-serif}',
      '.od-view iframe{display:block;border:0;background:#fff}',
      '.od-view-sheet{position:relative}',
      '.od-view-marks{position:absolute;left:0;top:0;pointer-events:none;overflow:visible}',
      '.od-view-paper{background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.18),0 14px 40px rgba(0,0,0,.22)}',
      '.od-view-slide{background:#1c1c20;padding:28px 28px 0;border-radius:10px}',
      '.od-view-slide .od-view-sheet{box-shadow:0 6px 24px rgba(0,0,0,.45)}',
      '.od-view-caption{color:#c9c9d1;display:flex;justify-content:space-between;align-items:center}',
      '.od-view-feed{background:#fff;border:1px solid #dcdce0;overflow:hidden}',
      '.od-view-feed-head,.od-view-feed-foot{display:flex;align-items:center;box-sizing:border-box}',
      '.od-view-ph{background:#d9dade;border-radius:999px;display:block}',
      '.od-view-inbox{background:#fff;border:1px solid #cfd0d6;border-radius:10px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 14px 40px rgba(0,0,0,.18)}',
      '.od-view-inbox-bar{height:36px;background:#ececf0;display:flex;align-items:center;gap:7px;padding:0 14px;flex:none}',
      '.od-view-inbox-bar i{width:11px;height:11px;border-radius:50%;background:#c5c6cc;display:block}',
      '.od-view-inbox-body{display:flex;flex:1;min-height:0}',
      '.od-view-inbox-list{width:300px;flex:none;border-right:1px solid #e2e3e8;background:#f7f7f9}',
      '.od-view-inbox-row{padding:14px 16px;border-bottom:1px solid #e9e9ee}',
      '.od-view-inbox-row.on{background:#e4ebfb}',
      '.od-view-inbox-pane{flex:1;display:flex;flex-direction:column;min-width:0}',
      '.od-view-inbox-head{padding:22px 32px 16px;border-bottom:1px solid #ececf0;color:#1d1d1f}',
      '.od-view-inbox-msg{padding:24px 40px;background:#fff;display:flex;justify-content:center}',
      '.od-view-scene{overflow:hidden;background:#ddd}',
      '.od-view-scene>.od-view-bg,.od-view-scene>.od-view-bg>svg,.od-view-scene>.od-view-bg>img{position:absolute;left:0;top:0;width:100%;height:100%;display:block}',
      '.od-view-scene>iframe{position:absolute;left:0;top:0;transform-origin:0 0;background:#fff}',
      '.od-view-scene>.od-view-fx{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none}',
      '.od-view-scene>.od-view-fx>svg{width:100%;height:100%;display:block}',
    ].join('\n');
    doc.head.appendChild(style);
  }
  const esc = (t: string): string => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);
  const el = (tag: string, cls: string, html?: string): HTMLElement => {
    const e = doc.createElement(tag);
    e.className = cls;
    if (html !== undefined) e.innerHTML = html;
    return e;
  };
  const facts = mount.facts;
  const wrap = el('div', `od-view od-view-${mount.view.startsWith('mockup:') ? 'scene' : mount.view}`);
  wrap.setAttribute('data-od-view', mount.view);
  stage.insertBefore(wrap, iframe);
  stage.classList.add('od-device-stage');
  stage.classList.add('od-view-stage');

  // Print marks over a sheet of stacked cards: the bleed veiled, and guides when asked.
  const marks = (w: number, h: number): string => {
    const p = facts.print;
    const card = facts.card;
    if (!p || !card) return '';
    const b = p.bleedMm * PX_PER_MM;
    const s = p.safeMm * PX_PER_MM;
    const tw = p.trimWidthMm * PX_PER_MM;
    const th = p.trimHeightMm * PX_PER_MM;
    let out = '';
    for (let k = 0; k < Math.max(1, card.count); k++) {
      const y0 = k * card.height;
      const veil = `M0 ${y0}H${card.width}V${y0 + card.height}H0Z M${b} ${y0 + b}V${y0 + b + th}H${b + tw}V${y0 + b}Z`;
      out += `<path d="${veil}" fill="#fff" fill-opacity=".5" fill-rule="evenodd"/>`;
      if (!mount.guides) continue;
      const line = 'vector-effect="non-scaling-stroke" fill="none"';
      out += `<rect data-od-guide="trim" x="${b}" y="${y0 + b}" width="${tw}" height="${th}" stroke="#e0245e" stroke-width="1.5" ${line}/>`;
      out += `<rect data-od-guide="bleed" x="0.5" y="${y0 + 0.5}" width="${card.width - 1}" height="${card.height - 1}" stroke="#e0245e" stroke-width="1" stroke-dasharray="2 4" ${line}/>`;
      out += `<rect data-od-guide="safe" x="${b + s}" y="${y0 + b + s}" width="${tw - 2 * s}" height="${th - 2 * s}" stroke="#0a7cff" stroke-width="1.2" stroke-dasharray="6 4" ${line}/>`;
      for (const at of p.folds.atMm) {
        const v = at * PX_PER_MM;
        out +=
          p.folds.axis === 'x'
            ? `<line data-od-guide="fold" x1="${b + v}" y1="${y0}" x2="${b + v}" y2="${y0 + card.height}" stroke="#6b6b74" stroke-width="1.2" stroke-dasharray="10 5 2 5" ${line}/>`
            : `<line data-od-guide="fold" x1="0" y1="${y0 + b + v}" x2="${card.width}" y2="${y0 + b + v}" stroke="#6b6b74" stroke-width="1.2" stroke-dasharray="10 5 2 5" ${line}/>`;
      }
    }
    return `<svg class="od-view-marks" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true">${out}</svg>`;
  };
  const sheet = (w: number, h: number): HTMLElement => {
    const s = el('div', 'od-view-sheet');
    s.style.width = `${w}px`;
    s.style.height = `${h}px`;
    s.appendChild(iframe);
    iframe.style.width = `${w}px`;
    iframe.style.height = `${h}px`;
    const m = marks(w, h);
    if (m) s.insertAdjacentHTML('beforeend', m);
    return s;
  };

  const card = facts.card;
  let size: { width: number; height: number };
  if (mount.view === 'paper' && card) {
    size = { width: card.width, height: card.height * Math.max(1, card.count) };
    wrap.appendChild(sheet(size.width, size.height));
  } else if (mount.view === 'slide') {
    size = card ? { width: card.width, height: card.height } : { width: 1920, height: 1080 };
    wrap.appendChild(sheet(size.width, size.height));
    const u = size.width / 960;
    const cap = el('div', 'od-view-caption');
    cap.style.height = `${44 * u}px`;
    cap.style.fontSize = `${14 * u}px`;
    const n = mount.slide ? `Slide ${mount.slide.index + 1} of ${mount.slide.total}` : 'Slide';
    const ratio = Math.abs(size.width / size.height - 16 / 9) < 0.01 ? '16:9' : Math.abs(size.width / size.height - 4 / 3) < 0.01 ? '4:3' : `${size.width}×${size.height}`;
    cap.innerHTML = `<span>${esc(n)}</span><span>${ratio}</span>`;
    wrap.style.padding = `${28 * u}px ${28 * u}px 0`;
    wrap.appendChild(cap);
  } else if (mount.view === 'feed-card' && card) {
    size = { width: card.width, height: card.height * Math.max(1, card.count) };
    const u = card.width / 468;
    wrap.classList.add('od-view-feed');
    wrap.style.borderRadius = `${10 * u}px`;
    const head = el('div', 'od-view-feed-head', `<span class="od-view-ph" style="width:${32 * u}px;height:${32 * u}px;flex:none"></span><span style="display:flex;flex-direction:column;gap:${6 * u}px;margin-left:${10 * u}px"><span class="od-view-ph" style="width:${110 * u}px;height:${9 * u}px"></span><span class="od-view-ph" style="width:${70 * u}px;height:${7 * u}px;opacity:.7"></span></span>`);
    head.style.height = `${56 * u}px`;
    head.style.padding = `0 ${12 * u}px`;
    wrap.appendChild(head);
    wrap.appendChild(sheet(size.width, size.height));
    const ico = (d: string): string => `<svg width="${24 * u}" height="${24 * u}" viewBox="0 0 24 24" fill="none" stroke="#8e8e96" stroke-width="1.8" stroke-linejoin="round">${d}</svg>`;
    const foot = el(
      'div',
      'od-view-feed-foot',
      `<span style="display:flex;gap:${14 * u}px">${ico('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/>')}${ico('<path d="M4 5h16v11H9l-5 4Z"/>')}${ico('<path d="M4 12h12M12 6l6 6-6 6"/>')}</span><span style="margin-left:auto">${ico('<path d="M6 4h12v16l-6-4-6 4Z"/>')}</span>`,
    );
    foot.style.height = `${48 * u}px`;
    foot.style.padding = `0 ${12 * u}px`;
    wrap.appendChild(foot);
    const lines = el('div', '', `<span class="od-view-ph" style="width:${80 * u}px;height:${8 * u}px"></span><span class="od-view-ph" style="width:${300 * u}px;height:${8 * u}px;margin-top:${8 * u}px;opacity:.7"></span>`);
    lines.style.padding = `0 ${12 * u}px ${16 * u}px`;
    wrap.appendChild(lines);
  } else if (mount.view === 'inbox') {
    size = { width: 640, height: 960 };
    const e = facts.email ?? {};
    const sender = e.sender || 'Sender';
    const subject = e.subject || facts.title || 'Subject';
    wrap.classList.add('od-view-inbox');
    wrap.style.width = `${300 + 640 + 80 + 2}px`;
    const row = (on: boolean, a: string, b: string, c: string): string =>
      `<div class="od-view-inbox-row${on ? ' on' : ''}"><div style="font:600 13px/1.3 -apple-system,system-ui,sans-serif;color:#1d1d1f">${esc(a)}</div><div style="font:500 12.5px/1.35 -apple-system,system-ui,sans-serif;color:#2b2b30;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(b)}</div><div style="font:12px/1.35 -apple-system,system-ui,sans-serif;color:#7a7a84;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c)}</div></div>`;
    const ph = (w: number): string => `<span class="od-view-ph" style="display:block;width:${w}px;height:8px;margin-top:8px"></span>`;
    wrap.innerHTML = `<div class="od-view-inbox-bar"><i></i><i></i><i></i></div><div class="od-view-inbox-body"><div class="od-view-inbox-list">${row(true, sender, subject, e.preheader || '')}<div class="od-view-inbox-row">${ph(90)}${ph(200)}${ph(160)}</div><div class="od-view-inbox-row">${ph(70)}${ph(180)}${ph(150)}</div></div><div class="od-view-inbox-pane"><div class="od-view-inbox-head"><div style="font:600 20px/1.3 -apple-system,system-ui,sans-serif">${esc(subject)}</div><div style="font:13px/1.5 -apple-system,system-ui,sans-serif;color:#55555e;margin-top:8px"><b style="color:#1d1d1f;font-weight:600">${esc(sender)}</b> &middot; to me</div>${e.preheader ? `<div style="font:13px/1.5 -apple-system,system-ui,sans-serif;color:#7a7a84;margin-top:2px">${esc(e.preheader)}</div>` : ''}</div><div class="od-view-inbox-msg"></div></div></div>`;
    wrap.querySelector('.od-view-inbox-msg')!.appendChild(sheet(size.width, size.height));
  } else if (mount.view.startsWith('mockup:') && mount.scene) {
    const sc = mount.scene;
    size = card ? { width: card.width, height: card.height } : facts.device === 'iphone' ? { width: 390, height: 844 } : facts.device === 'android' ? { width: 412, height: 915 } : facts.channel === 'deck' ? { width: 1920, height: 1080 } : { width: 1440, height: 900 };
    wrap.style.width = `${sc.width}px`;
    wrap.style.height = `${sc.height}px`;
    const bg = el('div', 'od-view-bg');
    if (sc.background.svg) bg.innerHTML = sc.background.svg;
    else if (sc.background.image) {
      const img = doc.createElement('img');
      img.src = sc.background.image;
      img.alt = '';
      bg.appendChild(img);
    }
    wrap.appendChild(bg);
    wrap.appendChild(iframe);
    iframe.style.width = `${size.width}px`;
    iframe.style.height = `${size.height}px`;
    iframe.style.transform = sc.transform;
    if (sc.overlaySvg) wrap.appendChild(el('div', 'od-view-fx', sc.overlaySvg));
  } else {
    // Nothing applies (no card size, or a scene without its spec): back to the plain page.
    stage.insertBefore(iframe, wrap);
    wrap.remove();
    stage.classList.remove('od-device-stage');
    stage.classList.remove('od-view-stage');
    return undefined;
  }
  // A frame that holds the whole card, and any mockup, never scrolls inside: a design a
  // fraction of a pixel larger than its frame otherwise shows scrollbars at some screen
  // scales. Set on the iframe, so the design's document is left alone.
  if (mount.view.startsWith('mockup:') || (card && card.count <= 1 && mount.view !== 'inbox')) {
    if (!iframe.hasAttribute('scrolling')) {
      iframe.setAttribute('scrolling', 'no');
      iframe.setAttribute('data-od-view-noscroll', '');
    }
  }
  (wrap as Kept).odViewKey = key;
  (wrap as Kept).odViewSize = size;
  (wrap as Kept).odFrameBox = [iframe.style.width, iframe.style.height];
  return size;
}
