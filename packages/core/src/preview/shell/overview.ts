/// <reference lib="dom" />
// The flow overview (openspec improve-preview-navigation): every screen of a
// flow as a live, scaled-down page, in rows by shared-navigation tab, with
// arrows for the plan's links and each screen's check status and comments.
// Clicking a screen opens it; the shell's `O` key switches back.
import type { GroupView, IndexEntry } from '../server/designIndex';
import { DEVICE_CONTENT_SIZES } from '../deviceShell';
import { escapeHtml } from '../overlays';
import { checkStatus } from './format';

const APP_THUMB_HEIGHT = 300;
const WEB_THUMB_WIDTH = 320;

function sizeOf(entry: IndexEntry): { w: number; h: number; scale: number } {
  const key = entry.device === 'tablet' ? 'tablet-portrait' : entry.device;
  const size = (key && DEVICE_CONTENT_SIZES[key]) || DEVICE_CONTENT_SIZES['desktop-app'];
  const scale = entry.platform === 'app' ? APP_THUMB_HEIGHT / size.height : WEB_THUMB_WIDTH / size.width;
  return { w: size.width, h: size.height, scale };
}

export function designUrl(designBase: string, entryPath: string): string {
  return designBase + entryPath.split('/').filter(Boolean).map(encodeURIComponent).join('/');
}

/** Fills `stage` with the overview; returns a function that redraws the arrows (on resize). */
export function renderOverview(stage: HTMLElement, view: GroupView, options: { designBase: string; current: string; href(entryPath: string): string }): () => void {
  const overview = view.overview!;
  const byPath = new Map(view.members.map((e) => [e.entryPath, e]));
  const rows = overview.rows
    .map((row) => {
      const cards = row.entryPaths
        .map((p) => byPath.get(p))
        .filter((e): e is IndexEntry => !!e)
        .map((e) => {
          const { w, h, scale } = sizeOf(e);
          const status = checkStatus(e.check);
          return `<li><a class="od-shot${e.entryPath === options.current ? ' od-shot-current' : ''}" href="${options.href(e.entryPath)}" data-entry="${escapeHtml(e.entryPath)}">
            <span class="od-shot-frame" style="width:${Math.round(w * scale)}px;height:${Math.round(h * scale)}px">
              <iframe src="${designUrl(options.designBase, e.entryPath)}" title="" aria-hidden="true" tabindex="-1" loading="lazy" style="width:${w}px;height:${h}px;transform:scale(${scale})"></iframe>
            </span>
            <span class="od-shot-label"><span class="od-dot-status od-tone-${status.tone}" title="${escapeHtml(status.text)}"></span><span class="od-shot-name">${escapeHtml(e.displayTitle)}</span>${e.openComments ? `<span class="od-shot-comments">${e.openComments} open</span>` : ''}</span>
            ${e.entryPath === options.current ? '<span class="od-shot-badge">Last opened</span>' : ''}
          </a></li>`;
        })
        .join('');
      return `<section class="od-ov-row">${row.label ? `<h2 class="od-eyebrow">${escapeHtml(row.label)}</h2>` : ''}<ul class="od-ov-cards">${cards}</ul></section>`;
    })
    .join('');
  stage.innerHTML = `<div class="od-overview" id="od-overview"><svg class="od-ov-links" aria-hidden="true"><defs><marker id="od-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="currentColor"/></marker></defs></svg>${rows}</div>`;
  const root = stage.querySelector<HTMLElement>('#od-overview')!;
  const svg = root.querySelector<SVGSVGElement>('svg')!;

  const drawLinks = (): void => {
    svg.querySelectorAll('path.od-ov-link').forEach((p) => p.remove());
    const box = root.getBoundingClientRect();
    svg.setAttribute('width', String(root.scrollWidth));
    svg.setAttribute('height', String(root.scrollHeight));
    const rect = (entryPath: string): DOMRect | undefined => root.querySelector(`[data-entry="${CSS.escape(entryPath)}"] .od-shot-frame`)?.getBoundingClientRect();
    const seen = new Set<string>();
    for (const link of overview.links) {
      const key = `${link.from}→${link.to}`;
      if (link.from === link.to || seen.has(key)) continue;
      seen.add(key);
      const a = rect(link.from);
      const b = rect(link.to);
      if (!a || !b) continue;
      const ox = root.scrollLeft - box.left;
      const oy = root.scrollTop - box.top;
      let d: string;
      if (Math.abs(a.top - b.top) < 4 && b.left > a.right) {
        // Same row, left to right: a straight arrow between the frames.
        const y = a.top + a.height / 2 + oy;
        d = `M${a.right + ox + 2} ${y} L${b.left + ox - 4} ${y}`;
      } else {
        // Anything else: a curve from the bottom of one to the top of the other.
        const x1 = a.left + a.width / 2 + ox;
        const y1 = a.bottom + oy + 2;
        const x2 = b.left + b.width / 2 + ox;
        const y2 = (b.top > a.bottom ? b.top - 4 : b.bottom + 4) + oy;
        const bend = Math.max(40, Math.abs(y2 - y1) / 2);
        d = `M${x1} ${y1} C${x1} ${y1 + bend} ${x2} ${b.top > a.bottom ? y2 - bend : y2 + bend} ${x2} ${y2}`;
      }
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('class', 'od-ov-link');
      path.setAttribute('d', d);
      path.setAttribute('marker-end', 'url(#od-arrow)');
      const title = document.createElementNS('http://www.w3.org/2000/svg', 'title');
      title.textContent = link.label;
      path.appendChild(title);
      svg.appendChild(path);
    }
  };
  requestAnimationFrame(drawLinks);
  root.querySelector<HTMLElement>('.od-shot-current')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  return drawLinks;
}
