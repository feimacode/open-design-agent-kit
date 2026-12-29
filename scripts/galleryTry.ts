// The gallery's "Try your design" page (openspec add-gallery-preview-skill): a
// person drops a design's folder and sees its card, its page and the readiness
// rules the browser can check, without an assistant and without uploading
// anything. The rules are the kit's own (galleryReadiness.ts), so the wording is
// the same as the gallery preview skill's.
import { COMMUNITY_KIND_LABELS } from '../packages/core/src/community/galleryPreview';
import { READINESS_RULES } from '../packages/core/src/community/galleryReadiness';
import { COMMUNITY_KINDS, COMMUNITY_LIMITS } from '../packages/core/src/community/communityRecords';

const json = (v: unknown): string => JSON.stringify(v).replace(/</g, '\\u003c');

/** The page's body; `page()` in build-gallery.ts adds the site around it. */
export function tryPageBody(guide: string): string {
  return `<h1 class="hero">Try your design</h1>
<p class="lede">See how a design will look in the gallery, and what to fix before you share it. It stays on your computer: nothing is uploaded.</p>
<p class="lede">The easiest way is to ask your assistant, with Feima Design on: <q>How will this look in the gallery?</q> It also runs the design check and a second opinion, which this page can't. Without an assistant, drop the design's folder here: the folder with <code>index.html</code>, <code>design.json</code> and <code>assets/</code>, as in <a href="${guide}#submit-a-design">Submit a design</a>. A zip needs unzipping first.</p>
<label class="drop" id="drop"><input type="file" id="pick" webkitdirectory multiple hidden><strong>Drop the folder here</strong><span>or choose it</span></label>
<div id="out" hidden>
<p class="verdict" id="verdict"></p>
<h2>Ready for the gallery?</h2>
<ol class="ready" id="ready"></ol>
<h2>The card in the grid</h2>
<ul class="grid try-grid"><li class="card"><span class="shot try-shot"><iframe id="thumb" title="Card picture" sandbox="allow-scripts" tabindex="-1"></iframe><span class="badges"><span class="badge theirs">Community</span></span><span class="foot"><span class="badge kind" id="kind"></span></span></span><span class="title" id="title"></span></li></ul>
<h2>The design's page</h2>
<iframe id="full" class="try-full" title="The design" sandbox="allow-scripts"></iframe>
</div>`;
}

export const TRY_CSS = `.drop{display:grid;place-items:center;gap:4px;min-height:180px;border:2px dashed #b8b8c0;border-radius:16px;cursor:pointer;text-align:center;padding:24px;margin:24px 0}.drop.over{border-color:#4f46e5;background:#4f46e510}.drop span{color:#5c5c66}
.verdict{display:inline-block;padding:4px 12px;border-radius:999px;font-weight:600;background:#f1f1f4}.verdict.yes{color:#13794a}.verdict.no{color:#b42318}
.ready{list-style:none;padding:0;display:grid;gap:8px}.ready>li{padding:10px 14px;border:1px solid #e3e3e8;border-radius:10px}.ready .state{display:block;font-size:.8rem;font-weight:700;text-transform:uppercase;letter-spacing:.04em}.ready .pass .state{color:#13794a}.ready .fail .state{color:#b42318}.ready .not-checked .state{color:#7a5d00}.ready .fix{color:#5c5c66;margin:4px 0 0}
.try-grid{list-style:none;padding:0;max-width:320px}.try-shot{position:relative;display:block;aspect-ratio:4/5;overflow:hidden;background:#fff}.try-shot iframe{position:absolute;inset:0;width:400%;height:400%;transform:scale(.25);transform-origin:0 0;border:0;pointer-events:none}
.try-full{display:block;width:100%;height:75vh;border:1px solid #e3e3e8;border-radius:14px;background:#fff}`;

/** The page's script: reads the folder, checks what the browser can, and draws the design from data addresses. */
export function tryPageScript(): string {
  const rules = READINESS_RULES.map((r) => ({ id: r.id, rule: r.rule, fix: r.fix, where: r.where }));
  return `(function(){var RULES=${json(rules)},KINDS=${json(COMMUNITY_KINDS)},LABELS=${json(COMMUNITY_KIND_LABELS)},LIM=${json(COMMUNITY_LIMITS)};
var drop=document.getElementById('drop'),pick=document.getElementById('pick'),out=document.getElementById('out');
var PIC=/\\.(png|jpe?g|webp|gif|avif|svg)$/i,TOP=['index.html','design.json','IMAGES.md','NOTICES.md','MOTION.md'];
function esc(v){return String(v).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function strip(files){var tops={};files.forEach(function(f){tops[f.path.split('/')[0]]=1});var k=Object.keys(tops);if(k.length===1&&files.every(function(f){return f.path.indexOf('/')>0}))files.forEach(function(f){f.path=f.path.slice(k[0].length+1)});return files.filter(function(f){return f.path&&!/(^|\\/)\\.|(^|\\/)__MACOSX\\//.test(f.path)})}
function walk(entry,at,list){return new Promise(function(done){if(entry.isFile){entry.file(function(f){list.push({path:at+entry.name,file:f});done()},function(){done()})}else if(entry.isDirectory){var r=entry.createReader(),all=[];(function more(){r.readEntries(function(es){if(!es.length){Promise.all(all.map(function(e){return walk(e,at+entry.name+'/',list)})).then(function(){done()})}else{all=all.concat([].slice.call(es));more()}},function(){done()})})()}else done()})}
function text(f){return f.file.text()}
function check(files){var found={details:[],files:[],size:[],pictures:[],safe:[]},has=function(p){return files.some(function(f){return f.path===p})};
if(!has('index.html'))found.files.push('index.html: missing');
files.forEach(function(f){if(f.path.indexOf('/')<0&&TOP.indexOf(f.path)<0)found.files.push(f.path+': only '+TOP.join(', ')+' go at the top; the rest goes in assets/');else if(f.path.indexOf('/')>=0&&(f.path.indexOf('assets/')!==0||/\\.html$/i.test(f.path)))found.files.push(f.path+': files other than the page go in assets/, and there is one page')});
var pics=files.filter(function(f){return PIC.test(f.path)}),pk=pics.reduce(function(n,f){return n+f.file.size},0),tk=files.reduce(function(n,f){return n+f.file.size},0),kb=function(n){return Math.ceil(n/1024)+' KB'};
if(pk>LIM.pictures)found.size.push('pictures total '+kb(pk)+'; at most '+kb(LIM.pictures));if(tk>LIM.total)found.size.push('files total '+kb(tk)+'; at most '+kb(LIM.total));
var jobs=[],rec={};var dj=files.filter(function(f){return f.path==='design.json'})[0];
if(!dj)found.details.push('design.json: missing; it has the title, description, kind and brief');else jobs.push(text(dj).then(function(t){try{rec=JSON.parse(t)}catch(e){found.details.push('design.json: not valid JSON');return}
function len(k,max,min){var v=rec[k];if(typeof v!=='string'||!v.trim())found.details.push(k+': missing');else if(v.trim().length>max)found.details.push(k+': at most '+max+' characters');else if(min&&v.trim().length<min)found.details.push(k+': at least '+min+' characters')}
len('title',LIM.title);len('description',LIM.description,20);len('brief',LIM.brief,20);if(KINDS.indexOf(rec.kind)<0)found.details.push('kind: one of '+KINDS.join(', '))}));
var im=files.filter(function(f){return f.path==='IMAGES.md'})[0];
jobs.push((im?text(im):Promise.resolve(null)).then(function(t){if(!pics.length)return;if(t===null){found.pictures.push('IMAGES.md: missing; it lists every picture with its source and licence, or its model, prompt and date');return}var parts=t.split(/^#{2,}\\s+/m).slice(1);pics.forEach(function(f){var part=parts.filter(function(p){return p.split('\\n',1)[0].replace(/\`/g,'').trim()===f.path})[0];if(!part){found.pictures.push(f.path+': not listed in IMAGES.md; add a "## '+f.path+'" part');return}var h=function(l){return new RegExp('(^|\\\\n)[-*\\\\s]*\\\\**('+l+')\\\\**\\\\s*:\\\\**\\\\s*\\\\S','i').test(part)};if(!((h('source')&&h('licen[cs]e'))||(h('model')&&h('prompt')&&h('date'))||(h('prompt')&&h('source'))))found.pictures.push(f.path+': IMAGES.md needs its Source and Licence, or its Model, Prompt and Date')})}));
files.filter(function(f){return /\\.(html|css|js|svg)$/i.test(f.path)}).forEach(function(f){jobs.push(text(f).then(function(t){var re=/(?:src|href|action|poster)\\s*=\\s*["']?\\s*(https?:)?\\/\\/([^\\/"'\\s>]+)|url\\(\\s*["']?(?:https?:)?\\/\\/([^\\/"')\\s]+)|@import\\s+["']?(?:https?:)?\\/\\/([^\\/"';\\s]+)/gi,m;while((m=re.exec(t))){var host=(m[2]||m[3]||m[4]||'').toLowerCase();if(host&&host!=='fonts.googleapis.com'&&host!=='fonts.gstatic.com'){found.safe.push(f.path+': loads from '+host);break}}var calls=/\\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|serviceWorker)\\b/.exec(t);if(calls&&/\\.(html|js|svg)$/i.test(f.path))found.safe.push(f.path+': calls out ('+calls[1]+')')}))});
return Promise.all(jobs).then(function(){return{found:found,rec:rec}})}
function show(files){check(files).then(function(r){var lines=RULES.map(function(rule){var d=r.found[rule.id],st=rule.where!=='files'?'not-checked':d.length?'fail':'pass';return{rule:rule,state:st,details:d||[]}});
var bad=lines.filter(function(l){return l.state==='fail'}).length,v=document.getElementById('verdict');v.className='verdict '+(bad?'no':'yes');v.textContent=bad?bad+' thing'+(bad===1?'':'s')+' to fix before sharing':'The files are ready. Ask your assistant for the design check and a second opinion.';
document.getElementById('ready').innerHTML=lines.map(function(l){var lab={pass:'Passed',fail:'Needs a fix','not-checked':l.rule.where==='person'?'Up to you':'Ask your assistant'}[l.state];return'<li class="'+l.state+'"><span class="state">'+lab+'</span>'+esc(l.rule.rule)+(l.state==='fail'?'<ul>'+l.details.slice(0,10).map(function(d){return'<li>'+esc(d)+'</li>'}).join('')+'</ul><p class="fix">'+esc(l.rule.fix)+'</p>':'')+'</li>'}).join('');
document.getElementById('title').textContent=r.rec.title||'(no title yet)';var k=document.getElementById('kind');k.textContent=LABELS[r.rec.kind]||'';k.hidden=!LABELS[r.rec.kind];
var page=files.filter(function(f){return f.path==='index.html'})[0];out.hidden=false;if(!page)return;
var map={};function dataUrl(f){return new Promise(function(ok){var r=new FileReader();r.onload=function(){map[f.path]=r.result;ok()};r.onerror=function(){ok()};r.readAsDataURL(f.file)})}
Promise.all(files.filter(function(f){return f.path!=='index.html'}).map(dataUrl)).then(function(){return text(page)}).then(function(html){Object.keys(map).sort(function(a,b){return b.length-a.length}).forEach(function(p){html=html.split('./'+p).join(map[p]).split('"'+p).join('"'+map[p]).split("'"+p).join("'"+map[p]).split('('+p).join('('+map[p])});
var csp='<meta http-equiv="Content-Security-Policy" content="default-src data:; style-src data: \\'unsafe-inline\\' https://fonts.googleapis.com; font-src data: https://fonts.gstatic.com; script-src data: \\'unsafe-inline\\'; connect-src \\'none\\'">';
html=/<head[^>]*>/i.test(html)?html.replace(/<head[^>]*>/i,function(h){return h+csp}):csp+html;
document.getElementById('thumb').srcdoc=html;document.getElementById('full').srcdoc=html;out.scrollIntoView({behavior:'smooth'})})})}
pick.addEventListener('change',function(){show(strip([].map.call(pick.files,function(f){return{path:f.webkitRelativePath||f.name,file:f}})))});
['dragenter','dragover'].forEach(function(e){drop.addEventListener(e,function(ev){ev.preventDefault();drop.classList.add('over')})});
['dragleave','drop'].forEach(function(e){drop.addEventListener(e,function(){drop.classList.remove('over')})});
drop.addEventListener('drop',function(ev){ev.preventDefault();var items=[].slice.call(ev.dataTransfer.items||[]),list=[];Promise.all(items.map(function(i){var e=i.webkitGetAsEntry&&i.webkitGetAsEntry();return e?walk(e,'',list):Promise.resolve()})).then(function(){show(strip(list))})});
})();`;
}
