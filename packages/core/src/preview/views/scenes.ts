// Mockup scenes (openspec add-design-views): the design placed into a
// picture. The bundled scenes are drawn by the kit as SVG, so they carry no
// third-party licence; the person's own photos come in as OwnMockup. Each
// scene is laid out for the design's aspect, so the design is never
// stretched. Browser-safe: the previews and export capture both use it.
import { quadMatrix3d } from './quad';
import type { DesignFacts, OwnMockup, SceneSpec } from './types';

type Pt = [number, number];

interface BuiltInScene {
  id: string;
  label: string;
  /** Whether the scene suits a design. */
  fits(facts: DesignFacts, size: { width: number; height: number }): boolean;
  build(size: { width: number; height: number }): Omit<SceneSpec, 'transform' | 'id' | 'label'>;
}

/** The design's size as a mockup draws it: one card, or the page at a desktop viewport. */
export function mockupDesignSize(facts: DesignFacts): { width: number; height: number } {
  if (facts.card) return { width: facts.card.width, height: facts.card.height };
  if (facts.device === 'iphone') return { width: 390, height: 844 };
  if (facts.device === 'android') return { width: 412, height: 915 };
  if (facts.channel === 'deck') return { width: 1920, height: 1080 };
  return { width: 1440, height: 900 };
}

/** The largest rect of the design's aspect inside a box, centred on (cx, cy). */
function fitRect(size: { width: number; height: number }, boxW: number, boxH: number, cx: number, cy: number): { x: number; y: number; w: number; h: number } {
  const s = Math.min(boxW / size.width, boxH / size.height);
  const w = size.width * s;
  const h = size.height * s;
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}

const rectCorners = (r: { x: number; y: number; w: number; h: number }): Pt[] => [
  [r.x, r.y],
  [r.x + r.w, r.y],
  [r.x + r.w, r.y + r.h],
  [r.x, r.y + r.h],
];

const r1 = (n: number): number => Math.round(n * 10) / 10;
const pts = (c: Pt[]): string => c.map(([x, y]) => `${r1(x)},${r1(y)}`).join(' ');

/** A rectangle tilted back on a table: rotate about x, then z, then a perspective projection. */
function tiltedCorners(w: number, h: number, cx: number, cy: number, tiltDeg: number, turnDeg: number, distance: number): Pt[] {
  const t = (tiltDeg * Math.PI) / 180;
  const z = (turnDeg * Math.PI) / 180;
  return [
    [-w / 2, -h / 2],
    [w / 2, -h / 2],
    [w / 2, h / 2],
    [-w / 2, h / 2],
  ].map(([x, y]) => {
    const xr = x * Math.cos(z) - y * Math.sin(z);
    const yr = x * Math.sin(z) + y * Math.cos(z);
    const y3 = yr * Math.cos(t);
    const z3 = yr * Math.sin(t);
    const k = distance / (distance + z3);
    return [cx + xr * k, cy + y3 * k] as Pt;
  });
}

const svg = (w: number, h: number, body: string): string => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;

const BUILT_IN: BuiltInScene[] = [
  {
    id: 'poster-wall',
    label: 'Poster on a wall',
    fits: (f) => f.channel === 'print' || f.channel === 'screen-card',
    build(size) {
      const W = 1600;
      const H = 1200;
      const r = fitRect(size, 900, 780, 800, 500);
      const pad = 14;
      const body =
        `<defs><linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ece7df"/><stop offset="1" stop-color="#dcd4c8"/></linearGradient>` +
        `<linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b59a78"/><stop offset="1" stop-color="#9c815f"/></linearGradient>` +
        `<filter id="s" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="18"/></filter></defs>` +
        `<rect width="${W}" height="${H}" fill="url(#w)"/><rect y="1040" width="${W}" height="160" fill="url(#f)"/><rect y="1028" width="${W}" height="14" fill="#f4f1ec"/>` +
        `<rect x="${r1(r.x - pad + 10)}" y="${r1(r.y - pad + 26)}" width="${r1(r.w + pad * 2)}" height="${r1(r.h + pad * 2)}" fill="rgba(40,30,20,.35)" filter="url(#s)"/>` +
        `<rect x="${r1(r.x - pad)}" y="${r1(r.y - pad)}" width="${r1(r.w + pad * 2)}" height="${r1(r.h + pad * 2)}" fill="#1d1d1f"/>`;
      return {
        width: W,
        height: H,
        background: { svg: svg(W, H, body) },
        corners: rectCorners(r),
        overlaySvg: svg(W, H, `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><polygon points="${pts(rectCorners(r))}" fill="url(#g)"/>`),
      };
    },
  },
  {
    id: 'framed-print',
    label: 'Framed print',
    fits: (f) => f.channel === 'print' || f.channel === 'screen-card' || f.channel === 'social',
    build(size) {
      const W = 1400;
      const H = 1400;
      const r = fitRect(size, 720, 860, 700, 690);
      const mat = 70;
      const frame = 34;
      const body =
        `<defs><radialGradient id="w" cx=".5" cy=".35" r=".8"><stop offset="0" stop-color="#f3f1ee"/><stop offset="1" stop-color="#d9d5cf"/></radialGradient>` +
        `<filter id="s" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="14"/></filter></defs>` +
        `<rect width="${W}" height="${H}" fill="url(#w)"/>` +
        `<rect x="${r1(r.x - mat - frame + 8)}" y="${r1(r.y - mat - frame + 22)}" width="${r1(r.w + 2 * (mat + frame))}" height="${r1(r.h + 2 * (mat + frame))}" fill="rgba(0,0,0,.3)" filter="url(#s)"/>` +
        `<rect x="${r1(r.x - mat - frame)}" y="${r1(r.y - mat - frame)}" width="${r1(r.w + 2 * (mat + frame))}" height="${r1(r.h + 2 * (mat + frame))}" fill="#6b4f36"/>` +
        `<rect x="${r1(r.x - mat - frame + 6)}" y="${r1(r.y - mat - frame + 6)}" width="${r1(r.w + 2 * (mat + frame) - 12)}" height="${r1(r.h + 2 * (mat + frame) - 12)}" fill="none" stroke="#8a6a4c" stroke-width="4"/>` +
        `<rect x="${r1(r.x - mat)}" y="${r1(r.y - mat)}" width="${r1(r.w + 2 * mat)}" height="${r1(r.h + 2 * mat)}" fill="#fbfaf7"/>` +
        `<rect x="${r1(r.x - 3)}" y="${r1(r.y - 3)}" width="${r1(r.w + 6)}" height="${r1(r.h + 6)}" fill="#e6e2da"/>`;
      return { width: W, height: H, background: { svg: svg(W, H, body) }, corners: rectCorners(r) };
    },
  },
  {
    id: 'flyer-desk',
    label: 'Flyer on a desk',
    fits: (f) => f.channel === 'print',
    build(size) {
      const W = 1600;
      const H = 1100;
      const r = fitRect(size, 620, 820, 0, 0);
      const corners = tiltedCorners(r.w, r.h, 760, 560, 38, -7, 1900);
      const shadow = corners.map(([x, y]) => [x + 14, y + 22] as Pt);
      let grain = '';
      for (let i = 0; i < 14; i++) grain += `<path d="M0 ${40 + i * 80} C 400 ${20 + i * 80}, 1100 ${70 + i * 80}, 1600 ${35 + i * 80}" stroke="#7a5a3c" stroke-opacity=".12" stroke-width="3" fill="none"/>`;
      const body =
        `<defs><linearGradient id="d" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a67c55"/><stop offset="1" stop-color="#8a6442"/></linearGradient>` +
        `<filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="12"/></filter></defs>` +
        `<rect width="${W}" height="${H}" fill="url(#d)"/>${grain}` +
        `<circle cx="1330" cy="250" r="120" fill="#f4f1ea"/><circle cx="1330" cy="250" r="92" fill="#5b3a22"/><circle cx="1330" cy="250" r="120" fill="none" stroke="#ddd6c9" stroke-width="10"/>` +
        `<rect x="1180" y="700" width="300" height="18" rx="9" fill="#222" transform="rotate(-24 1330 709)"/>` +
        `<polygon points="${pts(shadow)}" fill="rgba(30,18,8,.45)" filter="url(#s)"/>`;
      return {
        width: W,
        height: H,
        background: { svg: svg(W, H, body) },
        corners,
        overlaySvg: svg(W, H, `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".08"/><stop offset=".6" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity=".1"/></linearGradient></defs><polygon points="${pts(corners)}" fill="url(#g)"/>`),
      };
    },
  },
  {
    id: 'phone',
    label: 'On a phone',
    fits: (f, s) => (f.channel === 'social' || f.channel === 'screen-card' || f.device === 'iphone' || f.device === 'android') && s.height >= s.width * 0.9,
    build(size) {
      const W = 1200;
      const H = 1400;
      const body = { x: 390, y: 150, w: 420, h: 880 };
      const screen = { x: body.x + 18, y: body.y + 18, w: body.w - 36, h: body.h - 36 };
      const r = fitRect(size, screen.w, screen.h, screen.x + screen.w / 2, screen.y + screen.h / 2);
      const bg =
        `<defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e9ecf2"/><stop offset="1" stop-color="#cfd5df"/></linearGradient>` +
        `<filter id="s" x="-30%" y="-20%" width="160%" height="150%"><feGaussianBlur stdDeviation="22"/></filter></defs>` +
        `<rect width="${W}" height="${H}" fill="url(#b)"/>` +
        `<rect x="${body.x + 20}" y="${body.y + 40}" width="${body.w}" height="${body.h}" rx="64" fill="rgba(20,30,50,.35)" filter="url(#s)"/>` +
        `<rect x="${body.x}" y="${body.y}" width="${body.w}" height="${body.h}" rx="62" fill="#16171a"/>` +
        `<rect x="${screen.x}" y="${screen.y}" width="${screen.w}" height="${screen.h}" rx="46" fill="#000"/>`;
      const island = `<rect x="${W / 2 - 52}" y="${screen.y + 12}" width="104" height="30" rx="15" fill="#000"/>`;
      return { width: W, height: H, background: { svg: svg(W, H, bg) }, corners: rectCorners(r), overlaySvg: svg(W, H, island) };
    },
  },
  {
    id: 'laptop',
    label: 'On a laptop',
    fits: (f, s) => f.channel === 'page' || f.channel === 'deck' || f.device === 'desktop-app' || ((f.channel === 'social' || f.channel === 'screen-card') && s.width > s.height * 1.1),
    build(size) {
      const W = 1600;
      const H = 1100;
      const lid = { x: 300, y: 150, w: 1000, h: 650 };
      const screen = { x: lid.x + 26, y: lid.y + 26, w: lid.w - 52, h: lid.h - 60 };
      const r = fitRect(size, screen.w, screen.h, screen.x + screen.w / 2, screen.y + screen.h / 2);
      const bg =
        `<defs><linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef0f3"/><stop offset="1" stop-color="#d6dae0"/></linearGradient>` +
        `<linearGradient id="m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9ccd2"/><stop offset="1" stop-color="#9ea3ab"/></linearGradient>` +
        `<filter id="s" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="16"/></filter></defs>` +
        `<rect width="${W}" height="${H}" fill="url(#b)"/>` +
        `<ellipse cx="800" cy="860" rx="640" ry="34" fill="rgba(20,30,50,.3)" filter="url(#s)"/>` +
        `<rect x="${lid.x}" y="${lid.y}" width="${lid.w}" height="${lid.h}" rx="24" fill="#1b1c1f"/>` +
        `<rect x="${screen.x}" y="${screen.y}" width="${screen.w}" height="${screen.h}" fill="#000"/>` +
        `<path d="M${lid.x - 120} ${lid.y + lid.h} H${lid.x + lid.w + 120} L${lid.x + lid.w + 90} ${lid.y + lid.h + 34} H${lid.x - 90} Z" fill="url(#m)"/>` +
        `<rect x="${W / 2 - 80}" y="${lid.y + lid.h}" width="160" height="10" rx="5" fill="#8b9098"/>`;
      return { width: W, height: H, background: { svg: svg(W, H, bg) }, corners: rectCorners(r) };
    },
  },
];

/** The bundled scene ids, in menu order. */
export const SCENE_IDS: readonly string[] = BUILT_IN.map((s) => s.id);

/** The mockup views a design offers: bundled scenes that suit it, then the person's own photos. */
export function mockupOptions(facts: DesignFacts): { id: string; label: string }[] {
  const size = mockupDesignSize(facts);
  return [
    ...BUILT_IN.filter((s) => s.fits(facts, size)).map((s) => ({ id: `mockup:${s.id}`, label: s.label })),
    ...(facts.ownMockups ?? []).map((m) => ({ id: `mockup:own:${m.id}`, label: m.label })),
  ];
}

/** The scene for a `mockup:<id>` view, laid out for this design; undefined when it doesn't exist or doesn't suit the design. */
export function buildScene(view: string, facts: DesignFacts): SceneSpec | undefined {
  const size = mockupDesignSize(facts);
  if (view.startsWith('mockup:own:')) {
    const own = (facts.ownMockups ?? []).find((m) => `mockup:own:${m.id}` === view);
    return own ? ownScene(own, size) : undefined;
  }
  const scene = BUILT_IN.find((s) => `mockup:${s.id}` === view);
  if (!scene || !scene.fits(facts, size)) return undefined;
  const built = scene.build(size);
  const transform = quadMatrix3d(size.width, size.height, built.corners);
  if (!transform) return undefined;
  return { id: scene.id, label: scene.label, transform, ...built };
}

/** A scene from the person's own photo: the design is stretched to their corners, as they marked them. */
export function ownScene(own: OwnMockup, size: { width: number; height: number }): SceneSpec | undefined {
  const transform = quadMatrix3d(size.width, size.height, own.corners);
  if (!transform) return undefined;
  return { id: `own:${own.id}`, label: own.label, width: own.width, height: own.height, background: { image: own.image }, corners: own.corners, transform };
}

/** Checks an own-mockup record from views/mockups/<id>.json; returns the reason it's unusable, or undefined. */
export function ownMockupProblem(m: Partial<OwnMockup>): string | undefined {
  if (!m.image || typeof m.image !== 'string') return 'needs an "image" (a file beside the JSON)';
  if (!(Number(m.width) > 0 && Number(m.height) > 0)) return 'needs the image\'s "width" and "height" in px';
  if (!Array.isArray(m.corners) || m.corners.length !== 4 || !m.corners.every((c) => Array.isArray(c) && c.length === 2 && c.every((n) => Number.isFinite(n)))) {
    return 'needs "corners": four [x, y] points, clockwise from top left';
  }
  if (m.corners.some(([x, y]) => x < 0 || y < 0 || x > Number(m.width) || y > Number(m.height))) return 'has a corner outside the image';
  if (!quadMatrix3d(100, 100, m.corners as [number, number][])) return 'has corners that don\'t make a surface (three in a line?)';
  return undefined;
}
