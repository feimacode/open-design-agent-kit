// Menu boards (openspec add-menu-channels): the menu on a screen behind the
// counter. The fitting engine lays it out on 1 to 3 screens of the board
// format; this adds what a screen player needs: ?play shows one screen at a
// time, full window, rotating with a fade; the page reloads itself every 10
// minutes to pick up a new render; a small corner note says when it changed.
import { renderMenuHtml, type MenuRenderInput } from './render';
import { escMenu as esc } from './render';

export const BOARD_RELOAD_MINUTES = 10;

const BOARD_CSS = `
.od-updated{position:absolute;right:calc(var(--od-body) * .6);bottom:calc(var(--od-body) * .4);font-size:max(var(--od-min-mark),calc(var(--od-body) * .55));color:var(--muted)}
html.od-play,html.od-play body{background:#000;margin:0;overflow:hidden;width:100vw;height:100vh}
html.od-play .od-side{position:fixed;left:50%;top:50%;margin:0;transform-origin:center;opacity:0;transition:opacity .8s}
html.od-play .od-side.od-on{opacity:1}
@media (prefers-reduced-motion:reduce){html.od-play .od-side{transition:none}}
`;

function playJs(rotateSeconds: number): string {
  return `(function(){
var q=new URLSearchParams(location.search);setTimeout(function(){location.reload()},${BOARD_RELOAD_MINUTES * 60_000});
if(!q.has('play'))return;document.documentElement.classList.add('od-play');
function go(){var sides=[].slice.call(document.querySelectorAll('.od-side'));if(!sides.length)return;var i=0;
function fit(){sides.forEach(function(s){var k=Math.min(innerWidth/s.offsetWidth,innerHeight/s.offsetHeight);s.style.transform='translate(-50%,-50%) scale('+k+')'})}
fit();addEventListener('resize',fit);sides[0].classList.add('od-on');if(sides.length<2)return;
setInterval(function(){sides[i].classList.remove('od-on');i=(i+1)%sides.length;sides[i].classList.add('od-on')},${Math.max(4, rotateSeconds) * 1000})}
if(document.body.hasAttribute('data-od-fitted'))go();else addEventListener('load',function(){setTimeout(go,50)});
})();`;
}

export function renderMenuBoard(input: MenuRenderInput & { updated?: string; rotateSeconds?: number }): string {
  const html = renderMenuHtml(input);
  const bits = [input.plan.footer.allergens, input.updated ? `Updated ${input.updated}` : undefined].filter((x): x is string => !!x);
  const note = bits.length ? `<p class="od-updated">${bits.map(esc).join(' · ')}</p>` : '';
  return html
    .replace('</style>', `${BOARD_CSS}</style>`)
    .replace(/(<section class="od-side"[^>]*>)/g, `$1${note}`)
    .replace('</body>', `<script id="od-menu-play">${playJs(input.rotateSeconds ?? input.plan.board?.rotateSeconds ?? 12)}</script>\n</body>`);
}
