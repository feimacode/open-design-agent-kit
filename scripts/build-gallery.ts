#!/usr/bin/env -S npx tsx
// Builds the public gallery of design systems and remixable examples as a
// static site (hub and spoke): two hub pages of thumbnails, titles and tags,
// and one spoke page per item with its preview, downloads and hand-off buttons.
//
//   dist/gallery/index.html                         the landing page
//   dist/gallery/design-systems/index.html          hub
//   dist/gallery/design-systems/<id>/index.html     spoke: preview.html, kit/, claude/
//   dist/gallery/examples/index.html                hub
//   dist/gallery/examples/<slug>/index.html         spoke: preview.html
//   dist/gallery/<hub>/thumbs/<slug>.webp           thumbnails (needs Chrome, Edge or Chromium)
//   dist/gallery/<hub>/og/<slug>.jpg                link-preview pictures (same browser)
//   dist/gallery/gallery.json                       every item, its links and prompts, for agents
//
//   npx tsx scripts/build-gallery.ts                 the pilot in gallery/pilot.json
//   npx tsx scripts/build-gallery.ts --all           every bundled design system and example
//   options: --out <dir>  --no-thumbs  --index (as if live: no noindex tag, and a sitemap; local builds only)
//            --base-url <url> (the site's address, so gallery.json links are absolute;
//            defaults to gallery-site.json's url)
//   gallery-site.json's `live` is the one switch for public (openspec open-public-gallery):
//   while it is true every bundled item is built (as --all), so every gallery link the server
//   gives has a page, search engines may index the site, and the address must be the file's.
//
// Generated, never committed (dist/ is ignored); .github/workflows/gallery.yml
// builds and deploys it to GitHub Pages. No page can act for the visitor: the
// buttons copy a prompt, open a new Claude chat with it, or link to files.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { ContentIndex, readComponentSheet, type DesignSystemDetail, type SkillSummary } from '../packages/core/src/content/contentIndex';
import { buildDesignSystemPreview, buildExamplePreview, designSystemTile } from '../packages/core/src/preview/server/mcpAppPickers';
import { findBrowser } from '../packages/core/src/export/browserDiscovery';
import { artifactPreflight } from '../packages/core/src/export/artifactPreflight';
import { GALLERY_COMPARE_MAX, hasGalleryPage, loadGallerySite } from '../packages/core/src/content/gallerySite';
import { firstReleases, noindexFrame, ogFromCover, ogFromPicture, ogMosaic, publicSettings, releaseNote, reportUrl, shareTags, sitemap, sourceBranch, type FirstRelease, type PageShare } from './galleryPublic';
import { componentSheetWithTokens, renderDesignSystemPreviewTab } from '../packages/core/src/generation/designSystemPreview';

const REPO = 'feimacode/open-design-agent-kit';
/** On dev, because the site is published from there. */
const CREATORS_GUIDE = `https://github.com/${REPO}/blob/dev/docs/guides/create-for-the-gallery.md`;
const ROOT = path.resolve(__dirname, '..');
const ASSETS = path.join(ROOT, 'packages/content/assets/open-design');
const CLAUDE_DS = path.join(ROOT, 'claude-design-systems');
const DESCRIPTORS = path.join(ROOT, 'packages/content/local/design-system-descriptors.json');
const PILOT = path.join(ROOT, 'gallery/pilot.json');
/** Screenshot size and the width it's saved at: examples at 16:10, design-system covers at their own 960×288. */
const THUMB = { width: 1280, height: 800, out: 640 };
const COVER = { width: 960, height: 288, out: 640 };

interface Options {
  out: string;
  all: boolean;
  thumbs: boolean;
  index: boolean;
  baseUrl?: string;
}

/** A hub card and its spoke: everything the pages need, already resolved. */
export interface GalleryItem {
  slug: string;
  title: string;
  summary: string;
  tags: string[];
  /** Set once the thumbnail is written. */
  thumb?: string;
  /** Its link-preview picture's file name under og/, once written. */
  og?: string;
  /** Up to five CSS colors, for a card without a thumbnail. */
  swatches: string[];
  /** A featured example (openspec add-example-gallery-tiers): shown first, with a label. */
  featured?: boolean;
  /** A motion example's muted preview film and its poster (openspec add-motion-examples), under thumbs/. */
  motion?: { video: string; poster: string };
}

/** An example left out of the hub (example-tiers.json), listed under "show hidden" with its reason. It still remixes by id. */
export interface HiddenExample {
  id: string;
  title: string;
  reason: string;
}

interface Descriptor {
  kind?: string;
  moods?: string[];
  industries?: string[];
}

function parseArgs(argv: string[]): Options {
  const opts: Options = { out: path.join(ROOT, 'dist/gallery'), all: false, thumbs: true, index: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--all') opts.all = true;
    else if (a === '--no-thumbs') opts.thumbs = false;
    else if (a === '--index') opts.index = true;
    else if (a === '--out') opts.out = path.resolve(argv[++i] ?? '');
    else if (a === '--base-url') opts.baseUrl = argv[++i] || undefined;
    else throw new Error(`Unknown option ${a}`);
  }
  return opts;
}

// ── Page chrome ───────────────────────────────────────────────────────────

/** The compare page's folder under design-systems/; no bundled system may use it as its id. */
export const COMPARE_SLUG = 'compare';

export function esc(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

const svgIcon = (d: string): string => `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
/** Lucide "layers" and "palette", as on the kit's home page. */
const LAYERS_ICON = svgIcon('<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/>');
const PALETTE_ICON = svgIcon('<circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.65-.75 1.65-1.69 0-.44-.18-.84-.44-1.13-.29-.29-.44-.65-.44-1.13a1.64 1.64 0 0 1 1.67-1.67h2c3.05 0 5.56-2.5 5.56-5.55C21.97 6.01 17.46 2 12 2"/>');

const CSS = `
:root{--bg:#ffffff;--panel:#fafafa;--line:#e3e3e3;--text:#494949;--strong:#202020;--muted:#6b6b6b;--chip:#ededed;--accent:#202020;--accent-ink:#fafafa;--brand:#007106;
--lime:#87ea5c;--coral:#ff6b4a;--violet:#8b5cf6;--sky:#38bdf8;
--font:'Albert Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;--mono:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
@media (prefers-color-scheme:dark){:root{--bg:#1c1c1c;--panel:#262626;--line:#3a3a3a;--text:#e3e3e3;--strong:#fafafa;--muted:#a8a8a8;--chip:#333333;--accent:#fafafa;--accent-ink:#202020;--brand:#87ea5c;color-scheme:dark}}
*{box-sizing:border-box}
/* The colourful band behind the header and title, as on the kit's home page (Iven, 23 Dec 2026: borrow Canva's colour). */
body{margin:0;color:var(--text);font:16px/1.55 var(--font);overflow-x:clip;background-color:var(--bg);background-repeat:no-repeat;background-size:100% 440px;
background-image:radial-gradient(60% 120% at 10% 0%,color-mix(in srgb,var(--lime) 22%,transparent),transparent 70%),radial-gradient(50% 120% at 90% 10%,color-mix(in srgb,var(--violet) 18%,transparent),transparent 70%),radial-gradient(55% 45% at 50% 60%,color-mix(in srgb,var(--sky) 14%,transparent),transparent 100%)}
a{color:inherit}
a:focus-visible,button:focus-visible,input:focus-visible{outline:2px solid var(--brand);outline-offset:2px}
.wrap{max-width:1240px;margin:0 auto;padding:28px max(clamp(16px,4vw,48px),env(safe-area-inset-left)) 64px}
header.site{display:flex;flex-wrap:wrap;gap:8px 20px;align-items:baseline;margin-bottom:28px}
header.site .home{font-weight:700;text-decoration:none;background:linear-gradient(90deg,#4caf2a,var(--violet));-webkit-background-clip:text;background-clip:text;color:transparent}
header.site nav{display:flex;gap:16px}
header.site nav a{color:var(--muted);text-decoration:none}
header.site nav a[aria-current]{color:var(--strong);font-weight:600}
h1{font-size:clamp(30px,4.5vw,48px);line-height:1.1;letter-spacing:-.02em;color:var(--strong);margin:8px 0 10px;text-wrap:balance}
h1.hero{background:linear-gradient(90deg,#2f9e44,#0ea5e9 45%,var(--violet));-webkit-background-clip:text;background-clip:text;color:transparent;width:fit-content;max-width:100%}
h2{font-size:20px;color:var(--strong);margin:32px 0 12px}
.lede{color:var(--muted);max-width:68ch;margin:0 0 24px}
.filters{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:20px}
.filters input{font:inherit;padding:8px 12px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--text);min-width:220px;flex:1 1 220px;max-width:360px}
.chip{font:13px/1 var(--font);padding:7px 10px;border-radius:999px;border:1px solid var(--line);background:var(--bg);color:var(--text);cursor:pointer}
.chip:hover{border-color:color-mix(in srgb,var(--violet) 45%,var(--line))}
.chip[aria-pressed="true"]{background:var(--violet);color:#fff;border-color:var(--violet)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:20px;list-style:none;padding:0;margin:0}
.card a{display:grid;gap:10px;text-decoration:none}
video.thumb{object-position:center;background:#111}
.thumb{aspect-ratio:16/10;height:auto;border-radius:14px;transition:transform .15s,box-shadow .15s;border:1px solid var(--line);overflow:hidden;background:var(--panel);display:block;width:100%;object-fit:cover;object-position:top}
.cover .thumb{aspect-ratio:10/3;border-radius:14px 14px 0 0}
.cover .bar{display:flex;height:10px;border:1px solid var(--line);border-top:0;border-radius:0 0 14px 14px;overflow:hidden;margin-top:-10px}
.cover .bar span{flex:1}
.cover a:hover .thumb{transform:none;box-shadow:none}
.cover a{transition:transform .15s}.cover a:hover{transform:translateY(-2px)}
.grid.covers{grid-template-columns:repeat(auto-fill,minmax(340px,1fr))}
.swatches{display:flex}
.swatches span{flex:1}
.card .title{font-weight:600;color:var(--strong);line-height:1.3}
.card a:hover .title{text-decoration:underline}
.card a:hover .thumb{transform:translateY(-2px);box-shadow:0 10px 28px rgba(0,0,0,.12)}
.tags{display:flex;flex-wrap:wrap;gap:6px;margin:0;padding:0;list-style:none}
.tags li{font-size:12px;padding:3px 8px;border-radius:999px;background:var(--chip);color:var(--muted)}
.empty{color:var(--muted)}
.badge{display:inline-block;margin-left:8px;padding:1px 8px;border-radius:999px;background:var(--accent);color:var(--accent-ink);font-size:12px;font-weight:600;vertical-align:middle}
.hidden-examples{margin-top:32px;color:var(--muted)}.hidden-examples summary{cursor:pointer}.hidden-examples li{margin:4px 0}
.spoke{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:28px;align-items:start}
@media (max-width:860px){.spoke{grid-template-columns:minmax(0,1fr)}}
.tabs{display:flex;gap:4px;margin-bottom:8px}
.tab{font:600 14px/1 var(--font);padding:9px 14px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--muted);cursor:pointer}
.tab[aria-selected="true"]{background:var(--accent);color:var(--accent-ink);border-color:var(--accent)}
.frame{border:1px solid var(--line);border-radius:10px;overflow:hidden;background:#fff}
.frame iframe{display:block;width:100%;height:min(78vh,820px);border:0}
aside{display:grid;gap:18px}
aside section{border:1px solid var(--line);border-radius:10px;padding:16px;display:grid;gap:10px;background:var(--panel)}
aside h2{margin:0;font-size:15px}
aside p{margin:0;font-size:14px}
.btn{display:inline-flex;justify-content:center;gap:8px;font:600 14px/1 var(--font);padding:10px 14px;border-radius:8px;border:1px solid var(--accent);background:var(--accent);color:var(--accent-ink);cursor:pointer;text-decoration:none}
.btn.secondary{background:transparent;color:var(--strong);border-color:var(--line)}
.prompt{font:13px/1.45 var(--mono);background:var(--bg);border:1px solid var(--line);border-radius:6px;padding:8px 10px;white-space:pre-wrap;word-break:break-word;margin:0}
ul.files{margin:0;padding-left:18px;font-size:14px}
.note{font-size:13px;color:var(--muted)}
.big{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:20px;margin-top:24px}
.big a{display:grid;grid-template-columns:auto 1fr;gap:4px 18px;align-items:center;padding:24px;border:0;border-radius:16px;text-decoration:none;background:color-mix(in srgb,var(--card) 16%,var(--bg));transition:transform .15s,box-shadow .15s}
.big a:hover{transform:translateY(-2px);box-shadow:0 10px 28px color-mix(in srgb,var(--card) 25%,transparent)}
.big .icon{grid-row:span 2;display:grid;place-items:center;width:52px;height:52px;border-radius:14px;background:var(--card);color:#fff}
.big strong{font-size:20px;color:var(--strong)}
footer{margin-top:48px;font-size:13px;color:var(--muted)}
.pick{display:none;position:absolute;top:8px;left:8px;z-index:1;font:600 13px/1 var(--font);padding:7px 10px;border-radius:999px;border:1px solid var(--line);background:var(--bg);color:var(--strong);cursor:pointer}
.picking .pick{display:inline-flex}
.card{position:relative}
.pick[aria-pressed="true"]{background:var(--accent);color:var(--accent-ink);border-color:var(--accent)}
.pickbar{position:sticky;bottom:12px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:20px;padding:12px 14px;border:1px solid var(--line);border-radius:12px;background:var(--panel);box-shadow:0 6px 24px rgba(0,0,0,.12)}
.pickbar[hidden]{display:none}
.compare-bar{display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin-bottom:16px}
.compare{display:grid;grid-template-columns:repeat(var(--cols,2),minmax(0,1fr));gap:16px}
@media (max-width:900px){.compare{grid-template-columns:minmax(0,1fr)}}
.col{display:grid;gap:10px;align-content:start}
.col header{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}
.col h2{margin:0;font-size:17px}
.col .swatches{height:10px;border-radius:5px;overflow:hidden;border:1px solid var(--line)}
.col .frame iframe{height:min(72vh,760px)}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
`;

const COPY_JS = `document.querySelectorAll('[data-copy]').forEach(function(b){b.addEventListener('click',function(){var t=document.getElementById(b.getAttribute('data-copy')).textContent;var done=function(){var l=b.textContent;b.textContent='Copied';setTimeout(function(){b.textContent=l},1500)};if(navigator.clipboard){navigator.clipboard.writeText(t).then(done,function(){})}})});`;

// Switches the spoke's frame between the two views; #claude opens (and links to) the Claude Design one.
const TABS_JS = `(function(){var tabs=[].slice.call(document.querySelectorAll('.tab')),f=document.getElementById('view');if(!tabs.length)return;
function show(t){tabs.forEach(function(o){o.setAttribute('aria-selected',String(o===t))});if(f.getAttribute('src')!==t.dataset.src)f.setAttribute('src',t.dataset.src);history.replaceState(null,'',t.dataset.hash?'#'+t.dataset.hash:location.pathname)}
tabs.forEach(function(t){t.addEventListener('click',function(){show(t)})});var h=location.hash.slice(1);tabs.forEach(function(t){if(h&&t.dataset.hash===h)show(t)})})();`;

// Filters the hub's cards. The filter lives in the hash (#tag=poster&q=cafe), so a link can open the hub already filtered.
const FILTER_JS = `(function(){var q=document.getElementById('q'),chips=[].slice.call(document.querySelectorAll('.chip')),cards=[].slice.call(document.querySelectorAll('.card')),empty=document.getElementById('empty'),tag='';
function mark(){chips.forEach(function(o){o.setAttribute('aria-pressed',String(o.dataset.tag===tag))})}
function apply(){var s=q.value.trim().toLowerCase(),n=0;cards.forEach(function(c){var ok=(!tag||c.dataset.tags.split('|').indexOf(tag)>=0)&&(!s||c.dataset.search.indexOf(s)>=0);c.hidden=!ok;if(ok)n++});empty.hidden=n>0;var h=new URLSearchParams();if(tag)h.set('tag',tag);if(q.value.trim())h.set('q',q.value.trim());var t=h.toString();history.replaceState(null,'',t?'#'+t:location.pathname)}
function read(){var h=new URLSearchParams(location.hash.slice(1)),t=h.get('tag')||'';tag=chips.some(function(c){return c.dataset.tag===t})?t:'';q.value=h.get('q')||'';mark();apply()}
q.addEventListener('input',apply);chips.forEach(function(ch){ch.addEventListener('click',function(){tag=ch.getAttribute('aria-pressed')==='true'?'':ch.dataset.tag;mark();apply()})});window.addEventListener('hashchange',read);if(location.hash.length>1)read()})();`;

// Compare mode on the design-systems hub (openspec add-gallery-compare): tick up to four, open compare/#ids=…; #pick=<id> starts with one ticked.
const PICK_JS = `(function(){var max=${GALLERY_COMPARE_MAX},grid=document.getElementById('grid'),mode=document.getElementById('compare-mode'),bar=document.getElementById('pickbar'),label=document.getElementById('picked'),open=document.getElementById('open-compare'),clear=document.getElementById('clear-picks'),picks=[];if(!grid||!mode)return;
function title(id){var c=grid.querySelector('[data-id="'+CSS.escape(id)+'"]');return c?c.dataset.title:id}
function render(){[].forEach.call(grid.querySelectorAll('.pick'),function(b){b.setAttribute('aria-pressed',String(picks.indexOf(b.dataset.pick)>=0));b.textContent=picks.indexOf(b.dataset.pick)>=0?'Picked':'Compare'});var on=mode.getAttribute('aria-pressed')==='true';grid.classList.toggle('picking',on);bar.hidden=!on;label.textContent=picks.length?picks.map(title).join(', ')+(picks.length<2?': pick at least one more':picks.length>=max?' (that is the most)':''):'Pick two to '+max+' design systems to compare.';var ok=picks.length>=2;open.setAttribute('aria-disabled',String(!ok));open.href=ok?'compare/#ids='+picks.map(encodeURIComponent).join(','):'compare/'}
function setMode(on){mode.setAttribute('aria-pressed',String(on));render()}
mode.addEventListener('click',function(){setMode(mode.getAttribute('aria-pressed')!=='true')});
grid.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('.pick');if(!b)return;e.preventDefault();var id=b.dataset.pick,i=picks.indexOf(id);if(i>=0)picks.splice(i,1);else if(picks.length<max)picks.push(id);render()});
open.addEventListener('click',function(e){if(picks.length<2)e.preventDefault()});
clear.addEventListener('click',function(){picks=[];render()});
var h=new URLSearchParams(location.hash.slice(1)),p=h.get('pick');if(p&&grid.querySelector('[data-id="'+CSS.escape(p)+'"]')){picks=[p];setMode(true);history.replaceState(null,'',location.pathname)}})();`;

function page(input: { title: string; body: string; depth: number; current?: 'design-systems' | 'examples'; script?: string; index: boolean; description: string; share?: PageShare }): string {
  const up = '../'.repeat(input.depth);
  const nav = (id: 'design-systems' | 'examples', label: string): string =>
    `<a href="${up}${id}/"${input.current === id ? ' aria-current="page"' : ''}>${label}</a>`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${input.index ? '' : '<meta name="robots" content="noindex">\n'}<title>${esc(input.title)}</title>
<meta name="description" content="${esc(input.description)}">
${shareTags(input.title.replace(/ · Feima Design gallery$/, ''), input.description, input.share)}<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Albert+Sans:wght@400;600;700&display=swap">
<style>${CSS}</style>
</head>
<body>
<div class="wrap">
<header class="site"><a class="home" href="${up}">Feima Design gallery</a><nav>${nav('design-systems', 'Design systems')}${nav('examples', 'Examples')}</nav></header>
${input.body}
<footer>Made with <a href="https://github.com/${REPO}">Feima Design</a>. Want your designs here? Read <a href="${CREATORS_GUIDE}">Create for the gallery</a>. Many of the design systems and examples come from <a href="https://github.com/nexu-io/open-design">Open Design</a>.</footer>
</div>
${input.script ? `<script>${input.script}</script>` : ''}
</body>
</html>
`;
}

/**
 * A motion example's card plays its own rendered film (preview.mp4, muted) on hover or focus and shows its poster
 * (poster.webp) otherwise, and always under reduced motion (openspec add-motion-examples).
 */
export const MOTION_JS = `(function(){var still=matchMedia('(prefers-reduced-motion: reduce)');document.querySelectorAll('.card video.motion').forEach(function(v){var a=v.closest('a');function on(){if(still.matches)return;var p=v.play();if(p&&p.catch)p.catch(function(){})}function off(){v.pause();v.currentTime=0}a.addEventListener('mouseenter',on);a.addEventListener('focus',on);a.addEventListener('mouseleave',off);a.addEventListener('blur',off)})})();`;

/** Copies an example's preview.mp4 and poster.webp next to the thumbnails, when it has both. */
export async function copyMotionPreview(exampleDir: string, thumbsDir: string, slug: string): Promise<{ video: string; poster: string } | undefined> {
  const video = path.join(exampleDir, 'preview.mp4');
  const poster = path.join(exampleDir, 'poster.webp');
  const has = async (f: string): Promise<boolean> => fs.stat(f).then((st) => st.isFile(), () => false);
  if (!(await has(video)) || !(await has(poster))) return undefined;
  await fs.mkdir(thumbsDir, { recursive: true });
  await fs.copyFile(video, path.join(thumbsDir, `${slug}.mp4`));
  await fs.copyFile(poster, path.join(thumbsDir, `${slug}-poster.webp`));
  return { video: `${slug}.mp4`, poster: `${slug}-poster.webp` };
}

export function renderHub(input: { kind: 'design-systems' | 'examples'; title: string; lede: string; items: GalleryItem[]; index: boolean; hidden?: HiddenExample[]; share?: PageShare }): string {
  const allTags = [...new Set(input.items.flatMap((i) => i.tags))].sort();
  const cover = input.kind === 'design-systems';
  const cards = input.items
    .map((item) => {
      const size = cover ? COVER : THUMB;
      const bars = (item.swatches.length ? item.swatches : ['var(--chip)']).map((c) => `<span style="background:${esc(c)}"></span>`).join('');
      const visual = item.motion
        ? `<video class="thumb motion" src="thumbs/${esc(item.motion.video)}" poster="thumbs/${esc(item.motion.poster)}" muted loop playsinline preload="none" aria-hidden="true"></video>`
        : item.thumb
        ? `<img class="thumb" src="thumbs/${esc(item.thumb)}" alt="" loading="lazy" width="${size.out}" height="${Math.round(size.out * (size.height / size.width))}">${cover ? `<span class="bar" aria-hidden="true">${bars}</span>` : ''}`
        : `<span class="thumb swatches" aria-hidden="true">${bars}</span>`;
      const search = `${item.title} ${item.summary} ${item.tags.join(' ')}`.toLowerCase();
      const pick = cover ? `<button type="button" class="pick" data-pick="${esc(item.slug)}" aria-pressed="false" aria-label="Compare ${esc(item.title)}">Compare</button>` : '';
      const badge = item.featured ? '<span class="badge">Featured</span>' : '';
      return `<li class="card${cover ? ' cover' : ''}${item.featured ? ' featured' : ''}" data-id="${esc(item.slug)}" data-title="${esc(item.title)}" data-tags="${esc(item.tags.join('|'))}" data-search="${esc(search)}">${pick}<a href="${esc(item.slug)}/">${visual}<span class="title">${esc(item.title)}${badge}</span></a><ul class="tags">${item.tags.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></li>`;
    })
    .join('\n');
  const body = `<h1 class="hero">${esc(input.title)}</h1>
<p class="lede">${esc(input.lede)}</p>
<div class="filters" role="search"><input id="q" type="search" placeholder="Search" aria-label="Search ${esc(input.title.toLowerCase())}">${cover ? '<button type="button" id="compare-mode" class="chip" aria-pressed="false">Compare</button>' : ''}${allTags.map((t) => `<button type="button" class="chip" data-tag="${esc(t)}" aria-pressed="false">${esc(t)}</button>`).join('')}</div>
<ul class="grid${cover ? ' covers' : ''}" id="grid">
${cards}
</ul>
<p id="empty" class="empty" hidden>Nothing matches. Clear the search or the tag.</p>${hiddenList(input.hidden)}${
    cover
      ? `\n<div class="pickbar" id="pickbar" hidden><span id="picked">Pick two to ${GALLERY_COMPARE_MAX} design systems to compare.</span><a class="btn" id="open-compare" href="compare/" aria-disabled="true">Open compare</a><button type="button" class="btn secondary" id="clear-picks">Clear</button></div>`
      : ''
  }`;
  return page({ title: `${input.title} · Feima Design gallery`, body, depth: 1, current: input.kind, script: cover ? PICK_JS + FILTER_JS : FILTER_JS + MOTION_JS, index: input.index, description: input.lede, share: input.share });
}

/** "N examples are hidden" with each one's reason; hidden examples still remix by id. */
export function hiddenList(hidden: HiddenExample[] | undefined): string {
  if (!hidden?.length) return '';
  const n = hidden.length;
  const items = hidden.map((h) => `<li><strong>${esc(h.title)}</strong> <code>${esc(h.id)}</code>: ${esc(h.reason)}</li>`).join('');
  return `\n<details class="hidden-examples"><summary>${n} ${n === 1 ? 'example is' : 'examples are'} hidden from this list. Show ${n === 1 ? 'it' : 'them'}</summary><p>They didn't meet the gallery bar or were replaced by a better one. You can still remix one by its id.</p><ul>${items}</ul></details>`;
}

/** The prompts a spoke offers, and new-chat links that open Claude or ChatGPT with one filled in. */
export function claudeNewChatUrl(prompt: string): string {
  return `https://claude.ai/new?q=${encodeURIComponent(prompt)}`;
}

export function chatgptNewChatUrl(prompt: string): string {
  return `https://chatgpt.com/?q=${encodeURIComponent(prompt)}`;
}

type ChatHost = 'claude' | 'chatgpt';
const NEW_CHAT: Record<ChatHost, { label: string; url: (prompt: string) => string }> = {
  claude: { label: 'Open in Claude', url: claudeNewChatUrl },
  chatgpt: { label: 'Open in ChatGPT', url: chatgptNewChatUrl },
};

export function designSystemPrompts(id: string, title: string, branch: 'main' | 'dev' = 'main'): { githubFolder: string; kit: string; claudeDesign: string } {
  const githubFolder = `https://github.com/${REPO}/tree/${branch}/claude-design-systems/${id}`;
  return {
    githubFolder,
    kit: `Use the Feima Design design system "${id}" for my designs.`,
    claudeDesign: `Add the "${title}" design system to my Claude design systems. Its files, already in Claude's Design System format, are in ${githubFolder}/project. Build a Design System artifact from them.`,
  };
}

export function remixPrompt(id: string): string {
  return `Remix the Feima Design example ${id}.`;
}

// ── Claude artifacts (openspec add-gallery-example-artifacts) ─────────────

/** Largest artifact page a claude.ai chat is asked to copy out: the model writes the artifact itself, token by token. */
export const ARTIFACT_COPY_BUDGET_BYTES = 60_000;

/** The routes into Claude an example's artifact page offers: claude.ai chat, Claude Code or Desktop (publish the file), download. */
export type ArtifactRoute = 'claude-chat' | 'claude-code' | 'download';

export interface ExampleArtifact {
  bytes: number;
  routes: ArtifactRoute[];
}

export type ExampleArtifactPlan = { ok: true; artifact: ExampleArtifact } | { ok: false; reason: string };

/** Base64 data URLs (pictures, fonts) a chat model can't write out. */
const BASE64_DATA_URL = /data:[a-z0-9.+/-]*(?:;[a-z0-9.=+-]+)*;base64,/i;

/**
 * Whether an example's standalone page fits a Claude artifact, and which routes it
 * gets: none when the page is too large or loads from a host the artifact viewer
 * blocks; the chat route only within the copy budget and with nothing base64-inlined.
 */
export function planExampleArtifact(html: string, externalDependencies: string[] = [], copyBudget = ARTIFACT_COPY_BUDGET_BYTES): ExampleArtifactPlan {
  const pre = artifactPreflight({ html, externalDependencies });
  if (pre.blocking) return { ok: false, reason: pre.findings.find((f) => f.code === 'artifact-too-large')?.message ?? 'Too large for a Claude artifact.' };
  const blocked = [...new Set(pre.findings.filter((f) => f.code === 'artifact-blocked-host' && f.url).map((f) => new URL(f.url!).hostname))];
  if (blocked.length) return { ok: false, reason: `loads from ${blocked.join(', ')}, which the Claude artifact viewer blocks` };
  const routes: ArtifactRoute[] = [];
  if (pre.bytes <= copyBudget && !BASE64_DATA_URL.test(html)) routes.push('claude-chat');
  routes.push('claude-code', 'download');
  return { ok: true, artifact: { bytes: pre.bytes, routes } };
}

export function artifactChatPrompt(url: string, title: string): string {
  return `Fetch ${url} and make an HTML artifact titled "${title}" of exactly that page. Copy it as it is: don't redesign, shorten or reformat it.`;
}

export function artifactCodePrompt(url: string, title: string): string {
  return `Download ${url} and publish that file unchanged as a private Claude artifact titled "${title}". Don't rewrite or reformat the page.`;
}

function kb(bytes: number): string {
  return bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1_000_000).toFixed(1)} MB`;
}

function artifactSection(title: string, artifact: ExampleArtifact & { url: string }): string {
  const chat = artifact.routes.includes('claude-chat')
    ? `<p><strong>In claude.ai.</strong> Claude fetches the page and makes the artifact.</p>${promptBlock('p-artifact-chat', artifactChatPrompt(artifact.url, title), 'Copy prompt', ['claude'])}`
    : `<p class="note">${artifact.bytes > ARTIFACT_COPY_BUDGET_BYTES ? `At ${kb(artifact.bytes)} this page is too long` : 'This page carries its pictures or fonts inside it, which is too much'} for Claude to copy out in a claude.ai chat. Use Claude Code or Claude Desktop, or upload the file.</p>`;
  return `<section><h2>Put it in Claude</h2><p>Make this example a Claude artifact of your own, to keep, share or change there. Nothing to install.</p>
${chat}
<p><strong>In Claude Code or Claude Desktop.</strong> Claude publishes the file as it is, pictures and all.</p>${promptBlock('p-artifact-code', artifactCodePrompt(artifact.url, title), 'Copy prompt', [])}
<p style="margin-top:10px"><a class="btn secondary" href="artifact.html" download>Download artifact.html</a> <span class="note">${kb(artifact.bytes)}, one self-contained page</span></p></section>`;
}

function promptBlock(id: string, text: string, label: string, hosts: ChatHost[]): string {
  const links = hosts.map((h) => `<a class="btn secondary" href="${esc(NEW_CHAT[h].url(text))}" target="_blank" rel="noopener">${NEW_CHAT[h].label}</a>`).join('');
  return `<pre class="prompt" id="${esc(id)}">${esc(text)}</pre>
<div style="display:flex;flex-wrap:wrap;gap:8px"><button type="button" class="btn" data-copy="${esc(id)}">${esc(label)}</button>${links}</div>`;
}

const KIT_ON = 'The Open buttons need Feima Design turned on in that chat.';

/** The design's first release, and a way to report a problem with it. */
function aboutSection(first: FirstRelease, share: PageShare | undefined): string {
  const note = releaseNote(first);
  const url = share?.baseUrl ? new URL(share.path, share.baseUrl).href : undefined;
  if (!note && !url) return '';
  const report = url ? `<p class="note"><a href="${esc(reportUrl(REPO, url))}">Report this design</a> for a rights, safety or quality problem. No GitHub account? Email support@feimacode.com.</p>` : '';
  return `<section><h2>About this page</h2>${note ? `<p>${esc(note)}</p>` : ''}${report}</section>\n`;
}

export function renderDesignSystemSpoke(input: {
  item: GalleryItem;
  id: string;
  claudeFiles: string[];
  kitFiles: string[];
  /** Whether claude/view.html was written: the system as Claude Design shows it. */
  claudeView: boolean;
  /** Whether components.html was written: upstream's component sheet. */
  components?: boolean;
  firstRelease?: FirstRelease;
  share?: PageShare;
  index: boolean;
}): string {
  const { item, id } = input;
  const { githubFolder, kit: usePrompt, claudeDesign: claudePrompt } = designSystemPrompts(id, item.title, sourceBranch(input.firstRelease));
  const fileList = (dir: string, files: string[]): string => `<ul class="files">${files.map((f) => `<li><a href="${dir}/${esc(f)}" download>${esc(f)}</a></li>`).join('')}</ul>`;
  const body = `<h1>${esc(item.title)}</h1>
<p class="lede">${esc(item.summary)}</p>
<ul class="tags" style="margin-bottom:20px">${item.tags.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
<div class="spoke">
<div>
<div class="tabs" role="tablist" aria-label="Which view"><button type="button" role="tab" class="tab" data-src="preview.html" data-hash="" aria-selected="true">Feima Design</button><button type="button" role="tab" class="tab" data-src="showcase.html" data-hash="showcase" aria-selected="false">Showcase</button>${input.components ? `<button type="button" role="tab" class="tab" data-src="components.html" data-hash="components" aria-selected="false">Components</button>` : ''}${input.claudeView ? `<button type="button" role="tab" class="tab" data-src="claude/view.html" data-hash="claude" aria-selected="false">Claude Design</button>` : ''}</div>
<div class="frame"><iframe id="view" src="preview.html" title="${esc(item.title)} preview" sandbox="allow-scripts" loading="lazy"></iframe></div>
</div>
<aside>
<section><h2>Compare it</h2><p>See it next to up to three other design systems on the same pages.</p><div><a class="btn secondary" href="../#pick=${esc(encodeURIComponent(id))}">Compare with…</a></div></section>
<section><h2>Use it with Feima Design</h2><p>In a chat or editor where Feima Design is installed, paste this. ${KIT_ON}</p>${promptBlock('p-use', usePrompt, 'Copy prompt', ['claude', 'chatgpt'])}</section>
<section><h2>Add it to Claude Design</h2><p>Claude builds the design system for you from its files.</p>${promptBlock('p-claude', claudePrompt, 'Copy prompt', ['claude'])}
<p class="note">Or in Claude's <b>Add design system</b>, pick the GitHub repo option with <code>${esc(REPO)}</code> and the folder <code>claude-design-systems/${esc(id)}</code>.</p></section>
${input.claudeFiles.length ? `<section><h2>Claude Design files</h2>${fileList('claude', input.claudeFiles)}<p class="note"><a href="${esc(githubFolder)}">The folder on GitHub</a></p></section>` : ''}
${input.kitFiles.length ? `<section><h2>Feima Design files</h2>${fileList('kit', input.kitFiles)}</section>` : ''}
${aboutSection(input.firstRelease, input.share)}</aside>
</div>`;
  return page({ title: `${item.title} · Feima Design gallery`, body, depth: 2, current: 'design-systems', script: COPY_JS + TABS_JS, index: input.index, description: item.summary, share: input.share });
}

export function renderExampleSpoke(input: { item: GalleryItem; id: string; examplePrompt?: string; sourcePath: string; hasPreview: boolean; index: boolean; sourceFiles?: string[]; artifact?: ExampleArtifact & { url: string }; firstRelease?: FirstRelease; share?: PageShare }): string {
  const { item, id } = input;
  const sourceUrl = `https://github.com/${REPO}/blob/${sourceBranch(input.firstRelease)}/${input.sourcePath}`;
  const preview = input.hasPreview
    ? `<div class="frame"><iframe src="preview.html" title="${esc(item.title)} preview" sandbox="allow-scripts" loading="lazy"></iframe></div>`
    : `<div class="frame"><p class="empty" style="padding:24px">This example is too large to preview here. <a href="${esc(sourceUrl)}">See its source</a>.</p></div>`;
  const body = `<h1>${esc(item.title)}</h1>
<p class="lede">${esc(item.summary)}</p>
<ul class="tags" style="margin-bottom:20px">${item.tags.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
<div class="spoke">
${preview}
<aside>
<section><h2>Remix it with Feima Design</h2><p>In a chat or editor where Feima Design is installed, paste this. The assistant asks what to make, then starts from this example. ${KIT_ON}</p>${promptBlock('p-remix', remixPrompt(id), 'Copy prompt', ['claude', 'chatgpt'])}</section>
${input.artifact ? artifactSection(item.title, input.artifact) : ''}
${input.examplePrompt ? `<section><h2>Make one like it</h2><p>The brief this example was made from. Change the details to fit yours.</p>${promptBlock('p-brief', input.examplePrompt, 'Copy brief', ['claude', 'chatgpt'])}</section>` : ''}
${input.sourceFiles?.length ? `<section><h2>Source files</h2><p>What this example is made from. Remixing renders them again with the kit's own tools.</p><ul class="files">${input.sourceFiles.map((f) => `<li><a href="source/${esc(f)}" download>${esc(f)}</a></li>`).join('')}</ul></section>` : ''}
<section><h2>Source</h2><p><a href="${esc(sourceUrl)}">example.html on GitHub</a></p></section>
${aboutSection(input.firstRelease, input.share)}</aside>
</div>`;
  return page({ title: `${item.title} · Feima Design gallery`, body, depth: 2, current: 'examples', script: COPY_JS, index: input.index, description: item.summary, share: input.share });
}

function renderLanding(counts: { designSystems: number; examples: number }, index: boolean, share?: PageShare): string {
  const body = `<h1 class="hero">Feima Design gallery</h1>
<p class="lede">Design systems and finished examples you can use with Feima Design, or take into Claude Design. Open one to see it full size, copy a prompt, or download its files.</p>
<div class="big">
<a href="design-systems/" style="--card:var(--violet)"><span class="icon" aria-hidden="true">${PALETTE_ICON}</span><strong>Design systems</strong><span>${counts.designSystems} systems: colors, type and spacing as tokens, ready for Feima Design or Claude Design.</span></a>
<a href="examples/" style="--card:var(--coral)"><span class="icon" aria-hidden="true">${LAYERS_ICON}</span><strong>Examples</strong><span>${counts.examples} finished designs to remix: posters, landing pages, decks and more.</span></a>
</div>
<p class="note" style="margin-top:24px">For agents: <a href="gallery.json">gallery.json</a> lists every item with its links, tags and prompts.</p>`;
  return page({ title: 'Feima Design gallery', body, depth: 0, index, share, description: 'Design systems and finished designs to remix with Feima Design or take into Claude Design.' });
}

/** One bundled system as the compare page needs it: name, colours, and whether it has a showcase page. */
export interface CompareEntry {
  id: string;
  title: string;
  swatches: string[];
}

/**
 * design-systems/compare/: two to four systems side by side (openspec add-gallery-compare).
 * One static page for every combination: the ids are in the hash (#ids=a,b,c), unknown ones
 * are dropped with a note, more than four are cut, and #…&view=visualize switches every
 * column from the Showcase page to the Visualize page.
 */
export function renderComparePage(input: { entries: CompareEntry[]; index: boolean; share?: PageShare }): string {
  const data = JSON.stringify(Object.fromEntries(input.entries.map((e) => [e.id, { t: e.title, s: e.swatches.slice(0, 6) }]))).replace(/</g, '\\u003c');
  const body = `<h1 class="hero">Compare design systems</h1>
<p class="lede">The same sample pages in up to ${GALLERY_COMPARE_MAX} design systems, side by side. Pick them on the <a href="../">design systems page</a> with <b>Compare</b>, or change the list in the address.</p>
<div class="compare-bar"><div class="tabs" role="tablist" aria-label="Which page"><button type="button" role="tab" class="tab" data-view="showcase" aria-selected="true">Showcase</button><button type="button" role="tab" class="tab" data-view="visualize" aria-selected="false">Visualize</button></div><span id="note" class="note"></span></div>
<div id="cols" class="compare"></div>
<p id="none" class="empty" hidden>Pick two to ${GALLERY_COMPARE_MAX} design systems on the <a href="../">design systems page</a> to compare them.</p>`;
  const script = `(function(){var DS=${data},max=${GALLERY_COMPARE_MAX},cols=document.getElementById('cols'),note=document.getElementById('note'),none=document.getElementById('none'),tabs=[].slice.call(document.querySelectorAll('.tab'));
function esc(v){return String(v).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function state(){var h=new URLSearchParams(location.hash.slice(1)),raw=(h.get('ids')||'').split(',').map(function(s){return s.trim()}).filter(Boolean),seen={},ids=[],unknown=[];raw.forEach(function(id){if(seen[id])return;seen[id]=1;if(DS[id])ids.push(id);else unknown.push(id)});var cut=ids.length>max?ids.slice(max):[];return{ids:ids.slice(0,max),unknown:unknown,cut:cut,view:h.get('view')==='visualize'?'visualize':'showcase'}}
function hash(st){return '#ids='+st.ids.map(encodeURIComponent).join(',')+(st.view==='visualize'?'&view=visualize':'')}
function render(){var st=state(),msg=[];if(st.unknown.length)msg.push('Not in the gallery: '+st.unknown.join(', ')+'.');if(st.cut.length)msg.push('Showing the first '+max+'; left out: '+st.cut.join(', ')+'.');note.textContent=msg.join(' ');tabs.forEach(function(t){t.setAttribute('aria-selected',String(t.dataset.view===st.view))});
none.hidden=st.ids.length>=2;if(st.ids.length<2){cols.innerHTML='';return}cols.style.setProperty('--cols',st.ids.length);var file=st.view==='visualize'?'preview.html':'showcase.html';
cols.innerHTML=st.ids.map(function(id,i){var d=DS[id],sw=d.s.map(function(c){return '<span style="background:'+esc(c)+'"></span>'}).join(''),prompt='Use the Feima Design design system "'+id+'" for my designs.';return '<section class="col"><header><h2><a href="../'+encodeURIComponent(id)+'/">'+esc(d.t)+'</a></h2><button type="button" class="btn secondary" data-prompt="'+esc(prompt)+'">Copy prompt</button></header>'+(sw?'<div class="swatches" aria-hidden="true">'+sw+'</div>':'')+'<div class="frame"><iframe src="../'+encodeURIComponent(id)+'/'+file+'" title="'+esc(d.t)+' '+st.view+'" sandbox="allow-scripts" loading="'+(i<2?'eager':'lazy')+'"></iframe></div></section>'}).join('');
document.title='Compare '+st.ids.map(function(id){return DS[id].t}).join(', ')+' · Feima Design gallery'}
tabs.forEach(function(t){t.addEventListener('click',function(){var st=state();st.view=t.dataset.view;history.replaceState(null,'',hash(st));render()})});
cols.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-prompt]');if(!b||!navigator.clipboard)return;navigator.clipboard.writeText(b.dataset.prompt).then(function(){var l=b.textContent;b.textContent='Copied';setTimeout(function(){b.textContent=l},1500)},function(){})});
window.addEventListener('hashchange',render);render()})();`;
  return page({ title: 'Compare design systems · Feima Design gallery', body, depth: 2, current: 'design-systems', script, index: input.index, description: 'Two to four Feima Design design systems side by side on the same sample pages.', share: input.share });
}

// ── gallery.json ──────────────────────────────────────────────────────────

export interface DesignSystemRecord {
  item: GalleryItem;
  id: string;
  claudeFiles: string[];
  kitFiles: string[];
  claudeView: boolean;
  /** Upstream's component sheet is shown as a Components tab (openspec vendor-upstream-component-sheets). */
  components?: boolean;
  /** The first stable release with it; null when unreleased, undefined when unknown. */
  firstRelease?: FirstRelease;
}

export interface ExampleRecord {
  item: GalleryItem;
  id: string;
  examplePrompt?: string;
  sourcePath: string;
  hasPreview: boolean;
  /** A source-file example's own files (menu.json and its data file, album.json, NOTICES.md, photos), offered for download (openspec add-source-file-examples). */
  sourceFiles?: string[];
  /** The example's artifact page, when its standalone page fits a Claude artifact (openspec add-gallery-example-artifacts). */
  artifact?: ExampleArtifact;
  /** The first stable release with it; null when unreleased, undefined when unknown. */
  firstRelease?: FirstRelease;
}

/**
 * The machine-readable gallery: what an agent without the kit needs to search
 * it and link a person to the right page. Links are absolute when the site's
 * address is known (--base-url), otherwise relative to the site's root.
 */
export function buildGalleryIndex(input: { baseUrl?: string; designSystems: DesignSystemRecord[]; examples: ExampleRecord[]; generatedAt?: string }): Record<string, unknown> {
  const base = input.baseUrl ? (input.baseUrl.endsWith('/') ? input.baseUrl : `${input.baseUrl}/`) : undefined;
  const url = (rel: string): string => (base ? new URL(rel, base).href : rel);
  const tagsOf = (items: GalleryItem[]): string[] => [...new Set(items.flatMap((i) => i.tags))].sort();
  return {
    version: 1,
    generatedAt: input.generatedAt ?? new Date().toISOString(),
    site: base ?? null,
    repository: `https://github.com/${REPO}`,
    hubs: {
      designSystems: {
        url: url('design-systems/'),
        tags: tagsOf(input.designSystems.map((d) => d.item)),
        compare: { url: url('design-systems/compare/'), pattern: `${url('design-systems/compare/')}#ids=<id>,<id>[,<id>,<id>][&view=visualize]`, min: 2, max: GALLERY_COMPARE_MAX, note: 'Bundled design system ids; unknown ids are dropped with a note. Shows the Showcase page by default.' },
      },
      examples: { url: url('examples/'), tags: tagsOf(input.examples.map((e) => e.item)) },
      filter: 'Append #tag=<tag>, #q=<words> or both (#tag=poster&q=cafe) to a hub URL to open it filtered.',
    },
    designSystems: input.designSystems.map((d) => {
      const dir = `design-systems/${d.id}/`;
      const prompts = designSystemPrompts(d.id, d.item.title, sourceBranch(d.firstRelease));
      return {
        id: d.id,
        title: d.item.title,
        summary: d.item.summary,
        tags: d.item.tags,
        colors: d.item.swatches,
        ...(d.firstRelease !== undefined ? { since: d.firstRelease } : {}),
        url: url(dir),
        ...(d.claudeView ? { claudeDesignUrl: url(`${dir}#claude`) } : {}),
        thumbnail: d.item.thumb ? url(`design-systems/thumbs/${d.item.thumb}`) : null,
        files: {
          kit: d.kitFiles.map((f) => url(`${dir}kit/${f}`)),
          claudeDesign: d.claudeFiles.map((f) => url(`${dir}claude/${f}`)),
          claudeDesignFolder: prompts.githubFolder,
        },
        prompts: { kit: prompts.kit, claudeDesign: prompts.claudeDesign },
      };
    }),
    examples: input.examples.map((e) => {
      const dir = `examples/${e.item.slug}/`;
      return {
        id: e.id,
        slug: e.item.slug,
        title: e.item.title,
        summary: e.item.summary,
        tags: e.item.tags,
        ...(e.item.featured ? { featured: true } : {}),
        ...(e.firstRelease !== undefined ? { since: e.firstRelease } : {}),
        url: url(dir),
        preview: e.hasPreview ? url(`${dir}preview.html`) : null,
        thumbnail: e.item.thumb ? url(`examples/thumbs/${e.item.thumb}`) : null,
        source: `https://github.com/${REPO}/blob/${sourceBranch(e.firstRelease)}/${e.sourcePath}`,
        prompts: { remix: remixPrompt(e.id), ...(e.examplePrompt ? { brief: e.examplePrompt } : {}) },
        ...(e.artifact ? { artifact: { url: url(`${dir}artifact.html`), bytes: e.artifact.bytes, routes: e.artifact.routes } } : {}),
      };
    }),
  };
}

// ── The Claude Design view ────────────────────────────────────────────────

type TokenValue = string | Record<string, string>;
interface ClaudeToken { name: string; value: TokenValue; usage?: string }
interface ClaudeTokens {
  name?: string;
  color?: { themes?: Array<{ id: string; name: string }>; tokens?: ClaudeToken[] };
  type?: { families?: Record<string, string>; groups?: Array<{ name: string; family: string; styles: Array<{ name: string; fontSize: string; lineHeight?: number | string; letterSpacing?: string; usage?: string }> }> };
  spacing?: { tokens?: ClaudeToken[] };
  radius?: { tokens?: ClaudeToken[] };
  shadow?: { tokens?: ClaudeToken[] };
}

/** The handful of Markdown a design-system README uses: headings, lists, quotes, paragraphs, bold, italics and code. */
export function miniMarkdown(md: string): string {
  const inline = (t: string): string =>
    esc(t)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  const out: string[] = [];
  let list = false;
  let para: string[] = [];
  const flush = (): void => {
    if (para.length) out.push(`<p>${inline(para.join(' '))}</p>`);
    para = [];
  };
  const endList = (): void => {
    if (list) out.push('</ul>');
    list = false;
  };
  for (const raw of md.split(/\r?\n/)) {
    const line = raw.trimEnd();
    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    const li = /^\s*[-*]\s+(.*)$/.exec(line);
    if (!line.trim()) {
      flush();
      endList();
    } else if (h) {
      flush();
      endList();
      const level = Math.min(h[1].length + 1, 4);
      out.push(`<h${level}>${inline(h[2])}</h${level}>`);
    } else if (li) {
      flush();
      if (!list) out.push('<ul>');
      list = true;
      out.push(`<li>${inline(li[1])}</li>`);
    } else if (line.startsWith('>')) {
      flush();
      endList();
      out.push(`<blockquote>${inline(line.replace(/^>\s?/, ''))}</blockquote>`);
    } else para.push(line.trim());
  }
  flush();
  endList();
  return out.join('\n');
}

function tokenRows(tokens: ClaudeToken[] | undefined, themes: string[], cell: (value: string) => string): string {
  if (!tokens?.length) return '';
  return tokens
    .map((t) => {
      const values = typeof t.value === 'string' ? [t.value] : themes.map((id) => (t.value as Record<string, string>)[id] ?? '');
      return `<tr><td><code>${esc(t.name)}</code></td>${values.map((v) => `<td>${cell(v)}</td>`).join('')}<td>${esc(t.usage ?? '')}</td></tr>`;
    })
    .join('');
}

/** The system as Claude Design presents it: its cover, its tokens by family and its README, all from the Claude-format files. */
export function renderClaudeView(input: { tokens: ClaudeTokens; readme: string; hasCover: boolean }): string {
  const { tokens } = input;
  const themes = tokens.color?.themes?.map((t) => t.id) ?? ['light'];
  const themeNames = tokens.color?.themes?.map((t) => t.name) ?? ['Value'];
  const swatch = (v: string): string => (v ? `<span class="sw" style="background:${esc(v)}"></span><code>${esc(v)}</code>` : '');
  const plain = (v: string): string => `<code>${esc(v)}</code>`;
  const table = (title: string, head: string[], rows: string): string =>
    rows ? `<section><h2>${title}</h2><div class="scroll"><table><thead><tr>${head.map((x) => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div></section>` : '';
  const families = tokens.type?.families ?? {};
  const typeRows = (tokens.type?.groups ?? [])
    .flatMap((g) =>
      g.styles.map(
        (st) =>
          `<tr><td><code>${esc(st.name)}</code></td><td><span style="font-family:${esc(families[g.family] ?? 'inherit')};font-size:min(${esc(st.fontSize)},40px);line-height:1.1">Aa ${esc(g.name)}</span></td><td><code>${esc(st.fontSize)}${st.lineHeight !== undefined ? ` / ${esc(String(st.lineHeight))}` : ''}</code></td><td>${esc(st.usage ?? '')}</td></tr>`,
      ),
    )
    .join('');
  const familyRows = Object.entries(families).map(([k, v]) => `<tr><td><code>${esc(k)}</code></td><td style="font-family:${esc(v)}">${esc(v)}</td></tr>`).join('');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(tokens.name ?? 'Design system')} in Claude Design</title>
<style>
body{margin:0;font:15px/1.55 -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#2a2a2a;background:#fff}
main{padding:20px 24px 40px;display:grid;grid-template-columns:minmax(0,1fr);gap:28px}
@media (max-width:520px){main{padding:16px}}
.note{margin:0;font-size:13px;color:#6b6b6b}
.cover{border:1px solid #e3e3e3;border-radius:10px;overflow:hidden;aspect-ratio:10/3;position:relative}
.cover iframe{position:absolute;left:0;top:0;width:960px;height:288px;border:0;transform-origin:0 0}
h2{font-size:16px;margin:0 0 10px}
.scroll{overflow-x:auto}
table{border-collapse:collapse;width:100%;font-size:13px}
th,td{text-align:left;vertical-align:middle;padding:7px 10px;border-bottom:1px solid #eee}
th{font-weight:600;color:#6b6b6b;font-size:12px}
code{font:12px ui-monospace,Menlo,Consolas,monospace}
.sw{display:inline-block;width:22px;height:22px;border-radius:5px;border:1px solid rgba(0,0,0,.12);vertical-align:middle;margin-right:8px}
.readme{max-width:72ch}
.readme h2,.readme h3,.readme h4{margin:1.4em 0 .4em}
.readme blockquote{margin:0 0 1em;padding-left:12px;border-left:3px solid #ddd;color:#555}
</style>
</head>
<body>
<main>
<p class="note">What Claude Design shows for this system, built from its Claude Design files: the cover, the tokens by family and the README.</p>
${input.hasCover ? '<div class="cover"><iframe src="cover.html" title="Cover" scrolling="no"></iframe></div>' : ''}
${table('Color', ['Token', ...themeNames, 'Usage'], tokenRows(tokens.color?.tokens, themes, swatch))}
${table('Type families', ['Family', 'Stack'], familyRows)}
${table('Type scale', ['Style', 'Sample', 'Size / line height', 'Usage'], typeRows)}
${table('Spacing', ['Token', 'Value', 'Usage'], tokenRows(tokens.spacing?.tokens, ['value'], plain))}
${table('Radius', ['Token', 'Value', 'Usage'], tokenRows(tokens.radius?.tokens, ['value'], plain))}
${table('Shadow', ['Token', 'Value', 'Usage'], tokenRows(tokens.shadow?.tokens, ['value'], plain))}
${input.readme ? `<section class="readme"><h2>README</h2>${miniMarkdown(input.readme)}</section>` : ''}
</main>
${input.hasCover ? `<script>(function(){var c=document.querySelector('.cover'),f=c.querySelector('iframe');function fit(){f.style.transform='scale('+c.clientWidth/960+')'}fit();addEventListener('resize',fit)})();</script>` : ''}
</body>
</html>
`;
}

/** Writes claude/view.html (and claude/cover.html with the tokens inlined); false when the system has no Claude-format files. */
async function writeClaudeView(from: string, to: string, tokensCss: string | undefined): Promise<boolean> {
  let tokens: ClaudeTokens;
  try {
    tokens = JSON.parse(await fs.readFile(path.join(from, 'tokens.json'), 'utf8')) as ClaudeTokens;
  } catch {
    return false;
  }
  const readme = await fs.readFile(path.join(from, 'README.md'), 'utf8').catch(() => '');
  const cover = await fs.readFile(path.join(from, 'components/Cover/preview.html'), 'utf8').catch(() => undefined);
  const hasCover = cover !== undefined && tokensCss !== undefined;
  if (hasCover) await fs.writeFile(path.join(to, 'cover.html'), noindexFrame(withTokens(cover, tokensCss)));
  await fs.writeFile(path.join(to, 'view.html'), noindexFrame(renderClaudeView({ tokens, readme, hasCover })));
  return true;
}

// ── Content ───────────────────────────────────────────────────────────────

function oneLine(text: string, max = 220): string {
  const s = text.replace(/\s+/g, ' ').trim();
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;
}

/** The example's folder name, unique across examples: examples/<slug>/example.html. */
export function exampleSlug(exampleArtifactPath: string): string {
  return path.posix.basename(path.posix.dirname(exampleArtifactPath));
}

/** Readable tags for an example: its mode, and its category with dashes as spaces. */
export function exampleTags(s: Pick<SkillSummary, 'mode' | 'category'>): string[] {
  // Films (mode video) share one Motion filter chip (openspec add-motion-examples).
  const tags = [s.mode === 'prototype' ? 'page' : s.mode === 'video' ? 'motion' : s.mode];
  if (s.category && s.category !== s.mode) tags.push(s.category.replace(/-/g, ' '));
  return [...new Set(tags)];
}

export function designSystemTags(detail: Pick<DesignSystemDetail, 'category'>, descriptor: Descriptor | undefined): string[] {
  const tags = [...(descriptor?.moods ?? []).slice(0, 3), ...(descriptor?.industries ?? []).slice(0, 2)];
  if (!tags.length && detail.category) tags.push(detail.category.toLowerCase());
  return [...new Set(tags)];
}

/** The tokens as the kit applies them: the bundled tokens.css plus the local override. */
function kitTokensCss(detail: DesignSystemDetail): string | undefined {
  if (detail.tokensCss === undefined) return undefined;
  return detail.tokensOverrideCss ? `${detail.tokensCss}\n${detail.tokensOverrideCss}` : detail.tokensCss;
}

/** The cover reads the system's CSS variables, which Claude's page supplies; standalone it needs them inlined. */
export function withTokens(html: string, tokensCss: string): string {
  const style = `<style>${tokensCss.replace(/<\/style/gi, '<\\/style')}</style>`;
  return /<\/head>/i.test(html) ? html.replace(/<\/head>/i, `${style}</head>`) : `${style}${html}`;
}

/** Packaged systems carry a boilerplate summary; their DESIGN.md's blockquote says what they are. */
export function designSystemSummary(summary: string, designMd: string): string {
  if (!/^Bundled OpenDesign package\b/i.test(summary)) return summary;
  const lines = designMd.split(/\r?\n/);
  const start = lines.findIndex((l) => l.trim().startsWith('#'));
  const quote: string[] = [];
  for (let i = start + 1; i < lines.length; i++) {
    const t = lines[i].trim();
    if (!t && !quote.length) continue;
    if (!t.startsWith('>')) break;
    const line = t.replace(/^>\s?/, '').trim();
    if (!/^category\s*:/i.test(line)) quote.push(line);
  }
  return oneLine(quote.join(' ')) || summary;
}

/** Upstream examples without a display name are named by their folder: "magazine-poster" reads as "Magazine poster". */
export function exampleTitle(name: string, slug: string): string {
  if (name !== slug) return name;
  const words = slug.replace(/-/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

async function listFiles(dir: string, base = dir): Promise<string[]> {
  const out: string[] = [];
  let entries: import('node:fs').Dirent[];
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await listFiles(p, base)));
    else out.push(path.relative(base, p).split(path.sep).join('/'));
  }
  return out.sort();
}

/** A source-file example's files to offer: everything in its folder except the baked render and catalog files. */
async function exampleSourceFiles(index: ContentIndex, id: string): Promise<string[]> {
  const skill = await index.getSkill(id);
  if (!skill?.exampleSource || !skill.exampleArtifactPath) return [];
  const folder = path.join(ASSETS, path.dirname(skill.exampleArtifactPath));
  const skip = new Set(['example.html', 'SKILL.md', 'open-design.json', '.od-local-overlay']);
  return (await listFiles(folder)).filter((f) => !skip.has(f)).sort();
}

async function copyFiles(from: string, to: string, files: string[]): Promise<void> {
  for (const f of files) {
    await fs.mkdir(path.dirname(path.join(to, f)), { recursive: true });
    await fs.copyFile(path.join(from, f), path.join(to, f));
  }
}

// ── Thumbnails ────────────────────────────────────────────────────────────

/** `shoot` saves the thumbnail and returns the full-size screenshot, for the link preview. */
type Shooter = { shoot(html: string, file: string, size?: { width: number; height: number; out: number }): Promise<Buffer | undefined>; close(): Promise<void> };

async function startShooter(log: (m: string) => void): Promise<Shooter | undefined> {
  const found = await findBrowser();
  if (!found.ok) {
    log(`No browser for thumbnails (${found.message}); cards fall back to color swatches.`);
    return undefined;
  }
  const puppeteer = await import('puppeteer-core');
  const browser = await puppeteer.launch({ executablePath: found.executablePath, headless: true, args: ['--hide-scrollbars'] });
  return {
    async shoot(html, file, size = THUMB) {
      const tab = await browser.newPage();
      try {
        await tab.setViewport({ width: size.width, height: size.height, deviceScaleFactor: 1 });
        // 'load' waits for fonts and images in the page; a stalled remote asset only delays the shot.
        await tab.setContent(html, { waitUntil: 'load', timeout: 20_000 }).catch(() => undefined);
        await tab.evaluate(() => document.fonts.ready).catch(() => undefined);
        await new Promise((r) => setTimeout(r, 400));
        // A fixed clip, so the shot is exactly the viewport whatever the browser's window does.
        const png = await tab.screenshot({ type: 'png', clip: { x: 0, y: 0, width: size.width, height: size.height } });
        await fs.mkdir(path.dirname(file), { recursive: true });
        await sharp(png).resize(size.out, Math.round(size.out * (size.height / size.width)), { fit: 'cover', position: 'top' }).webp({ quality: 78 }).toFile(file);
        return Buffer.from(png);
      } catch (err) {
        log(`Thumbnail failed for ${path.basename(file)}: ${err instanceof Error ? err.message : String(err)}`);
        return undefined;
      } finally {
        await tab.close().catch(() => undefined);
      }
    },
    close: () => browser.close(),
  };
}

/** A hub's link-preview picture, a mosaic of its first nine designs; its path from the site root. */
async function hubPicture(out: string, hub: 'design-systems' | 'examples', items: GalleryItem[]): Promise<string | undefined> {
  const rel = `${hub}/og/_hub.jpg`;
  const pictures = items.flatMap((i) => (i.og ? [path.join(out, hub, 'og', i.og)] : []));
  return (await ogMosaic(pictures, path.join(out, rel))) ? rel : undefined;
}

// ── Build ─────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  const opts = parseArgs(process.argv.slice(2));
  const log = (m: string): void => console.log(m);
  const site = await loadGallerySite(path.join(ROOT, 'packages/content/local'));
  Object.assign(opts, publicSettings(site, opts));
  if (site?.live) log(`The gallery is live at ${site.url} (gallery-site.json): building every design system and example, open to search engines.`);
  const assetsRel = path.relative(ROOT, ASSETS).split(path.sep).join('/');
  const firstRelease = firstReleases(ROOT, assetsRel);
  const share = (at: string, image?: string): PageShare => ({ baseUrl: opts.baseUrl, path: at, ...(image ? { image } : {}) });
  const index = new ContentIndex(ASSETS);
  const pilot = JSON.parse(await fs.readFile(PILOT, 'utf8')) as { designSystems: string[]; examples: string[] };
  const descriptors = (JSON.parse(await fs.readFile(DESCRIPTORS, 'utf8')) as { systems: Record<string, Descriptor> }).systems;

  const dsIds = opts.all ? (await index.listDesignSystems()).filter(hasGalleryPage).map((s) => s.id).sort() : pilot.designSystems;
  const remixable = await index.listSkills(undefined, undefined, undefined, true);
  const examples = opts.all ? remixable.filter((s) => s.exampleArtifactPath) : pilot.examples.map((id) => remixable.find((s) => s.id === id)).filter((s): s is SkillSummary => !!s);
  const missing = opts.all ? [] : pilot.examples.filter((id) => !remixable.some((s) => s.id === id));
  if (missing.length) throw new Error(`gallery/pilot.json names examples that aren't remixable: ${missing.join(', ')}`);

  await fs.rm(opts.out, { recursive: true, force: true });
  const shooter = opts.thumbs ? await startShooter(log) : undefined;
  try {
    // Design systems
    const dsItems: GalleryItem[] = [];
    const dsRecords: DesignSystemRecord[] = [];
    for (const id of dsIds) {
      if (id === COMPARE_SLUG) throw new Error(`A bundled design system can't be called "${COMPARE_SLUG}": the gallery's compare page lives at design-systems/${COMPARE_SLUG}/.`);
      const detail = await index.getDesignSystem(id);
      if (!detail) throw new Error(`No bundled design system "${id}".`);
      const tile = designSystemTile(detail, undefined);
      const item: GalleryItem = { slug: id, title: detail.name, summary: designSystemSummary(tile.summary, detail.body), tags: designSystemTags(detail, descriptors[id]), swatches: tile.swatches };
      const dir = path.join(opts.out, 'design-systems', id);
      await fs.mkdir(dir, { recursive: true });
      const preview = await buildDesignSystemPreview(index, id);
      if (!preview.ok) throw new Error(preview.message);
      await fs.writeFile(path.join(dir, 'preview.html'), noindexFrame(preview.preview.html));
      await fs.writeFile(path.join(dir, 'showcase.html'), noindexFrame(renderDesignSystemPreviewTab(detail, 'showcase')));
      const sheet = await readComponentSheet(detail);
      if (sheet) await fs.writeFile(path.join(dir, 'components.html'), noindexFrame(componentSheetWithTokens(sheet, detail)));
      const claudeFrom = path.join(CLAUDE_DS, id, 'project');
      const claudeFiles = await listFiles(claudeFrom);
      await copyFiles(claudeFrom, path.join(dir, 'claude'), claudeFiles);
      const claudeView = await writeClaudeView(claudeFrom, path.join(dir, 'claude'), kitTokensCss(detail));
      const kitFiles: string[] = [];
      await fs.mkdir(path.join(dir, 'kit'), { recursive: true });
      await fs.writeFile(path.join(dir, 'kit', 'DESIGN.md'), detail.body);
      kitFiles.push('DESIGN.md');
      if (detail.tokensCss !== undefined) {
        await fs.writeFile(path.join(dir, 'kit', 'tokens.css'), kitTokensCss(detail)!);
        kitFiles.push('tokens.css');
      }
      const thumbFile = path.join(opts.out, 'design-systems', 'thumbs', `${id}.webp`);
      const coverHtml = claudeFiles.includes('components/Cover/preview.html') ? await fs.readFile(path.join(claudeFrom, 'components/Cover/preview.html'), 'utf8') : undefined;
      const shot = coverHtml && detail.tokensCss !== undefined ? withTokens(coverHtml, kitTokensCss(detail)!) : undefined;
      const cover = shooter && shot ? await shooter.shoot(shot, thumbFile, COVER) : undefined;
      if (cover) {
        item.thumb = `${id}.webp`;
        item.og = `${id}.jpg`;
        await ogFromCover(cover, item.swatches, path.join(opts.out, 'design-systems', 'og', item.og));
      }
      const record: DesignSystemRecord = { item, id, claudeFiles, kitFiles, claudeView, components: !!sheet, firstRelease: firstRelease(`${assetsRel}/design-systems/${id}/DESIGN.md`) };
      await fs.writeFile(path.join(dir, 'index.html'), renderDesignSystemSpoke({ ...record, index: opts.index, share: share(`design-systems/${id}/`, item.og && `design-systems/og/${item.og}`) }));
      dsItems.push(item);
      dsRecords.push(record);
    }
    const dsShare = await hubPicture(opts.out, 'design-systems', dsItems);
    await fs.writeFile(
      path.join(opts.out, 'design-systems', 'index.html'),
      renderHub({ kind: 'design-systems', title: 'Design systems', lede: 'Each one sets colors, type and spacing as tokens. Open one to see it, then use it with Feima Design or add it to Claude Design.', items: dsItems, index: opts.index, share: share('design-systems/', dsShare) }),
    );
    await fs.mkdir(path.join(opts.out, 'design-systems', COMPARE_SLUG), { recursive: true });
    await fs.writeFile(path.join(opts.out, 'design-systems', COMPARE_SLUG, 'index.html'), renderComparePage({ entries: dsItems.map((i) => ({ id: i.slug, title: i.title, swatches: i.swatches })), index: opts.index, share: share(`design-systems/${COMPARE_SLUG}/`, dsShare) }));
    log(`Design systems: ${dsItems.length} (${dsItems.filter((i) => i.thumb).length} thumbnails), plus the compare page`);

    // Examples
    const exItems: GalleryItem[] = [];
    const exRecords: ExampleRecord[] = [];
    const leftOut: string[] = [];
    for (const s of examples) {
      const rel = s.exampleArtifactPath!;
      const slug = exampleSlug(rel);
      const item: GalleryItem = { slug, title: exampleTitle(s.name, slug), summary: oneLine(s.description), tags: exampleTags(s), swatches: [], ...(s.galleryTier === 'featured' ? { featured: true } : {}) };
      const dir = path.join(opts.out, 'examples', slug);
      await fs.mkdir(dir, { recursive: true });
      const built = await buildExamplePreview(index, ASSETS, s.id);
      const html = built.ok ? built.preview.html : undefined;
      if (html) await fs.writeFile(path.join(dir, 'preview.html'), noindexFrame(html));
      item.motion = await copyMotionPreview(path.join(ASSETS, path.dirname(rel)), path.join(opts.out, 'examples', 'thumbs'), slug);
      const shot = !item.motion && html && shooter ? await shooter.shoot(html, path.join(opts.out, 'examples', 'thumbs', `${slug}.webp`)) : undefined;
      if (shot) item.thumb = `${slug}.webp`;
      const picture = shot ?? (item.motion && opts.thumbs ? path.join(opts.out, 'examples', 'thumbs', item.motion.poster) : undefined);
      if (picture) {
        item.og = `${slug}.jpg`;
        await ogFromPicture(picture, path.join(opts.out, 'examples', 'og', item.og));
      }
      const sourcePath = path.relative(ROOT, path.join(ASSETS, rel)).split(path.sep).join('/');
      const sourceFiles = await exampleSourceFiles(index, s.id);
      if (sourceFiles.length) await copyFiles(path.join(ASSETS, path.dirname(rel)), path.join(dir, 'source'), sourceFiles);
      const plan: ExampleArtifactPlan = html && built.ok ? planExampleArtifact(html, built.externalDependencies) : { ok: false, reason: (built.ok ? built.preview.fallback : built.message) ?? 'no standalone page' };
      if (plan.ok) await fs.writeFile(path.join(dir, 'artifact.html'), html!);
      else leftOut.push(`${s.id}: ${plan.reason}`);
      const record: ExampleRecord = { item, id: s.id, examplePrompt: s.examplePrompt?.trim() || undefined, sourcePath, hasPreview: !!html, ...(sourceFiles.length ? { sourceFiles } : {}), ...(plan.ok ? { artifact: plan.artifact } : {}), firstRelease: firstRelease(sourcePath) };
      const artifactUrl = opts.baseUrl ? new URL(`examples/${slug}/artifact.html`, opts.baseUrl).href : `examples/${slug}/artifact.html`;
      await fs.writeFile(path.join(dir, 'index.html'), renderExampleSpoke({ ...record, index: opts.index, share: share(`examples/${slug}/`, item.og && `examples/og/${item.og}`), artifact: plan.ok ? { ...plan.artifact, url: artifactUrl } : undefined }));
      exItems.push(item);
      exRecords.push(record);
    }
    const exShare = await hubPicture(opts.out, 'examples', exItems);
    await fs.writeFile(
      path.join(opts.out, 'examples', 'index.html'),
      renderHub({
        kind: 'examples',
        title: 'Examples',
        lede: 'Finished designs made with Feima Design. Open one to see it full size, then remix it with the kit or take its brief into Claude.',
        items: exItems,
        share: share('examples/', exShare),
        index: opts.index,
        hidden: (await index.listHiddenExamples()).map((h) => ({ id: h.id, title: exampleTitle(h.name, exampleSlug(h.exampleArtifactPath ?? h.id)), reason: h.galleryTierReason ?? 'Hidden.' })),
      }),
    );
    log(`Examples: ${exItems.length} (${exItems.filter((i) => i.thumb).length} thumbnails)`);
    const withArtifact = exRecords.filter((r) => r.artifact);
    const artifactBytes = withArtifact.reduce((n, r) => n + r.artifact!.bytes, 0);
    log(`Artifact pages: ${withArtifact.length} (${(artifactBytes / 1_000_000).toFixed(1)} MB), ${withArtifact.filter((r) => r.artifact!.routes.includes('claude-chat')).length} small enough for a claude.ai chat`);
    if (leftOut.length) log(`Left out of Claude artifacts:\n${leftOut.map((l) => `  ${l}`).join('\n')}`);

    await fs.writeFile(path.join(opts.out, 'gallery.json'), `${JSON.stringify(buildGalleryIndex({ baseUrl: opts.baseUrl, designSystems: dsRecords, examples: exRecords }), null, 2)}\n`);
    await fs.writeFile(path.join(opts.out, 'index.html'), renderLanding({ designSystems: dsItems.length, examples: exItems.length }, opts.index, share('', exShare ?? dsShare)));
    // Only while open to search engines: the hubs and design pages. The compare page is empty without its #ids.
    if (opts.index && opts.baseUrl) await fs.writeFile(path.join(opts.out, 'sitemap.xml'), sitemap(opts.baseUrl, ['', 'design-systems/', 'examples/', ...dsItems.map((i) => `design-systems/${i.slug}/`), ...exItems.map((i) => `examples/${i.slug}/`)]));
    // GitHub Pages: serve files as they are, no Jekyll.
    await fs.writeFile(path.join(opts.out, '.nojekyll'), '');
    log(`Wrote ${path.relative(ROOT, opts.out) || opts.out}`);
  } finally {
    await shooter?.close();
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
