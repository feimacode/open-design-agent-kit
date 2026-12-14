// The web menu (openspec add-menu-channels): the same menu.json as a
// phone-first page a QR code can open. Sections in a sticky nav, marks spelled
// out, a dietary filter, sold-out items shown as unavailable, and schema.org
// Menu data for search. One self-contained file, no scripts from elsewhere.
import type { BookStyle } from '../photobook/render';
import { getMark, markLabel } from './marks';
import { formatPrice, tr, currencySymbol, type MenuItem, type MenuPlan } from './plan';
import { escMenu as esc } from './render';

/** Diet marks the filter offers, when the menu uses them. */
export const FILTER_MARKS = ['v', 'vg', 'gf', 'df'] as const;

function priceLabel(item: MenuItem, plan: MenuPlan, heads?: string[]): string {
  if (item.marketPrice && !item.prices.length) return 'Market price';
  return item.prices.map((p, i) => `${heads && item.prices.length > 1 && heads[i] ? `${heads[i]} ` : ''}${formatPrice(p, plan)}`).join(' · ');
}

/** schema.org Menu JSON-LD: sections, items, offers and diets. Allergens stay out (no schema property states them). */
export function menuJsonLd(plan: MenuPlan, url?: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Menu',
    name: `${plan.restaurant} menu`,
    ...(url ? { url } : {}),
    inLanguage: plan.languages[0] ?? 'en',
    hasMenuSection: plan.sections.map((s) => ({
      '@type': 'MenuSection',
      name: s.title,
      ...(s.note ? { description: s.note } : {}),
      hasMenuItem: s.items.map((it) => {
        const diets = it.marks.map((m) => getMark(m)?.schemaDiet).filter((d): d is string => !!d);
        return {
          '@type': 'MenuItem',
          name: it.name,
          ...(it.description ? { description: it.description } : {}),
          ...(it.prices.length ? { offers: it.prices.map((p) => ({ '@type': 'Offer', price: p.toFixed(2), priceCurrency: plan.currency, ...(it.soldOut ? { availability: 'https://schema.org/SoldOut' } : {}) })) } : {}),
          ...(diets.length ? { suitableForDiet: diets } : {}),
          ...(it.kcal !== undefined ? { nutrition: { '@type': 'NutritionInformation', calories: `${it.kcal} calories` } } : {}),
        };
      }),
    })),
  };
}

const WEB_CSS = `
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:var(--font-body);background:var(--bg);color:var(--fg);font-size:17px;line-height:1.45}
.wm{max-width:640px;margin:0 auto;padding:0 16px 48px}
.wm-head{padding:28px 0 12px;text-align:center}
.wm-head h1{font-family:var(--font-display);font-size:32px;line-height:1.1}
.wm-head p{color:var(--muted);margin-top:4px}
.wm-nav{position:sticky;top:0;z-index:2;background:var(--bg);border-bottom:1px solid var(--border);display:flex;gap:4px;overflow-x:auto;padding:8px 0;scrollbar-width:none}
.wm-nav a{flex:none;color:var(--fg);text-decoration:none;padding:10px 14px;border-radius:999px;min-height:44px;display:inline-flex;align-items:center}
.wm-nav a:focus-visible,.wm-filter button:focus-visible,.wm-lang a:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.wm-filter{display:flex;flex-wrap:wrap;gap:8px;padding:12px 0}
.wm-filter button{font:inherit;font-size:15px;min-height:44px;padding:8px 14px;border-radius:999px;border:1px solid var(--border);background:var(--surface);color:var(--fg);cursor:pointer}
.wm-filter button[aria-pressed=true]{background:var(--accent);border-color:var(--accent);color:var(--bg)}
.wm-filter-note{font-size:14px;color:var(--muted);width:100%}
.wm-section{padding-top:20px;scroll-margin-top:64px}
.wm-section h2{font-family:var(--font-display);font-size:24px;color:var(--accent)}
.wm-section>p{color:var(--muted);font-style:italic}
.wm-item{display:flex;gap:12px;padding:12px 0;border-bottom:1px solid var(--border)}
.wm-item img{width:84px;height:84px;object-fit:cover;border-radius:6px;flex:none}
.wm-item>div{flex:1;min-width:0}
.wm-line{display:flex;gap:12px;align-items:baseline}
.wm-name{font-weight:600;flex:1}
.wm-price{font-variant-numeric:tabular-nums;white-space:nowrap}
.wm-desc{color:var(--muted);font-size:15px}
.wm-marks{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px;list-style:none}
.wm-marks li{font-size:13px;border:1px solid var(--border);border-radius:4px;padding:1px 6px}
.wm-sold{opacity:.55}.wm-sold .wm-price::after{content:" · Sold out"}
.wm-hidden{display:none}
.wm-foot{margin-top:28px;color:var(--muted);font-size:15px}
.wm-foot p{margin:4px 0}
.wm-lang{display:flex;gap:8px;justify-content:center;margin-top:8px}
.wm-lang a{color:var(--accent);min-height:44px;display:inline-flex;align-items:center;padding:0 8px}
.wm-updated{font-size:13px;margin-top:16px}
@media (prefers-reduced-motion:no-preference){html{scroll-behavior:smooth}}
`;

const WEB_JS = `(function(){
var on={};var btns=[].slice.call(document.querySelectorAll('.wm-filter button'));
function apply(){var want=Object.keys(on).filter(function(k){return on[k]});[].slice.call(document.querySelectorAll('.wm-item')).forEach(function(it){var m=(it.getAttribute('data-marks')||'').split(' ');var ok=want.every(function(w){return m.indexOf(w)>=0||(w==='v'&&m.indexOf('vg')>=0)});it.classList.toggle('wm-hidden',!ok)});
[].slice.call(document.querySelectorAll('.wm-section')).forEach(function(s){s.classList.toggle('wm-hidden',!s.querySelector('.wm-item:not(.wm-hidden)'))});
var n=document.querySelectorAll('.wm-item:not(.wm-hidden)').length;var live=document.getElementById('wm-count');if(live)live.textContent=want.length?n+' dishes shown':''}
btns.forEach(function(b){b.addEventListener('click',function(){var c=b.getAttribute('data-mark');on[c]=!on[c];b.setAttribute('aria-pressed',on[c]?'true':'false');apply()})});
var lang=new URLSearchParams(location.search).get('lang');if(lang){[].slice.call(document.querySelectorAll('[data-lang]')).forEach(function(el){el.hidden=el.getAttribute('data-lang')!==lang});}
})();`;

export interface WebMenuInput {
  plan: MenuPlan;
  style: BookStyle;
  photoSrc?: (item: MenuItem) => string | undefined;
  /** The published link, for the JSON-LD. */
  url?: string;
  updated?: string;
}

function itemsHtml(plan: MenuPlan, input: WebMenuInput, lang: string): string {
  return plan.sections
    .map((s) => {
      const items = s.items
        .map((it) => {
          const name = tr(it, lang, 'name', it.name)!;
          const desc = tr(it, lang, 'description', it.description);
          const img = input.photoSrc?.(it);
          const marks = it.marks.length ? `<ul class="wm-marks" aria-label="Marks">${it.marks.map((m) => `<li>${esc(markLabel(m, lang))}</li>`).join('')}</ul>` : '';
          const price = priceLabel(it, plan, s.priceHeads);
          return `<article class="wm-item${it.soldOut ? ' wm-sold' : ''}" data-od-menu-item="${esc(it.id)}" data-marks="${esc(it.marks.join(' '))}"${it.soldOut ? ' aria-disabled="true"' : ''}>${img ? `<img src="${esc(img)}" alt="${esc(name)}" loading="lazy">` : ''}<div><div class="wm-line"><h3 class="wm-name">${esc(name)}</h3><span class="wm-price" data-od-price="${it.prices.join('/') || 'MP'}" aria-label="${esc(`${price.replace(/[\d.]+/g, (n) => `${currencySymbol(plan.currency)}${n}`)}${it.soldOut ? ', sold out' : ''}`)}">${esc(price)}</span></div>${desc ? `<p class="wm-desc">${esc(desc)}</p>` : ''}${it.kcal !== undefined ? `<p class="wm-desc">${it.kcal} kcal</p>` : ''}${marks}</div></article>`;
        })
        .join('');
      const title = tr(s, lang, 'title', s.title)!;
      const note = tr(s, lang, 'note', s.note);
      return `<section class="wm-section" id="s-${esc(s.id)}" data-od-menu-section="${esc(s.id)}"><h2>${esc(title)}</h2>${note ? `<p>${esc(note)}</p>` : ''}${items}</section>`;
    })
    .join('');
}

export function renderWebMenu(input: WebMenuInput): string {
  const { plan, style } = input;
  const lang = plan.languages[0] ?? 'en';
  const used = new Set(plan.sections.flatMap((s) => s.items.flatMap((i) => i.marks)));
  const filters = FILTER_MARKS.filter((m) => used.has(m) || (m === 'v' && used.has('vg')));
  const filter = filters.length
    ? `<div class="wm-filter" role="group" aria-label="Show only">${filters.map((m) => `<button type="button" data-mark="${m}" aria-pressed="false">${esc(markLabel(m, lang))}</button>`).join('')}<p class="wm-filter-note">Marks come from the restaurant. Please confirm allergens with our team.</p><p id="wm-count" class="wm-filter-note" aria-live="polite"></p></div>`
    : '';
  const nav = `<nav class="wm-nav" aria-label="Sections">${plan.sections.map((s) => `<a href="#s-${esc(s.id)}">${esc(tr(s, lang, 'title', s.title)!)}</a>`).join('')}</nav>`;
  const bodies = plan.languages.length > 1 ? plan.languages.map((l, i) => `<div data-lang="${esc(l)}"${i ? ' hidden' : ''}>${itemsHtml(plan, input, l)}</div>`).join('') : itemsHtml(plan, input, lang);
  const langs = plan.languages.length > 1 ? `<p class="wm-lang">${plan.languages.map((l) => `<a href="?lang=${esc(l)}" hreflang="${esc(l)}">${esc(l.toUpperCase())}</a>`).join('')}</p>` : '';
  const i = plan.info;
  const foot = [plan.footer.allergens, plan.footer.kcal, plan.footer.note, i.hours, i.address, i.phone].filter((x): x is string => !!x).map((x) => `<p>${esc(x)}</p>`).join('');
  const ld = JSON.stringify(menuJsonLd(plan, input.url)).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="${esc(lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(plan.restaurant)} menu</title>
<meta name="description" content="${esc(`${plan.restaurant} menu${plan.tagline ? `: ${plan.tagline}` : ''}`)}">
<style>${style.imports.join('')}${style.rootCss}${WEB_CSS}</style>
<script type="application/ld+json">${ld}</script>
</head>
<body data-od-menu-web>
<main class="wm">
<header class="wm-head"><h1>${esc(plan.restaurant)}</h1>${plan.tagline ? `<p>${esc(plan.tagline)}</p>` : ''}${langs}</header>
${nav}
${filter}
${bodies}
<footer class="wm-foot">${foot}${input.updated ? `<p class="wm-updated">Updated ${esc(input.updated)}</p>` : ''}</footer>
</main>
<script>${WEB_JS}</script>
</body>
</html>
`;
}
