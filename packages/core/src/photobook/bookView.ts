// The book's own spread view (openspec add-photo-book-mode): a small,
// dependency-free script and screen-only styles written into every rendered
// photo book, so a book shows one spread at a time, fitted to the window, in
// every place it opens (the browser preview, the inline preview, VS Code,
// the hosted viewer, published links and the standalone file). Print is
// untouched: the styles are screen-only, and machine renders (checks,
// print) open the book with #pages, which leaves every page showing.
//
// Talks to a preview around it with window messages: it posts
// { odBook: 'state', ... } to its parent after every change, and takes
// { odBook: 'go', index } or { odBook: 'go', anchor: { photo?, spread?, page? } },
// { odBook: 'go' | 'prev' | 'next' | 'play' | 'overview' | 'all' | 'hello' } and
// { odBook: 'badges', badges: { [row index]: count } } or
// { odBook: 'badges', anchors: [{ spread } | { page }] } (one per open comment) for the strip's badges.

/** Screen-only styles for the spread view. */
export const BOOK_VIEW_CSS = `@media screen{
.od-bv{overflow-x:hidden}
.od-bv .book{min-height:100vh;justify-content:center;padding:24px 16px calc(var(--od-chrome,128px) + 12px);gap:0}
.od-bv:not(.od-bv-all) .book>.row:not(.is-current){display:none}
.od-bv:not(.od-bv-all) .book>.row.is-current{zoom:var(--od-z,1)}
.od-bv.od-bv-all .book{gap:28px}
.od-bv.od-bv-all .od-bv-strip{display:none}
.od-bv-bar,.od-bv-strip{position:fixed;left:0;right:0;z-index:20;font:13px/1.2 system-ui,sans-serif;color:#222}
.od-bv-bar{bottom:76px;display:flex;justify-content:center;align-items:center;gap:6px;padding:6px}
.od-bv.od-bv-all .od-bv-bar{bottom:0;background:rgba(207,202,194,.92)}
.od-bv-bar button,.od-bv-bar select{font:inherit;color:inherit;background:#fff;border:1px solid rgba(0,0,0,.16);border-radius:8px;min-height:32px;padding:4px 10px;cursor:pointer}
.od-bv-bar button[aria-pressed="true"]{background:#222;color:#fff}
.od-bv-bar button:disabled{opacity:.4;cursor:default}
.od-bv-bar button:focus-visible,.od-bv-strip button:focus-visible,.od-bv-overview button:focus-visible{outline:2px solid #1a5cff;outline-offset:2px}
.od-bv-label{min-width:14em;text-align:center;font-variant-numeric:tabular-nums}
@media (max-width:640px){.od-bv-bar{flex-wrap:wrap;gap:4px}.od-bv-label{order:-1;flex-basis:100%;min-width:0}.od-bv-bar select{display:none}}
.od-bv-strip{bottom:0;height:76px;display:flex;gap:8px;align-items:center;overflow-x:auto;padding:8px 16px;background:rgba(207,202,194,.92);border-top:1px solid rgba(0,0,0,.1)}
.od-bv-chap{flex:none;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:#555;padding:0 4px;writing-mode:vertical-rl;transform:rotate(180deg)}
.od-bv-thumb{flex:none;position:relative;padding:0;border:2px solid transparent;border-radius:3px;background:none;cursor:pointer;line-height:0}
.od-bv-thumb.is-current{border-color:#1a5cff}
.od-bv-thumb[data-badge]::after{content:attr(data-badge);position:absolute;top:-6px;right:-6px;min-width:16px;height:16px;border-radius:8px;background:#c62828;color:#fff;font:600 10px/16px system-ui,sans-serif;text-align:center;padding:0 4px}
.od-bv-thumb .row{zoom:var(--od-tz,.1);box-shadow:none;pointer-events:none}
.od-bv-overview{position:fixed;inset:0;z-index:30;overflow:auto;background:#cfcac2;padding:24px 24px 96px;font:13px/1.3 system-ui,sans-serif}
.od-bv-overview h2{font-size:13px;text-transform:uppercase;letter-spacing:.08em;color:#555;margin:20px 0 8px}
.od-bv-overview .od-bv-grid{display:flex;flex-wrap:wrap;gap:16px}
.od-bv-overview .od-bv-thumb .row{zoom:var(--od-oz,.25)}
.od-bv-overview .od-bv-thumb span{display:block;font:12px/1.6 system-ui,sans-serif;color:#333;text-align:left}
.od-bv .row.od-bv-in{animation:odBvFade .35s ease-out}
@media (prefers-reduced-motion:no-preference){.od-bv .row.od-bv-in.od-bv-turn{animation:odBvTurn .4s ease-out}}
@keyframes odBvFade{from{opacity:0}}
@keyframes odBvTurn{from{opacity:.2;transform:perspective(2400px) rotateY(-10deg);transform-origin:50% 50%}}
}
@media print{.od-bv-bar,.od-bv-strip,.od-bv-overview{display:none!important}}`;

/** The spread view script; it does nothing when the page opens with #pages. */
export const BOOK_VIEW_JS = `(function(){
var d=document,w=window,b=d.body,book=d.querySelector('.book');
if(!book||/(^|[#&])pages\\b/.test(location.hash))return;
var rows=[].slice.call(book.children).filter(function(r){return r.classList.contains('row')});
if(rows.length<2)return;
var n=rows.length,i=0,timer=0,zoom='fit',ov=false,all=false;
var rw=rows[0].offsetWidth,rh=rows[0].offsetHeight;
function lab(k){return rows[k].getAttribute('data-od-label')||('Page '+(k+1))}
function chap(k){return rows[k].getAttribute('data-od-chapter')||''}
function el(t,c,h){var e=d.createElement(t);if(c)e.className=c;if(h)e.innerHTML=h;e.setAttribute('data-od-inert','');return e}
b.classList.add('od-bv');
var bar=el('div','od-bv-bar','<button type="button" data-a="prev" aria-label="Previous spread" title="Previous (\\u2190)">\\u2039</button><span class="od-bv-label" aria-live="polite"></span><button type="button" data-a="next" aria-label="Next spread" title="Next (\\u2192)">\\u203a</button><button type="button" data-a="play" aria-pressed="false" title="Flip through">Play</button><select data-a="zoom" aria-label="Zoom"><option value="fit">Fit</option><option value="0.5">50%</option><option value="1">100%</option></select><button type="button" data-a="overview" aria-pressed="false" title="Every spread (O)">Overview</button><button type="button" data-a="all" aria-pressed="false" title="Every page in one scroll">All pages</button>');
bar.setAttribute('role','toolbar');bar.setAttribute('aria-label','Book');
var strip=el('nav','od-bv-strip');strip.setAttribute('aria-label','Spreads');
var over=el('div','od-bv-overview');over.hidden=true;over.setAttribute('role','dialog');over.setAttribute('aria-label','Every spread');
function thumb(k,big){var t=el('button','od-bv-thumb');t.type='button';t.setAttribute('data-i',k);t.setAttribute('aria-label',lab(k));t.title=lab(k);
var c=rows[k].cloneNode(true);c.classList.remove('is-current','od-bv-in','od-bv-turn');
[].forEach.call(c.querySelectorAll('*'),function(e){[].slice.call(e.attributes).forEach(function(a){if(/^data-od-|^id$/.test(a.name))e.removeAttribute(a.name)});if(e.tagName==='IMG')e.loading='lazy'});
[].slice.call(c.attributes).forEach(function(a){if(/^data-od-/.test(a.name))c.removeAttribute(a.name)});
t.appendChild(c);if(big){var s=d.createElement('span');s.textContent=lab(k);t.appendChild(s)}return t}
var last=null,grid=null;
rows.forEach(function(r,k){var c=chap(k);if(c!==last){var h=el('span','od-bv-chap');h.textContent=c||' ';if(c)strip.appendChild(h);var g=d.createElement('h2');g.textContent=c||(k===0?'Opening':'Closing');over.appendChild(g);grid=el('div','od-bv-grid');over.appendChild(grid);last=c}
strip.appendChild(thumb(k,false));grid.appendChild(thumb(k,true))});
b.appendChild(over);b.appendChild(strip);b.appendChild(bar);
b.style.setProperty('--od-tz',String(56/rh));b.style.setProperty('--od-oz',String(Math.min(240/rw,160/rh)));
var label=bar.querySelector('.od-bv-label');
function q(a){return bar.querySelector('[data-a="'+a+'"]')}
function fit(){var s=zoom==='fit'?Math.min((w.innerWidth-32)/rw,(w.innerHeight-48-(bar.offsetHeight+strip.offsetHeight))/rh,2):Number(zoom);b.style.setProperty('--od-z',String(Math.max(.05,s)));b.style.setProperty('--od-chrome',(bar.offsetHeight+(all?0:strip.offsetHeight))+'px')}
function post(){if(w.parent!==w)w.parent.postMessage({odBook:'state',index:i,total:n,label:lab(i),chapter:chap(i),playing:!!timer,overview:ov,all:all},'*')}
function show(k,anim){k=Math.max(0,Math.min(n-1,k));var moved=k!==i;i=k;
rows.forEach(function(r,j){r.classList.toggle('is-current',j===i)});
var r=rows[i];if(anim&&moved&&!all){r.classList.remove('od-bv-in','od-bv-turn');void r.offsetWidth;r.classList.add('od-bv-in','od-bv-turn');setTimeout(function(){r.classList.remove('od-bv-in','od-bv-turn')},450)}
label.textContent=lab(i)+(chap(i)?' \\u00b7 '+chap(i):'');q('prev').disabled=i===0;q('next').disabled=i===n-1;
[].forEach.call(d.querySelectorAll('.od-bv-thumb'),function(t){var on=Number(t.getAttribute('data-i'))===i;t.classList.toggle('is-current',on);if(on&&t.parentNode===strip&&t.scrollIntoView)t.scrollIntoView({block:'nearest',inline:'nearest'})});
if(all)rows[i].scrollIntoView({block:'start'});else fit();post()}
function stop(){if(timer){clearInterval(timer);timer=0;q('play').setAttribute('aria-pressed','false');q('play').textContent='Play';post()}}
function play(){if(timer)return stop();if(i===n-1)show(0,false);timer=setInterval(function(){if(i>=n-1)stop();else show(i+1,true)},3000);q('play').setAttribute('aria-pressed','true');q('play').textContent='Pause';post()}
function overview(on){ov=on===undefined?!ov:on;over.hidden=!ov;q('overview').setAttribute('aria-pressed',String(ov));if(ov){stop();var t=over.querySelector('.od-bv-thumb[data-i="'+i+'"]');if(t)t.focus()}post()}
function pages(on){all=on===undefined?!all:on;b.classList.toggle('od-bv-all',all);q('all').setAttribute('aria-pressed',String(all));stop();show(i,false)}
bar.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('[data-a]');if(!a)return;var x=a.getAttribute('data-a');
if(x==='prev')show(i-1,true);else if(x==='next')show(i+1,true);else if(x==='play')play();else if(x==='overview')overview();else if(x==='all')pages()});
q('zoom').addEventListener('change',function(e){zoom=e.target.value;fit()});
function pick(e){var t=e.target.closest&&e.target.closest('.od-bv-thumb');if(!t)return;stop();if(ov)overview(false);if(all)pages(false);show(Number(t.getAttribute('data-i')),false)}
strip.addEventListener('click',pick);over.addEventListener('click',pick);
book.addEventListener('mouseenter',function(){if(timer)stop()});
d.addEventListener('keydown',function(e){if(e.metaKey||e.ctrlKey||e.altKey)return;var t=e.target;if(t&&/^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName))return;var k=e.key;
if(timer&&k!=='p'&&k!=='P')stop();
if(k==='ArrowRight'||k===']'){if(!all){show(i+1,true);e.preventDefault()}}else if(k==='ArrowLeft'||k==='['){if(!all){show(i-1,true);e.preventDefault()}}
else if(k==='Home'&&!all){show(0,false);e.preventDefault()}else if(k==='End'&&!all){show(n-1,false);e.preventDefault()}
else if(k==='o'||k==='O'){overview();e.preventDefault()}else if(k==='Escape'&&ov){overview(false);e.preventDefault()}});
w.addEventListener('message',function(e){var m=e.data;if(!m||e.source!==w.parent||typeof m.odBook!=='string')return;
if(m.odBook==='go'&&m.anchor&&typeof m.anchor==='object'){var a=m.anchor,el=(a.photo&&book.querySelector('img[data-od-photo="'+Number(a.photo)+'"]'))||(a.spread&&book.querySelector('[data-od-spread="'+Number(a.spread)+'"]'))||(a.page&&book.querySelector('[data-od-page="'+Number(a.page)+'"]'));var ri=el?rows.indexOf(el.closest('.row')):-1;if(ri>=0){stop();show(ri,false)}}
else if(m.odBook==='go'&&typeof m.index==='number'){stop();show(m.index,false)}else if(m.odBook==='prev')show(i-1,true);else if(m.odBook==='next')show(i+1,true);
else if(m.odBook==='play')play();else if(m.odBook==='overview')overview();else if(m.odBook==='all')pages();else if(m.odBook==='hello')post();
else if(m.odBook==='badges'&&Array.isArray(m.anchors)){var b={};m.anchors.forEach(function(a){var q=a&&a.spread?'[data-od-spread="'+Number(a.spread)+'"]':a&&a.page?'[data-od-page="'+Number(a.page)+'"]':null;var el=q&&book.querySelector(q);var i=el?rows.indexOf(el.closest('.row')):-1;if(i>=0)b[i]=(b[i]||0)+1});m={odBook:'badges',badges:b}}
if(m.odBook==='badges'&&m.badges&&typeof m.badges==='object')[].forEach.call(d.querySelectorAll('.od-bv-thumb'),function(t){var v=m.badges[t.getAttribute('data-i')];if(v)t.setAttribute('data-badge',String(v).slice(0,3));else t.removeAttribute('data-badge')})});
w.addEventListener('resize',fit);
var h=/(^|[#&])spread=(\\d+)/.exec(location.hash);show(h?Math.min(n-2,Number(h[2])):0,false);
})();`;
