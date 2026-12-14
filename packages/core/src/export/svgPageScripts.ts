// In-page scripts for SVG export (openspec add-svg-export). Serialized by
// puppeteer's page.evaluate(fn, ...args), so each function is SELF-CONTAINED
// (see ../poster/pageScripts.ts); types are `any` because core compiles
// without DOM lib types.
//
// collectSvgParts picks the drawings to export (an <svg>, an element whose
// only visible content is one <svg>, a diagram, or the document's own root
// <svg>), clones each into a hidden host at its rendered size, writes the
// browser's computed paint onto every element as presentation attributes,
// resolves colours to sRGB hex, makes ids unique, inlines pictures, removes
// unsafe and styling-only markup, and measures every character of every
// <text> so the server can turn text into outlines with the font files the
// page loaded.

/* eslint-disable @typescript-eslint/no-explicit-any */
declare const document: any;
declare const window: any;

export interface SvgCollectOptions {
  /** Pick elements by selector (each must be a drawing). */
  selector?: string;
  /** The document's own root <svg> (kind svg). */
  root?: boolean;
  /** Every [data-od-diagram] as one drawing each. */
  diagram?: boolean;
  /** Write currentColor back when a part uses only the root's text colour. */
  keepCurrentColor: boolean;
  /** Name groups from data-od-id / data-od-name / aria-label (Figma layer names). */
  nameGroups: boolean;
  /** Prefix for ids, so several files never clash when pasted together. */
  idPrefix: string;
}

export interface SvgCharRun {
  /** The data-od-t index of the <text> element in the part's markup. */
  index: number;
  chars: Array<{ ch: string; x: number; y: number; rotate: number; family: string; weight: number; style: string; size: number; fill?: string }>;
}

export interface SvgFontFace {
  family: string;
  weight: string;
  style: string;
  url: string;
}

export type SvgPart =
  | { ok: true; name: string; title: string; svg: string; width: number; height: number; texts: SvgCharRun[]; pictures: number; features: string[]; colours: string[] }
  | { ok: false; name: string; reason: 'not-a-drawing' | 'empty' | 'hidden'; detail: string };

export interface SvgCollectResult {
  parts: SvgPart[];
  fonts: SvgFontFace[];
  matched: number;
  /** Drawings found on the page, for the "no selector" error. */
  found: Array<{ name: string; selector: string }>;
}

export async function collectSvgParts(opts: SvgCollectOptions): Promise<SvgCollectResult> {
  const SVGNS = 'http://www.w3.org/2000/svg';
  const XLINK = 'http://www.w3.org/1999/xlink';
  const INHERITED = ['fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'stroke-dasharray', 'stroke-dashoffset', 'clip-rule', 'visibility'];
  const OWN = ['opacity', 'stop-color', 'stop-opacity', 'clip-path', 'mask', 'filter', 'marker-start', 'marker-mid', 'marker-end'];
  const TEXT_PROPS = ['font-family', 'font-size', 'font-weight', 'font-style', 'text-anchor', 'dominant-baseline', 'letter-spacing', 'word-spacing', 'text-decoration-line'];
  const INITIAL: Record<string, string> = {
    fill: 'rgb(0, 0, 0)', 'fill-opacity': '1', 'fill-rule': 'nonzero', stroke: 'none', 'stroke-width': '1px', 'stroke-opacity': '1',
    'stroke-linecap': 'butt', 'stroke-linejoin': 'miter', 'stroke-miterlimit': '4', 'stroke-dasharray': 'none', 'stroke-dashoffset': '0px',
    'clip-rule': 'nonzero', visibility: 'visible', opacity: '1', 'stop-color': 'rgb(0, 0, 0)', 'stop-opacity': '1', 'clip-path': 'none',
    mask: 'none', filter: 'none', 'marker-start': 'none', 'marker-mid': 'none', 'marker-end': 'none', 'text-anchor': 'start',
    'dominant-baseline': 'auto', 'letter-spacing': 'normal', 'word-spacing': '0px', 'text-decoration-line': 'none', 'font-style': 'normal', 'font-weight': '400',
  };
  const COLOUR_PROPS = new Set(['fill', 'stroke', 'stop-color']);

  // createElementNS: in an SVG document (kind svg) createElement makes SVG-namespace elements with no canvas API.
  const canvas = document.createElementNS('http://www.w3.org/1999/xhtml', 'canvas');
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const hex2 = (n: number) => Math.round(n).toString(16).padStart(2, '0');
  // Any CSS colour → [#rrggbb, alpha], through a canvas pixel so oklch(), color() and the rest come out as sRGB.
  const toHex = (value: string): [string, number] | undefined => {
    const m = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(value);
    if (m) {
      const a = m[4] === undefined ? 1 : m[4].endsWith('%') ? Number(m[4].slice(0, -1)) / 100 : Number(m[4]);
      return [`#${hex2(Number(m[1]))}${hex2(Number(m[2]))}${hex2(Number(m[3]))}`, a];
    }
    if (!ctx) return undefined;
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = '#000';
    ctx.fillStyle = value;
    ctx.fillRect(0, 0, 1, 1);
    const d = ctx.getImageData(0, 0, 1, 1).data;
    if (d[3] === 0) return ['#000000', 0];
    // Undo premultiplication for partly transparent colours.
    const a = d[3] / 255;
    return [`#${hex2(d[0])}${hex2(d[1])}${hex2(d[2])}`, Math.round(a * 1000) / 1000];
  };

  const isVisible = (el: any): boolean => {
    const cs = window.getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const topSvgs = (el: any): any[] => Array.prototype.filter.call(el.querySelectorAll('svg'), (s: any) => !s.parentElement || !s.parentElement.closest('svg') || !el.contains(s.parentElement.closest('svg')));
  const cssPath = (el: any): string => {
    const id = el.getAttribute('data-od-id');
    if (id) return `[data-od-id="${id}"]`;
    if (el.id) return `#${el.id}`;
    if (el.hasAttribute('data-od-chart')) return '[data-od-chart]';
    if (el.hasAttribute('data-od-diagram')) return '[data-od-diagram]';
    return el.tagName.toLowerCase();
  };
  const nameOf = (el: any, i: number): string =>
    el.getAttribute('data-od-id') || el.getAttribute('data-od-name') || el.getAttribute('aria-label') || el.id || (el.hasAttribute('data-od-chart') ? `chart-${i + 1}` : el.hasAttribute('data-od-diagram') ? `diagram-${i + 1}` : `drawing-${i + 1}`);
  const titleOf = (el: any, svg: any): string => {
    const t = (svg && (svg.getAttribute('aria-label') || (svg.querySelector(':scope > title') || {}).textContent)) || el.getAttribute('aria-label') || el.getAttribute('title') || '';
    if (t.trim()) return t.trim();
    const fig = el.closest('figure');
    const cap = fig && fig.querySelector('figcaption');
    if (cap && cap.textContent.trim()) return cap.textContent.trim();
    return (el.getAttribute('data-od-name') || el.getAttribute('data-od-id') || document.title || '').trim();
  };
  // Content outside the one <svg>: visible text, pictures, background images.
  const otherContent = (el: any, svg: any): string | undefined => {
    const walker = document.createTreeWalker(el, 4);
    let node = walker.nextNode();
    while (node) {
      const parent = node.parentElement;
      if (node.textContent.trim() && parent && !svg.contains(parent) && isVisible(parent)) return `text "${node.textContent.trim().slice(0, 40)}"`;
      node = walker.nextNode();
    }
    const media = Array.prototype.find.call(el.querySelectorAll('img, video, canvas, picture, iframe, object, embed'), (m: any) => !svg.contains(m) && isVisible(m));
    if (media) return `a <${media.tagName.toLowerCase()}>`;
    const all = [el, ...Array.prototype.filter.call(el.querySelectorAll('*'), (d: any) => !svg.contains(d))];
    const bg = all.find((d: any) => window.getComputedStyle(d).backgroundImage !== 'none');
    if (bg) return 'a background image';
    return undefined;
  };

  // In an SVG document the host is a <g> moved out of view (a <div> wouldn't render there).
  const svgDocument = document.documentElement.namespaceURI === 'http://www.w3.org/2000/svg';
  const host = svgDocument ? document.createElementNS('http://www.w3.org/2000/svg', 'g') : document.createElement('div');
  host.setAttribute('data-od-svg-export-host', '');
  if (svgDocument) host.setAttribute('transform', 'translate(-100000 0)');
  else host.style.cssText = 'position:absolute;left:-100000px;top:0;visibility:visible;pointer-events:none';
  document.body ? document.body.appendChild(host) : document.documentElement.appendChild(host);

  const fetchAsDataUri = async (url: string): Promise<string | undefined> => {
    try {
      const res = await fetch(url);
      if (!res.ok) return undefined;
      const blob = await res.blob();
      return await new Promise<string>((resolve, reject) => {
        const fr = new FileReader();
        fr.onload = () => resolve(String(fr.result));
        fr.onerror = reject;
        fr.readAsDataURL(blob);
      });
    } catch {
      return undefined;
    }
  };

  // Clone an <svg> (or a generated one) with paint written as attributes.
  const finish = async (source: any, clone: any, partIndex: number, width: number, height: number, title: string, name: string): Promise<SvgPart> => {
    const features = new Set<string>();
    const colours = new Set<string>();
    let pictures = 0;
    const prefix = `${opts.idPrefix}${partIndex + 1}-`;
    // Paint: walk source and clone in step (same structure), compare with the parent's computed value.
    const srcEls: any[] = [source, ...Array.prototype.slice.call(source.querySelectorAll('*'))];
    const cloneEls: any[] = [clone, ...Array.prototype.slice.call(clone.querySelectorAll('*'))];
    const remove: any[] = [];
    for (let i = 0; i < srcEls.length; i++) {
      const s = srcEls[i];
      const c = cloneEls[i];
      if (!c || s.namespaceURI !== SVGNS) continue;
      const tag = s.localName;
      if (tag === 'script' || tag === 'foreignObject' || tag === 'style') {
        if (tag === 'foreignObject') features.add('foreignObject');
        remove.push(c);
        continue;
      }
      const cs = window.getComputedStyle(s);
      const inDefs = !!s.closest('defs, clipPath, mask, pattern, marker, symbol, linearGradient, radialGradient');
      if (!inDefs && s !== source && (cs.display === 'none' || cs.visibility === 'hidden')) {
        remove.push(c);
        continue;
      }
      const parentCs = s === source || !s.parentElement ? undefined : window.getComputedStyle(s.parentElement);
      // Opacity that came from a colour's alpha: an *-opacity property multiplies it instead of replacing it.
      const alpha: Record<string, number> = {};
      const write = (prop: string, value: string) => {
        if (COLOUR_PROPS.has(prop) && value !== 'none' && !/^url\(/.test(value) && value !== 'currentcolor') {
          const hx = toHex(value);
          if (!hx) return;
          c.setAttribute(prop, hx[0]);
          const op = prop === 'stop-color' ? 'stop-opacity' : `${prop}-opacity`;
          if (hx[1] < 1) {
            alpha[op] = hx[1];
            c.setAttribute(op, String(hx[1]));
          }
          colours.add(hx[0]);
          return;
        }
        if (/^url\(/.test(value)) {
          const m = /url\(["']?#([^"')]+)["']?\)/.exec(value);
          if (m) value = `url(#${m[1]})`;
          else return;
        }
        if (alpha[prop] !== undefined) {
          const v = Math.round(alpha[prop] * Number(value) * 1000) / 1000;
          c.setAttribute(prop, String(v));
          return;
        }
        c.setAttribute(prop, value.replace(/(\d)px\b/g, '$1'));
      };
      for (const prop of INHERITED) {
        const v = cs.getPropertyValue(prop).trim();
        if (!v) continue;
        const pv = parentCs && s.parentElement.namespaceURI === SVGNS ? parentCs.getPropertyValue(prop).trim() : INITIAL[prop];
        if (s === source ? v !== INITIAL[prop] : v !== pv) write(prop, v);
        else if (alpha[prop] === undefined) c.removeAttribute(prop);
      }
      for (const prop of OWN) {
        const v = cs.getPropertyValue(prop).trim();
        if (!v || v === INITIAL[prop]) {
          if (alpha[prop] === undefined) c.removeAttribute(prop);
          continue;
        }
        if ((prop === 'stop-color' || prop === 'stop-opacity') && tag !== 'stop') continue;
        if (prop === 'stop-opacity' && alpha[prop] !== undefined && v === '1') continue;
        write(prop, v);
      }
      if (tag === 'text' || tag === 'tspan' || tag === 'textPath') {
        for (const prop of TEXT_PROPS) {
          const v = cs.getPropertyValue(prop).trim();
          if (!v || v === INITIAL[prop]) continue;
          if (tag !== 'text' && parentCs && v === parentCs.getPropertyValue(prop).trim()) continue;
          c.setAttribute(prop === 'text-decoration-line' ? 'text-decoration' : prop, prop === 'font-weight' ? String(Math.round(Number(v) || 400)) : v.replace(/px$/, ''));
        }
      }
      if (tag === 'linearGradient' || tag === 'radialGradient') features.add('gradients');
      if (tag === 'pattern') features.add('patterns');
      if (tag === 'mask') features.add('masks');
      if (tag === 'clipPath') features.add('clip paths');
      if (tag === 'filter') features.add('filters');
      if (tag === 'text') features.add('text');
      if (tag === 'image') {
        const href = s.getAttribute('href') || s.getAttributeNS(XLINK, 'href') || '';
        if (href && !href.startsWith('data:')) {
          const abs = new URL(href, document.baseURI).toString();
          const data = await fetchAsDataUri(abs);
          if (data) c.setAttribute('href', data);
          else remove.push(c);
        }
        c.removeAttributeNS(XLINK, 'href');
        pictures += 1;
        features.add('pictures');
      }
      // Styling-only and unsafe attributes.
      for (const a of Array.prototype.slice.call(c.attributes)) {
        const n = a.name.toLowerCase();
        if (n === 'class' || n === 'style' || n.startsWith('on') || (n.startsWith('data-') && n !== 'data-od-t') || n === 'aria-hidden' || n === 'tabindex' || n === 'focusable') c.removeAttribute(a.name);
        else if ((n === 'href' || n === 'xlink:href') && !/^(#|data:image\/)/.test(a.value)) c.removeAttribute(a.name);
      }
      if (opts.nameGroups && (tag === 'g' || tag === 'svg') && s !== source) {
        const label = s.getAttribute('data-od-id') || s.getAttribute('data-od-name') || s.getAttribute('aria-label');
        if (label && !c.getAttribute('id')) c.setAttribute('data-od-label', label);
      }
    }
    for (const r of remove) r.remove();

    // Unique ids, references rewritten.
    const ids = new Map<string, string>();
    for (const el of Array.prototype.slice.call(clone.querySelectorAll('[id]'))) {
      const id = el.getAttribute('id');
      if (id.startsWith(opts.idPrefix)) continue;
      ids.set(id, prefix + id);
      el.setAttribute('id', prefix + id);
    }
    if (ids.size) {
      for (const el of [clone, ...Array.prototype.slice.call(clone.querySelectorAll('*'))]) {
        for (const a of Array.prototype.slice.call(el.attributes)) {
          let v = a.value;
          if (a.name === 'href' || a.name === 'xlink:href') {
            if (v.startsWith('#') && ids.has(v.slice(1))) el.setAttribute(a.name, `#${ids.get(v.slice(1))}`);
            continue;
          }
          if (v.indexOf('url(#') >= 0) {
            v = v.replace(/url\(#([^)]+)\)/g, (m: string, id: string) => (ids.has(id) ? `url(#${ids.get(id)})` : m));
            el.setAttribute(a.name, v);
          }
        }
      }
    }
    // Layer names for Figma: unique ids from the labels.
    const used = new Set<string>(Array.prototype.map.call(clone.querySelectorAll('[id]'), (e: any) => e.getAttribute('id')) as string[]);
    for (const el of Array.prototype.slice.call(clone.querySelectorAll('[data-od-label]'))) {
      let base = String(el.getAttribute('data-od-label')).replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'group';
      if (/^[0-9-]/.test(base)) base = `g-${base}`;
      let id = base;
      for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
      used.add(id);
      el.setAttribute('id', id);
      el.removeAttribute('data-od-label');
    }

    // The root: size, viewBox, namespace, title.
    const vb = source.getAttribute && source.getAttribute('viewBox');
    clone.setAttribute('xmlns', SVGNS);
    if (!vb) clone.setAttribute('viewBox', `0 0 ${Math.round(width * 100) / 100} ${Math.round(height * 100) / 100}`);
    clone.setAttribute('width', String(Math.round(width * 100) / 100));
    clone.setAttribute('height', String(Math.round(height * 100) / 100));
    for (const a of ['x', 'y', 'role', 'aria-label', 'aria-labelledby', 'aria-describedby', 'preserveAspectRatio'].filter((n) => n !== 'preserveAspectRatio' || !vb)) clone.removeAttribute(a);
    for (const t of Array.prototype.slice.call(clone.querySelectorAll(':scope > title'))) t.remove();
    const tEl = document.createElementNS(SVGNS, 'title');
    tEl.textContent = title;
    clone.insertBefore(tEl, clone.firstChild);

    // currentColor: a one-colour part in the root's text colour keeps following it.
    if (opts.keepCurrentColor && colours.size === 1) {
      const root = toHex(window.getComputedStyle(source).color);
      const only = Array.from(colours)[0];
      if (root && root[0] === only) {
        for (const el of [clone, ...Array.prototype.slice.call(clone.querySelectorAll('*'))]) {
          for (const p of ['fill', 'stroke', 'stop-color']) if (el.getAttribute(p) === only) el.setAttribute(p, 'currentColor');
        }
      }
    }

    // Measure characters for outlining, on the clone at its own size.
    host.appendChild(clone);
    const texts: SvgCharRun[] = [];
    const textEls = Array.prototype.slice.call(clone.querySelectorAll('text'));
    textEls.forEach((t: any, index: number) => {
      t.setAttribute('data-od-t', String(index));
      const run: SvgCharRun = { index, chars: [] };
      let n = 0;
      try {
        n = t.getNumberOfChars();
      } catch {
        n = 0;
      }
      // Map character index → the element holding it, for per-run fonts.
      const owners: any[] = [];
      const walker = document.createTreeWalker(t, 4);
      let node = walker.nextNode();
      while (node) {
        for (let k = 0; k < node.textContent.length; k++) owners.push(node.parentElement);
        node = walker.nextNode();
      }
      const text = t.textContent;
      for (let i = 0; i < n && i < text.length; i++) {
        const ch = text[i];
        if (!ch.trim()) continue;
        try {
          const p = t.getStartPositionOfChar(i);
          const ocs = window.getComputedStyle(owners[i] || t);
          const fillValue = ocs.fill;
          const fillHex = /^url\(/.test(fillValue) ? (/url\(["']?#([^"')]+)/.exec(fillValue) ? `url(#${(/url\(["']?#([^"')]+)/.exec(fillValue) as any)[1]})` : '#000000') : fillValue === 'none' ? 'none' : (toHex(fillValue) || ['#000000'])[0];
          run.chars.push({ ch, x: p.x, y: p.y, rotate: t.getRotationOfChar(i) || 0, family: ocs.fontFamily, weight: Number(ocs.fontWeight) || 400, style: ocs.fontStyle, size: parseFloat(ocs.fontSize) || 16, fill: fillHex });
        } catch {
          // a character the browser didn't lay out (hidden by a textPath end)
        }
      }
      texts.push(run);
    });
    const markup = new XMLSerializer().serializeToString(clone);
    clone.remove();
    return { ok: true, name, title, svg: markup, width, height, texts, pictures, features: Array.from(features), colours: Array.from(colours) };
  };

  // An HTML drawing (a diagram): boxes as rects, text lines as <text>, inline SVG nested in place.
  const serializeHtml = (root: any): { svg: any; width: number; height: number } => {
    const full = root.getBoundingClientRect();
    // Crop to what is drawn (a diagram root is usually as wide as the page), with a margin.
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    const grow = (r: any) => {
      if (!r || r.width <= 0 || r.height <= 0) return;
      minX = Math.min(minX, r.left);
      minY = Math.min(minY, r.top);
      maxX = Math.max(maxX, r.right);
      maxY = Math.max(maxY, r.bottom);
    };
    Array.prototype.forEach.call(root.querySelectorAll('*'), (d: any) => {
      const cs0 = window.getComputedStyle(d);
      if (cs0.display === 'none' || cs0.visibility === 'hidden') return;
      if (d.namespaceURI === SVGNS && d.localName !== 'svg') {
        // Connector layers span the whole diagram: measure their shapes, not the layer.
        if (typeof d.getBBox === 'function' && !d.closest('defs, marker')) grow(d.getBoundingClientRect());
        return;
      }
      if (d.namespaceURI === SVGNS && d.localName === 'svg' && d.hasAttribute('data-od-generated')) return;
      const hasPaint = cs0.backgroundColor !== 'rgba(0, 0, 0, 0)' || (parseFloat(cs0.borderTopWidth) || 0) > 0 || Array.prototype.some.call(d.childNodes, (c: any) => c.nodeType === 3 && c.textContent.trim());
      if (hasPaint || d.namespaceURI === SVGNS) grow(d.getBoundingClientRect());
    });
    const margin = 24;
    const box = Number.isFinite(minX)
      ? { left: Math.max(full.left, minX - margin), top: Math.max(full.top, minY - margin), width: 0, height: 0 }
      : { left: full.left, top: full.top, width: full.width, height: full.height };
    if (Number.isFinite(minX)) {
      box.width = Math.min(full.right, maxX + margin) - box.left;
      box.height = Math.min(full.bottom, maxY + margin) - box.top;
    }
    const svg = document.createElementNS(SVGNS, 'svg');
    const shift = (x: number, y: number) => [Math.round((x - box.left) * 100) / 100, Math.round((y - box.top) * 100) / 100];
    const metrics = (cs: any) => {
      if (!ctx) return { ascent: parseFloat(cs.fontSize) * 0.8, descent: parseFloat(cs.fontSize) * 0.2 };
      ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const m = ctx.measureText('Hg');
      return { ascent: m.fontBoundingBoxAscent || parseFloat(cs.fontSize) * 0.8, descent: m.fontBoundingBoxDescent || parseFloat(cs.fontSize) * 0.2 };
    };
    const visit = (el: any) => {
      if (el.nodeType !== 1) return;
      const cs = window.getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') return;
      if (el.namespaceURI === SVGNS && el.localName === 'svg') {
        const r = el.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) return;
        const nested = el.cloneNode(true);
        const [x, y] = shift(r.left, r.top);
        nested.setAttribute('x', String(x));
        nested.setAttribute('y', String(y));
        nested.setAttribute('width', String(r.width));
        nested.setAttribute('height', String(r.height));
        nested.setAttribute('data-od-nested', String(nestedSources.length));
        nestedSources.push(el);
        svg.appendChild(nested);
        return;
      }
      const r = el.getBoundingClientRect();
      const bg = cs.backgroundColor;
      const bw = parseFloat(cs.borderTopWidth) || 0;
      const hasBg = bg && !/rgba\(0, 0, 0, 0\)|transparent/.test(bg);
      const hasBorder = bw > 0 && cs.borderTopStyle !== 'none';
      if ((hasBg || hasBorder) && r.width > 0 && r.height > 0 && el !== root) {
        const rect = document.createElementNS(SVGNS, 'rect');
        const [x, y] = shift(r.left + bw / 2, r.top + bw / 2);
        rect.setAttribute('x', String(x));
        rect.setAttribute('y', String(y));
        rect.setAttribute('width', String(Math.max(0, r.width - bw)));
        rect.setAttribute('height', String(Math.max(0, r.height - bw)));
        const rad = parseFloat(cs.borderTopLeftRadius) || 0;
        if (rad) rect.setAttribute('rx', String(Math.min(rad, r.width / 2, r.height / 2)));
        rect.setAttribute('style', `fill:${hasBg ? bg : 'none'};stroke:${hasBorder ? cs.borderTopColor : 'none'};stroke-width:${bw}px${cs.borderTopStyle === 'dashed' ? `;stroke-dasharray:${bw * 4} ${bw * 3}` : ''}`);
        svg.appendChild(rect);
      }
      if (el.tagName === 'IMG' || el.tagName === 'VIDEO' || el.tagName === 'CANVAS') {
        skipped.push(el.tagName.toLowerCase());
        return;
      }
      for (const child of Array.prototype.slice.call(el.childNodes)) {
        if (child.nodeType === 3 && child.textContent.trim()) {
          const range = document.createRange();
          range.selectNodeContents(child);
          const rects = Array.prototype.slice.call(range.getClientRects()).filter((q: any) => q.width > 0);
          if (!rects.length) continue;
          // Split the text node into its rendered lines by character position.
          const textValue = child.textContent;
          const lines: Array<{ text: string; rect: any }> = [];
          let current = '';
          let lineTop: number | undefined;
          let lineRect: any;
          for (let i = 0; i < textValue.length; i++) {
            range.setStart(child, i);
            range.setEnd(child, i + 1);
            const cr = range.getClientRects()[0];
            if (!cr) {
              current += textValue[i];
              continue;
            }
            if (lineTop === undefined || Math.abs(cr.top - lineTop) > cr.height / 2) {
              if (current.trim()) lines.push({ text: current, rect: lineRect });
              current = textValue[i];
              lineTop = cr.top;
              lineRect = { left: cr.left, top: cr.top, height: cr.height };
            } else current += textValue[i];
          }
          if (current.trim()) lines.push({ text: current, rect: lineRect });
          const m = metrics(cs);
          for (const line of lines) {
            const t = document.createElementNS(SVGNS, 'text');
            const lead = line.text.length - line.text.replace(/^\s+/, '').length;
            const [x, y] = shift(line.rect.left, line.rect.top + (line.rect.height - (m.ascent + m.descent)) / 2 + m.ascent);
            t.setAttribute('x', String(x));
            t.setAttribute('y', String(y));
            t.setAttribute('style', `fill:${cs.color};font-family:${cs.fontFamily.replace(/"/g, "'")};font-size:${cs.fontSize};font-weight:${cs.fontWeight};font-style:${cs.fontStyle};letter-spacing:${cs.letterSpacing}`);
            t.textContent = line.text.slice(lead).replace(/\s+$/, '').replace(/\s+/g, ' ');
            svg.appendChild(t);
          }
        } else if (child.nodeType === 1) visit(child);
      }
    };
    const nestedSources: any[] = [];
    const skipped: string[] = [];
    visit(root);
    (svg as any).__nested = nestedSources;
    (svg as any).__skipped = skipped;
    const rootBg = window.getComputedStyle(root).backgroundColor;
    if (rootBg && !/rgba\(0, 0, 0, 0\)|transparent/.test(rootBg)) {
      const bgRect = document.createElementNS(SVGNS, 'rect');
      bgRect.setAttribute('width', String(box.width));
      bgRect.setAttribute('height', String(box.height));
      bgRect.setAttribute('style', `fill:${rootBg}`);
      svg.insertBefore(bgRect, svg.firstChild);
    }
    return { svg, width: box.width, height: box.height };
  };

  const parts: SvgPart[] = [];
  const found: Array<{ name: string; selector: string }> = [];
  const allSvgs = document.body ? topSvgs(document.body) : [];
  allSvgs.forEach((s: any, i: number) => {
    if (!isVisible(s) || s.closest('[data-od-diagram]')) return;
    const holder = s.parentElement && s.parentElement !== document.body && !otherContent(s.parentElement, s) ? s.parentElement : s;
    found.push({ name: nameOf(holder, i), selector: cssPath(holder) });
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-od-diagram]'), (d: any, i: number) => found.push({ name: nameOf(d, i), selector: cssPath(d) }));

  let targets: any[] = [];
  if (opts.root) targets = document.documentElement && document.documentElement.namespaceURI === SVGNS ? [document.documentElement] : [];
  else if (opts.diagram) targets = Array.prototype.slice.call(document.querySelectorAll('[data-od-diagram]'));
  else if (opts.selector) targets = Array.prototype.slice.call(document.querySelectorAll(opts.selector));

  for (let i = 0; i < targets.length; i++) {
    const el = targets[i];
    const name = nameOf(el, i);
    if (el !== document.documentElement && !isVisible(el)) {
      parts.push({ ok: false, name, reason: 'hidden', detail: 'it is hidden on the page' });
      continue;
    }
    if (el.hasAttribute && el.hasAttribute('data-od-diagram')) {
      const drawn = serializeHtml(el);
      const nested: any[] = (drawn.svg as any).__nested;
      // Nested inline SVGs get their paint from their sources: finish each against its source first.
      const nestedClones = Array.prototype.slice.call(drawn.svg.querySelectorAll('[data-od-nested]'));
      for (const nc of nestedClones) {
        const src = nested[Number(nc.getAttribute('data-od-nested'))];
        const fresh = src.cloneNode(true);
        const done = await finish(src, fresh, i * 100 + Number(nc.getAttribute('data-od-nested')), Number(nc.getAttribute('width')), Number(nc.getAttribute('height')), '', name);
        if (!done.ok) continue;
        const tmp = new DOMParser().parseFromString(done.svg, 'image/svg+xml').documentElement;
        for (const a of ['x', 'y']) tmp.setAttribute(a, nc.getAttribute(a));
        tmp.removeAttribute('xmlns');
        const ttl = tmp.querySelector(':scope > title');
        if (ttl) ttl.remove();
        nc.replaceWith(document.importNode(tmp, true));
      }
      host.appendChild(drawn.svg);
      const part = await finish(drawn.svg, drawn.svg.cloneNode(true), i, drawn.width, drawn.height, titleOf(el, null) || name, name);
      drawn.svg.remove();
      const skipped: string[] = (drawn.svg as any).__skipped;
      if (part.ok && skipped.length) part.features.push(`skipped ${skipped.length} picture${skipped.length === 1 ? '' : 's'}`);
      parts.push(part);
      continue;
    }
    let svg: any;
    if (el.namespaceURI === SVGNS && el.localName === 'svg') svg = el;
    else {
      const inner = topSvgs(el).filter(isVisible);
      if (inner.length !== 1) {
        parts.push({ ok: false, name, reason: 'not-a-drawing', detail: inner.length === 0 ? 'it holds no SVG drawing' : `it holds ${inner.length} separate SVG drawings` });
        continue;
      }
      const other = otherContent(el, inner[0]);
      if (other) {
        parts.push({ ok: false, name, reason: 'not-a-drawing', detail: `it holds ${other} outside the SVG` });
        continue;
      }
      svg = inner[0];
    }
    const r = svg.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) {
      parts.push({ ok: false, name, reason: 'empty', detail: 'it has no size on the page' });
      continue;
    }
    parts.push(await finish(svg, svg.cloneNode(true), i, r.width, r.height, titleOf(el, svg) || name, name));
  }

  // @font-face sources the page declared, for outlining.
  const fonts: SvgFontFace[] = [];
  const visitRules = (rules: any) => {
    for (const rule of Array.prototype.slice.call(rules || [])) {
      if (rule.type === 5 || rule.constructor.name === 'CSSFontFaceRule') {
        const st = rule.style;
        const family = (st.getPropertyValue('font-family') || '').replace(/^['"]|['"]$/g, '').trim();
        const src = st.getPropertyValue('src') || '';
        const urls: string[] = [];
        src.replace(/url\(\s*["']?([^"')]+)["']?\s*\)/g, (_m: string, u: string) => {
          urls.push(u);
          return '';
        });
        const base = rule.parentStyleSheet && rule.parentStyleSheet.href ? rule.parentStyleSheet.href : document.baseURI;
        for (const u of urls) {
          try {
            fonts.push({ family, weight: st.getPropertyValue('font-weight') || '400', style: st.getPropertyValue('font-style') || 'normal', url: new URL(u, base).toString() });
          } catch {
            // unparseable URL
          }
        }
      } else if (rule.cssRules) visitRules(rule.cssRules);
    }
  };
  for (const sheet of Array.prototype.slice.call(document.styleSheets)) {
    try {
      visitRules(sheet.cssRules);
    } catch {
      // cross-origin sheet without CORS: its fonts can't be listed
    }
  }
  host.remove();
  return { parts, fonts, matched: targets.length, found };
}

/** Fetch a URL from inside the page (the browser's cache, proxy and CORS), as base64. */
export async function fetchBase64(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const buf = new Uint8Array(await res.arrayBuffer());
    let bin = '';
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, Array.prototype.slice.call(buf.subarray(i, i + 0x8000)));
    return btoa(bin);
  } catch {
    return null;
  }
}

/** Fetch text from inside the page. */
export async function fetchText(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    return res.ok ? await res.text() : null;
  } catch {
    return null;
  }
}

declare const fetch: any;
declare const FileReader: any;
declare const XMLSerializer: any;
declare const DOMParser: any;
declare const btoa: any;
