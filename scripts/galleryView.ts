// The slide view (openspec add-share-dialog-and-slide-view): a design, a collection or everything
// by a creator with nothing around it, one slide at a time. It's the page a shared link opens.
// Each slide is an element with its number as id in a row that snaps, so #2 opens the second
// one and swiping works without a script.
import { esc, iconTags, shareTags, type PageShare } from './galleryPublic';
import { shareButton, shareJson, type ShareData } from './galleryShare';

export interface Slide {
  /** From the view's own folder. */
  src: string;
  /** Width divided by height. */
  aspect: number;
  alt: string;
  /** The design it belongs to, when the slides are different designs. */
  design?: { title: string; href: string };
}

export interface GalleryView {
  title: string;
  /** Who made it, and their page. */
  by?: { name: string; href: string };
  /** The page this view belongs to, from the view's folder. */
  back: { href: string; label: string };
  /** Opens the remix prompt on the design's page. */
  remix?: string;
  slides: Slide[];
  /** Shown live when there are no slides: a web page fills the view, and a film or deck keeps its own size. */
  live?: { src: string; width?: number; aspect?: number };
  /** A picture for the colours behind the slides. */
  glow?: string;
  description: string;
  sharing: ShareData;
  share: PageShare;
  css: string;
  /** From the view's folder to the site's root. */
  root: string;
}

const icon = (d: string): string => `<svg width="22" height="22" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;

const VIEW_CSS = `
:root{--bg:#1b1a20;--panel:#28262f;--line:#45424f;--text:#e3e3e3;--strong:#fafafa;--muted:#b4b1bd;--chip:#3a3743;--accent:#fafafa;--accent-ink:#202020;--brand:#87ea5c;color-scheme:dark}
html,body{height:100%}
body{display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto;height:100dvh;overflow:hidden;background:var(--bg);isolation:isolate}
body::before{content:"";position:fixed;inset:-80px;z-index:-1;background:var(--glow,none) center/cover;filter:blur(70px) saturate(1.2);opacity:.4}
.bar{display:flex;align-items:center;gap:8px 16px;padding:10px max(16px,env(safe-area-inset-left))}
.bar .what{flex:1;min-width:0}
.bar h1{margin:0;font-size:17px;line-height:1.3;letter-spacing:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bar p{margin:0;font-size:14px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bar .btn{min-height:44px;align-items:center;flex:none}
.bar .to{display:grid;place-items:center;width:44px;height:44px;border-radius:50%;flex:none;color:var(--strong)}
.bar .to:hover,.pager button:hover{background:var(--chip)}
.slides{display:flex;margin:0;padding:0;list-style:none;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;scrollbar-width:none;overscroll-behavior-x:contain}
.slides::-webkit-scrollbar{display:none}
.slides:focus-visible{outline:2px solid var(--brand);outline-offset:-3px}
.slides li{flex:0 0 100%;min-width:0;height:100%;scroll-snap-align:center;scroll-snap-stop:always;display:grid;grid-template-rows:minmax(0,1fr) auto;justify-items:center;align-items:center;gap:10px;padding:6px clamp(12px,3vw,40px)}
.slides img{display:block;max-width:100%;max-height:100%;min-height:0;width:auto;height:auto;border-radius:6px;box-shadow:0 14px 50px rgba(0,0,0,.45)}
.slides li>a{font-size:15px;padding:6px 0;color:var(--strong)}
.live{display:grid;place-items:center;min-height:0;padding:6px clamp(12px,3vw,40px)}
.live .whole{width:100%;height:100%;border:0;border-radius:10px;background:#fff}
.live .fit{position:relative;overflow:hidden;aspect-ratio:var(--a);width:min(100%,calc((100dvh - 150px)*var(--a)));border-radius:6px;box-shadow:0 14px 50px rgba(0,0,0,.45)}
.live .fit iframe{position:absolute;left:0;top:0;border:0;background:#fff;transform-origin:0 0}
.pager{display:flex;align-items:center;justify-content:center;gap:6px;padding:8px 16px max(10px,env(safe-area-inset-bottom))}
.pager span{min-width:76px;text-align:center;font-weight:600;font-size:15px;color:var(--strong);font-variant-numeric:tabular-nums}
.pager button{display:grid;place-items:center;width:44px;height:44px;border:0;border-radius:50%;background:none;color:var(--strong);cursor:pointer}
.pager button:disabled{opacity:.35;cursor:default;background:none}
.pager button[hidden]{display:none}
:fullscreen .bar{display:none}
@media (max-width:640px){.bar{gap:6px;padding:8px}.bar .btn{padding:10px 12px}}
`;

const VIEW_JS = `(function(){var row=document.querySelector('.slides'),pager=document.querySelector('.pager'),full=document.getElementById('full'),fit=document.querySelector('.fit');
if(fit){var f=fit.querySelector('iframe'),w=Number(fit.dataset.w);new ResizeObserver(function(){f.style.transform='scale('+fit.clientWidth/w+')'}).observe(fit)}
if(document.fullscreenEnabled){full.hidden=false;full.addEventListener('click',function(){document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()});document.addEventListener('fullscreenchange',function(){full.setAttribute('aria-pressed',String(!!document.fullscreenElement))})}
if(!row||row.children.length<2)return;
var n=row.children.length,label=pager.querySelector('span'),prev=document.getElementById('prev'),next=document.getElementById('next'),still=matchMedia('(prefers-reduced-motion: reduce)'),now=0,t;
function mark(i){now=i;label.textContent=(i+1)+' of '+n;prev.disabled=i===0;next.disabled=i===n-1;[i-1,i+1].forEach(function(j){var p=row.children[j]&&row.children[j].querySelector('img');if(p)p.loading='eager'})}
function keep(){var h=now?'#'+(now+1):'';if(location.hash!==h)history.replaceState(null,'',h||location.pathname)}
function go(i,jump){i=Math.max(0,Math.min(n-1,i));mark(i);row.scrollTo({left:i*row.clientWidth,behavior:jump||still.matches?'instant':'smooth'});keep()}
function read(){var i=Number(location.hash.slice(1));if(i>=1&&i<=n)go(i-1,true)}
row.addEventListener('scroll',function(){clearTimeout(t);t=setTimeout(function(){mark(Math.round(row.scrollLeft/row.clientWidth));keep()},120)},{passive:true});
new ResizeObserver(function(){row.scrollTo({left:now*row.clientWidth,behavior:'instant'})}).observe(row);
prev.addEventListener('click',function(){go(now-1)});next.addEventListener('click',function(){go(now+1)});
document.addEventListener('keydown',function(e){if(e.metaKey||e.ctrlKey||e.altKey||document.querySelector('.sheet:popover-open'))return;var on=e.target.closest&&e.target.closest('button,a'),k=e.key;
if(k==='ArrowRight'||k==='PageDown'||(k===' '&&!on&&!e.shiftKey))go(now+1);else if(k==='ArrowLeft'||k==='PageUp'||(k===' '&&!on))go(now-1);else if(k==='Home')go(0);else if(k==='End')go(n-1);else if(k==='f'&&!full.hidden){full.click();return}else return;e.preventDefault()});
window.addEventListener('hashchange',read);mark(0);read()})();`;

export function renderView(v: GalleryView): string {
  const n = v.slides.length;
  const slide = (s: Slide, i: number): string =>
    `<li id="${i + 1}"><img src="${esc(s.src)}" alt="${esc(s.alt)}" width="1600" height="${Math.round(1600 / s.aspect)}"${i > 1 ? ' loading="lazy"' : ''} decoding="async">${s.design ? `<a href="${esc(s.design.href)}">${esc(s.design.title)}</a>` : ''}</li>`;
  const live = (l: NonNullable<GalleryView['live']>): string => {
    const frame = (attrs: string): string => `<iframe${attrs} src="${esc(l.src)}" title="${esc(v.title)}" sandbox="allow-scripts"></iframe>`;
    return `<div class="live">${l.width && l.aspect ? `<div class="fit" data-w="${l.width}" style="--a:${l.aspect.toFixed(4)}">${frame(` style="width:${l.width}px;height:${Math.round(l.width / l.aspect)}px"`)}</div>` : frame(' class="whole"')}</div>`;
  };
  const stage = n ? `<ol class="slides"${n > 1 ? ' tabindex="0" aria-label="Slides, scrolls sideways"' : ''}>${v.slides.map(slide).join('')}</ol>` : live(v.live!);
  const turn = (id: string, label: string, d: string): string => `<button type="button" id="${id}" aria-label="${label}">${icon(d)}</button>`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<title>${esc(v.title)}${v.by ? ` by ${esc(v.by.name)}` : ''} · Feima Design gallery</title>
<meta name="description" content="${esc(v.description)}">
${shareTags(v.by ? `${v.title} by ${v.by.name}` : v.title, v.description, v.share)}${iconTags(v.root)}<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Albert+Sans:wght@400;600;700&display=swap">
<style>${v.css}${VIEW_CSS}</style>
</head>
<body${v.glow ? ` style="--glow:url('${esc(v.glow)}')"` : ''}>
<header class="bar"><a class="to" href="${esc(v.back.href)}" aria-label="${esc(v.back.label)}" title="${esc(v.back.label)}">${icon('m15 18-6-6 6-6')}</a>
<div class="what"><h1>${esc(v.title)}</h1><p>${v.by ? `by <a href="${esc(v.by.href)}">${esc(v.by.name)}</a>, ` : ''}in the <a href="${esc(v.root)}">Feima Design gallery</a></p></div>
${v.remix ? `<a class="btn secondary" href="${esc(v.remix)}">Remix</a>` : ''}${shareButton(true)}</header>
<main style="display:contents">${stage}</main>
<div class="pager">${n > 1 ? `${turn('prev', 'Previous', 'm15 18-6-6 6-6')}<span role="status">1 of ${n}</span>${turn('next', 'Next', 'm9 18 6-6-6-6')}` : ''}<button type="button" id="full" aria-label="Full screen" aria-pressed="false" title="Full screen" hidden>${icon('M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5')}</button></div>
${shareJson({ ...v.sharing, slides: true })}
<script src="${esc(v.root)}share.js" defer></script>
<script>${VIEW_JS}</script>
</body>
</html>
`;
}
