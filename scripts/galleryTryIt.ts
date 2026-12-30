// The Try it panel on a gallery design's page (openspec add-gallery-try-it): a visitor
// changes the words, colours and photo a design marks as slots and sees it change in
// the page's own sandboxed frame. Nothing is uploaded: values reach the frame by
// postMessage and travel on only in the page's link fragment and the remix prompt.

import { load } from 'cheerio';
import { declaredColours, TRY_VALUE_MAX } from '../packages/core/src/templates/tryValues';

/** The colours the panel offers, in this order, when the design declares them. */
const COLOUR_NAMES: Array<[string, string]> = [
  ['--accent', 'Accent colour'],
  ['--bg', 'Background'],
  ['--fg', 'Text colour'],
  ['--primary', 'Main colour'],
  ['--ink', 'Ink'],
  ['--paper', 'Paper'],
];
const COLOURS_MAX = 3;

export interface TryField {
  name: string;
  label: string;
  type: 'text' | 'image';
  /** A text slot's words now, line breaks kept. */
  text: string;
}

export interface TrySlots {
  fields: TryField[];
  colours: Array<{ name: string; label: string; value: string }>;
}

const label = (name: string): string => name.replace(/[-_]+/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

/** A design's slots the panel can change, or undefined when it has no text slot (no panel then). */
export function trySlots(html: string): TrySlots | undefined {
  const $ = load(html);
  const fields: TryField[] = [];
  const seen = new Set<string>();
  $('[data-od-field]').each((_, el) => {
    const name = ($(el).attr('data-od-field') ?? '').trim();
    const tag = ((el as { tagName?: string }).tagName ?? '').toLowerCase();
    if (!name || seen.has(name) || tag === 'a') return;
    seen.add(name);
    if (tag === 'img') {
      fields.push({ name, label: label(name), type: 'image', text: '' });
      return;
    }
    const copy = $(el).clone();
    copy.find('br').replaceWith('\n');
    const text = copy
      .text()
      .split('\n')
      .map((l) => l.replace(/\s+/g, ' ').trim())
      .join('\n')
      .trim();
    fields.push({ name, label: label(name), type: 'text', text });
  });
  if (!fields.some((f) => f.type === 'text')) return undefined;
  fields.sort((a, b) => (a.type === b.type ? 0 : a.type === 'image' ? 1 : -1));
  const declared = new Map(declaredColours(html).map((c) => [c.name, c.value]));
  const colours = COLOUR_NAMES.filter(([n]) => declared.has(n))
    .slice(0, COLOURS_MAX)
    .map(([name, l]) => ({ name, label: l, value: declared.get(name)! }));
  return { fields, colours };
}

/** Goes into the design's preview.html: applies what the page beside it sends, and nothing from anyone else. */
export const TRY_FRAME_JS = `<script>(function(){addEventListener('message',function(e){if(e.source!==parent||!e.data||e.data.type!=='od-try')return;var v=e.data.values||{};Object.keys(v).forEach(function(k){var x=String(v[k]);if(k.slice(0,2)==='--'){if(/^#[0-9a-f]{6}$/i.test(x))document.documentElement.style.setProperty(k,x);return}Array.prototype.forEach.call(document.querySelectorAll('[data-od-field]'),function(el){if(el.getAttribute('data-od-field')!==k)return;if(el.tagName==='IMG'){if(/^data:image\\/(png|jpeg|webp|gif);/.test(x)){el.removeAttribute('srcset');el.src=x}return}if(el.tagName==='A')return;el.textContent='';x.slice(0,${TRY_VALUE_MAX}).split(/\\r?\\n/).forEach(function(l,i){if(i)el.appendChild(document.createElement('br'));el.appendChild(document.createTextNode(l))})})})})})();</script>`;

/** preview.html with the listener at its end. */
export function withTryFrame(html: string): string {
  const at = html.search(/<\/body>/i);
  return at < 0 ? html + TRY_FRAME_JS : html.slice(0, at) + TRY_FRAME_JS + html.slice(at);
}

/** The remix prompt with the visitor's changed values; the agent passes them to remix_feima_design_example. */
export function triedRemixPrompt(base: string, values: Record<string, string>): string {
  return Object.keys(values).length ? `${base.replace(/\.$/, '')} with the values I tried in the gallery: ${JSON.stringify(values)}` : base;
}

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The panel, under the design. `remixPrompt` is the page's plain remix prompt. */
export function tryPanel(slots: TrySlots, remixPrompt: string, title: string): string {
  const photo = slots.fields.some((f) => f.type === 'image');
  const what = ['words', ...(slots.colours.length ? ['colours'] : []), ...(photo ? ['photo'] : [])];
  const fields = slots.fields
    .map((f) =>
      f.type === 'image'
        ? `<label>${esc(f.label)}<input type="file" accept="image/png,image/jpeg,image/webp" data-k="${esc(f.name)}" data-photo></label>`
        : `<label>${esc(f.label)}<textarea data-k="${esc(f.name)}" rows="${Math.min(3, f.text.split('\n').length)}" maxlength="${TRY_VALUE_MAX}">${esc(f.text)}</textarea></label>`,
    )
    .join('');
  const colours = slots.colours.map((c) => `<label class="colour"><input type="color" data-k="${esc(c.name)}" value="${esc(c.value)}">${esc(c.label)}</label>`).join('');
  const list = what.length > 1 ? `${what.slice(0, -1).join(', ')} and ${what[what.length - 1]}` : what[0];
  return `<details class="try" id="try" data-base="${esc(remixPrompt)}" data-title="${esc(title)}"><summary>Try it: change the ${list}</summary>
<p class="note">See it change here. Nothing leaves your browser${photo ? '; your photo stays on your device, and the assistant asks for it when you remix' : ''}. <strong>Remix this design</strong> then starts from your version.</p>
<div class="try-fields">${fields}</div>${colours ? `<div class="try-colours">${colours}</div>` : ''}
<p><button type="button" class="btn secondary" data-reset>Start over</button> <button type="button" class="btn secondary" popovertarget="remix">Remix your version</button></p></details>`;
}

export const TRY_IT_CSS = `.try{margin-top:18px;border:1px solid var(--line);border-radius:14px;padding:12px 16px;background:var(--panel)}
.try summary{cursor:pointer;font-weight:600;color:var(--strong)}
.try[open] summary{margin-bottom:10px}
.try .note{margin:0 0 12px;font-size:14px}
.try-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr));gap:12px}
.try label{display:grid;gap:6px;font-size:14px;font-weight:600}
.try textarea{font:15px/1.4 var(--font);padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--text);resize:vertical}
.try-colours{display:flex;flex-wrap:wrap;gap:16px;margin-top:12px}
.try label.colour{display:flex;align-items:center;gap:8px;font-weight:500}
.try input[type=color]{width:40px;height:32px;padding:0;border:1px solid var(--line);border-radius:6px;background:none}`;

/**
 * Sends the visitor's values to the design's frame (turning a pictured design into its live
 * page first), keeps the remix prompt and its Open links in step, and keeps the values in
 * the link's fragment so a shared or reloaded link shows them again.
 */
export const TRY_IT_JS = `(function(){var d=document.getElementById('try');if(!d)return;var base=d.getAttribute('data-base'),inputs=Array.prototype.slice.call(d.querySelectorAll('[data-k]')),orig={},touched={},photo={},fr;
inputs.forEach(function(i){if(!i.hasAttribute('data-photo'))orig[i.getAttribute('data-k')]=i.value});
function frame(){if(fr)return fr;fr=document.querySelector('.stage iframe');if(fr)return fr;var st=document.querySelector('.stage');if(!st)return null;st.className='stage framed';st.innerHTML='';fr=document.createElement('iframe');fr.className='whole';fr.src='preview.html';fr.title=d.getAttribute('data-title')+' preview';fr.setAttribute('sandbox','allow-scripts');fr.addEventListener('load',send);st.appendChild(fr);var n=st.nextElementSibling;if(n&&n.classList.contains('under'))n.hidden=true;return fr}
function changed(){var o={};inputs.forEach(function(i){var k=i.getAttribute('data-k');if(k in orig&&i.value!==orig[k])o[k]=i.value});return o}
function send(){var f=frame();if(!f||!f.contentWindow)return;var v={};Object.keys(touched).forEach(function(k){v[k]=d.querySelector('[data-k="'+k+'"]').value});Object.keys(photo).forEach(function(k){v[k]=photo[k]});f.contentWindow.postMessage({type:'od-try',values:v},'*')}
function prompt(){var c=changed(),n=Object.keys(c).length,text=n?base.replace(/\\.$/,'')+' with the values I tried in the gallery: '+JSON.stringify(c):base,pre=document.getElementById('p-remix');if(pre){pre.textContent=text;var links=pre.nextElementSibling&&pre.nextElementSibling.querySelectorAll('a[href*="?q="]');Array.prototype.forEach.call(links||[],function(a){var h=a.getAttribute('href');a.setAttribute('href',h.slice(0,h.indexOf('?q=')+3)+encodeURIComponent(text))})}
history.replaceState(null,'',n?'#try='+encodeURIComponent(JSON.stringify(c)):location.pathname+location.search)}
inputs.forEach(function(i){var k=i.getAttribute('data-k');if(i.hasAttribute('data-photo')){i.addEventListener('change',function(){var file=i.files&&i.files[0];if(!file)return;var r=new FileReader();r.onload=function(){photo[k]=r.result;send()};r.readAsDataURL(file)})}else i.addEventListener('input',function(){touched[k]=1;send();prompt()})});
d.querySelector('[data-reset]').addEventListener('click',function(){inputs.forEach(function(i){var k=i.getAttribute('data-k');i.value=k in orig?orig[k]:''});touched={};photo={};var f=document.querySelector('.stage iframe');if(f)f.src=f.src;prompt()});
var m=/^#try=(.*)$/.exec(location.hash);if(m){try{var v=JSON.parse(decodeURIComponent(m[1]));Object.keys(v).forEach(function(k){var i=d.querySelector('[data-k="'+k.replace(/"/g,'')+'"]');if(i&&k in orig&&typeof v[k]==='string'){i.value=v[k];touched[k]=1}});d.open=true;prompt();var f=frame();if(f){f.addEventListener('load',send);send()}}catch(e){}}})();`;
