// What a page of the gallery offers to share (openspec add-share-dialog-and-slide-view): the
// link, the words and the designs, as data for the dialog in gallery/share.js. That one script
// makes every picture. The build runs it in its own browser for the link previews, which social
// sites fetch; a visitor's browser runs it for the pictures of a post.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as QRCode from 'qrcode';
import type { DesignType } from './galleryDesigns';
import { esc } from './galleryPublic';

const HERE = path.join(__dirname, 'gallery');

/** share.js as the site serves it, with the apps' icons in place. */
export function shareScript(): string {
  const icons = readFileSync(path.join(HERE, 'icons.json'), 'utf8').trim();
  return readFileSync(path.join(HERE, 'share.js'), 'utf8').replace('/*ICONS*/ {}', () => icons);
}

/** Addresses are relative to the page, except `url`. */
export interface ShareData {
  /** The dialog's heading. */
  heading: string;
  url: string;
  /** The address as people read it, without https://. */
  address: string;
  title: string;
  /** The line under the title on a picture. */
  line: string;
  /** Whose letter stands in for a photo. */
  name: string;
  photo?: string;
  /** The creator to credit; the kit's own designs have none. */
  by?: string;
  /** What it is, in a few words, for the start of a post. */
  about: string;
  credit: string;
  tags: string[];
  zh: { about: string; credit: string; tags: string[]; scan: string };
  /** The start of the names of saved files. */
  file: string;
  /** The designs to picture, in order; `a` is width divided by height. */
  pages: Array<{ src: string; a: number }>;
  /** Several designs, not the pages of one. */
  many?: boolean;
  /** The picture shows a web page, so it is drawn in a window. */
  window?: boolean;
  film?: string;
  qr?: { size: number; path: string };
  /** This page is the slide view, so a link can open at a slide. */
  slides?: boolean;
}

/** How a post names each type, in English and Chinese, and the tag people search it by. */
const WORDS: Readonly<Record<DesignType, { en: string; tag: string; zh: string }>> = {
  slides: { en: 'a presentation', tag: 'presentationdesign', zh: '演示文稿设计' },
  poster: { en: 'a poster', tag: 'posterdesign', zh: '海报设计' },
  social: { en: 'a social post', tag: 'socialmediadesign', zh: '社交媒体设计' },
  web: { en: 'a web design', tag: 'webdesign', zh: '网页设计' },
  app: { en: 'an app design', tag: 'uidesign', zh: '界面设计' },
  card: { en: 'a print design', tag: 'printdesign', zh: '卡片设计' },
  document: { en: 'a document design', tag: 'layoutdesign', zh: '排版设计' },
  dashboard: { en: 'a dashboard', tag: 'dashboarddesign', zh: '仪表盘设计' },
  menu: { en: 'a menu', tag: 'menudesign', zh: '菜单设计' },
  motion: { en: 'a short film', tag: 'motiondesign', zh: '动画设计' },
  brand: { en: 'a brand design', tag: 'branddesign', zh: '品牌设计' },
  effect: { en: 'a visual effect', tag: 'creativecoding', zh: '视觉特效' },
};
const SCAN = '扫码查看 · Scan to open';

/** The words for one design. */
export function designWords(title: string, type: DesignType | undefined, by: string | undefined): Pick<ShareData, 'about' | 'credit' | 'tags' | 'zh'> {
  const w = WORDS[type ?? 'document'];
  return {
    about: by ? `“${title}”, ${w.en} by ${by}` : `“${title}”, ${w.en} from the Feima Design gallery`,
    credit: by ? `Free to remix, with credit to ${by}.` : 'Free to remix with Feima Design.',
    tags: ['design', w.tag, 'graphicdesign'],
    zh: { about: by ? `《${title}》，${by} 的${w.zh}` : `《${title}》，来自 Feima Design 作品库的${w.zh}`, credit: by ? '可以自由改编，请注明作者。' : '可以免费改编。', tags: ['设计', w.zh, '设计灵感'], scan: SCAN },
  };
}

/** The words for a creator's page, or for one of their collections. */
export function creatorWords(name: string, count: number, collection?: string): Pick<ShareData, 'about' | 'credit' | 'tags' | 'zh'> {
  const n = `${count} ${count === 1 ? 'design' : 'designs'}`;
  return {
    about: collection ? `“${collection}”, a collection of ${n} by ${name}` : `${n} by ${name}`,
    credit: `Free to remix, with credit to ${name}.`,
    tags: ['design', 'designportfolio', 'graphicdesign'],
    zh: { about: collection ? `「${collection}」，${name} 的作品集，共 ${count} 件` : `${name} 的 ${count} 件设计作品`, credit: '可以自由改编，请注明作者。', tags: ['设计', '作品集', '设计灵感'], scan: SCAN },
  };
}

/** A QR code as one path on a grid of `size` units, with the empty border scanners need. */
export function qrPath(text: string): { size: number; path: string } {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: 'M' });
  const margin = 4;
  let d = '';
  for (let y = 0; y < modules.size; y++) {
    for (let x = 0; x < modules.size; x++) {
      if (!modules.get(y, x)) continue;
      const from = x;
      while (x + 1 < modules.size && modules.get(y, x + 1)) x++;
      d += `M${from + margin} ${y + margin}h${x - from + 1}v1H${from + margin}z`;
    }
  }
  return { size: modules.size + margin * 2, path: d };
}

const inScript = (value: unknown): string => JSON.stringify(value).replace(/</g, '\\u003c');

/** What the page shares, for share.js; the QR code only when the site's address is known. */
export function shareJson(data: ShareData): string {
  return `<script type="application/json" data-share>${inScript({ ...data, ...(/^https?:/.test(data.url) ? { qr: qrPath(data.url) } : {}) })}</script>`;
}

/** The page the build's browser opens to draw a link preview; `window.done` settles when it is drawn. */
export function shareCardPage(data: ShareData, size: { width: number; height: number }): string {
  const spec = { w: size.width, h: size.height, show: data.pages.slice(0, 4).map((_, i) => i), label: true };
  return `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Albert+Sans:wght@400;600;700&display=swap"><style>body{margin:0}canvas{display:block}</style></head><body><canvas id="c"></canvas><script>${shareScript().replace(/<\/script/gi, '<\\/script')}
window.done=feimaShare.draw(document.getElementById('c'),${inScript(data)},${inScript(spec)})</script></body></html>`;
}

/** The Share button of a page, and the one on a design's card. */
export const shareButton = (main = false): string => `<button type="button" class="btn ${main ? 'main' : 'secondary'}" data-share-open>Share</button>`;
export const cardShare = (href: string, id: string, title: string): string =>
  `<a class="send" href="${esc(href)}#share" data-share-open="${esc(id)}" aria-label="Share ${esc(title)}" title="Share"><svg width="18" height="18" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M7.5 7.5 12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg></a>`;

export const SHARE_CSS = `
/* The Share dialog, filled by share.js. */
.sheet.share{width:min(620px,calc(100vw - 24px));max-height:min(92dvh,900px)}
.sheet .link{display:flex;flex-wrap:wrap;gap:10px;align-items:center;padding:10px;border-radius:14px;background:var(--panel);border:1px solid var(--line)}
.sheet .link>img{width:56px;height:56px;object-fit:cover;object-position:top;border-radius:8px;flex:none}
.sheet .link>div{flex:1 1 180px;min-width:0;display:grid;gap:2px}
.sheet .link strong{color:var(--strong);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sheet .link input{width:100%;min-width:0;border:0;padding:2px 0;background:none;color:var(--muted);font:14px/1.4 var(--font);text-overflow:ellipsis}
.sheet.share .btn{min-height:44px;align-items:center}
.btn.square{padding:0;width:44px}
.scan{display:flex;flex-wrap:wrap;gap:14px;align-items:center}.scan[hidden]{display:none}
.scan svg{width:148px;height:148px;background:#fff;border-radius:10px;flex:none}
.scan p{flex:1 1 180px}
.apps{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.apps button{display:grid;justify-items:center;gap:7px;padding:12px 2px;border:0;border-radius:14px;background:none;color:var(--text);font:600 13px/1.2 var(--font);cursor:pointer;min-width:0}
.apps .dot{display:grid;place-items:center;width:50px;height:50px;border-radius:14px;color:#fff;transition:transform .15s}
.apps button:hover .dot{transform:translateY(-2px)}
.apps button:hover{background:var(--panel)}
.apps button[aria-pressed="true"]{background:var(--chip);color:var(--strong)}
@media (min-width:600px){.apps.small{grid-template-columns:repeat(8,1fr);gap:0}.apps.small button{font-size:11.5px;padding:8px 0}.apps.small .dot{width:42px;height:42px}}
.part{display:grid;gap:12px;scroll-margin:20px}.part:empty{display:none}
.part h3{margin:4px 0 0;font-size:17px;color:var(--strong)}
.part .chip{min-height:36px}
.pictures{display:flex;gap:10px;overflow-x:auto;padding:2px 2px 10px}
.pictures img,.pictures .blank{height:230px;width:auto;flex:none;border-radius:8px;background:var(--chip);box-shadow:0 0 0 1px var(--line)}
.part textarea{width:100%;font:15px/1.5 var(--font);padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--strong);resize:vertical}
.part .row:empty{display:none}
/* Share on a card, over the picture. */
.send{position:absolute;right:8px;top:8px;z-index:1;display:grid;place-items:center;width:36px;height:36px;border-radius:50%;background:#fff;color:#202020;box-shadow:0 0 0 1px rgba(0,0,0,.16);opacity:0;transition:opacity .15s}
.card:hover .send,.send:focus-visible{opacity:1}
@media (hover:none){.send{opacity:1}}
/* Under the badges, which need the width on a narrow card. */
.card:has(.badges) .send{top:38px}
@media (max-width:640px){.pictures img,.pictures .blank{height:210px}}
`;
