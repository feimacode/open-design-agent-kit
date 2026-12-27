// The pictures a creator can post (openspec add-creator-profiles): up to four
// designs, whole, over the creator's name and the page's address. One function
// draws every size. The build runs it in its browser for the link preview, which
// social sites fetch; the page runs it for the post and the story when someone
// asks for one, so those take no room on the site.
import { esc } from './galleryPublic';

export const SHARE_SIZES = { post: { width: 1080, height: 1350, label: 'Post, 4:5' }, story: { width: 1080, height: 1920, label: 'Story, 9:16' } } as const;

/** What a share picture shows. Addresses are data URLs in the build and relative ones on a page. */
export interface ShareCard {
  title: string;
  /** The line under the title. */
  line: string;
  /** The creator's name, for the letter that stands in for a photo. */
  name: string;
  photo?: string;
  /** The page's address, without https://. */
  address: string;
  designs: string[];
}

/**
 * `drawShareCard(canvas, card, width, height)`, as source for a page. The designs go in one to
 * four rows, whichever fills the space best; nothing is cropped.
 */
export const DRAW_JS = `async function drawShareCard(canvas,card,W,H){
var c=canvas.getContext('2d'),font='"Albert Sans",-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif',wide=W>H,tall=H/W>1.6,pad=wide?44:64,top=tall?210:pad,bottom=tall?250:pad,foot=wide?92:132,gap=wide?20:26;
canvas.width=W;canvas.height=H;
var load=function(src){return new Promise(function(ok){var i=new Image();i.onload=function(){ok(i)};i.onerror=function(){ok(null)};i.src=src})};
try{await Promise.all([document.fonts.load('700 40px "Albert Sans"'),document.fonts.load('400 40px "Albert Sans"')])}catch(e){}
var pics=(await Promise.all(card.designs.slice(0,4).map(load))).filter(Boolean),photo=card.photo?await load(card.photo):null;
c.fillStyle='#ffffff';c.fillRect(0,0,W,H);
[['135,234,92',.1,0],['139,92,246',.95,.12],['56,189,248',.5,.95]].forEach(function(g){var r=c.createRadialGradient(W*g[1],H*g[2],0,W*g[1],H*g[2],Math.max(W,H)*.75);r.addColorStop(0,'rgba('+g[0]+',.42)');r.addColorStop(1,'rgba('+g[0]+',0)');c.fillStyle=r;c.fillRect(0,0,W,H)});
var bw=W-pad*2,bh=H-top-bottom-foot-gap,best=null,n=pics.length,asp=pics.map(function(p){return p.naturalWidth/p.naturalHeight});
for(var m=0;m<(n?1<<(n-1):0);m++){var rows=[[]];asp.forEach(function(a,i){if(i&&(m>>(i-1)&1))rows.push([]);rows[rows.length-1].push(i)});
var hs=rows.map(function(r){return(bw-gap*(r.length-1))/r.reduce(function(s,i){return s+asp[i]},0)}),room=bh-gap*(rows.length-1),k=Math.min(1,room/hs.reduce(function(s,h){return s+h},0)),area=0,small=Infinity;
hs=hs.map(function(h){return h*k});rows.forEach(function(r,j){r.forEach(function(i){var a=hs[j]*hs[j]*asp[i];area+=a;small=Math.min(small,a)})});
var score=area+small*n;if(!best||score>best.score)best={rows:rows,hs:hs,score:score}}
if(best){var y=top+(bh-best.hs.reduce(function(s,h){return s+h},0)-gap*(best.rows.length-1))/2;best.rows.forEach(function(r,j){var h=best.hs[j],w=r.reduce(function(s,i){return s+asp[i]*h},0)+gap*(r.length-1),x=(W-w)/2;
r.forEach(function(i){var iw=asp[i]*h;c.save();c.shadowColor='rgba(20,16,32,.28)';c.shadowBlur=36;c.shadowOffsetY=12;c.fillStyle='#fff';c.beginPath();c.roundRect(x,y,iw,h,12);c.fill();c.restore();c.save();c.beginPath();c.roundRect(x,y,iw,h,12);c.clip();c.imageSmoothingQuality='high';c.drawImage(pics[i],x,y,iw,h);c.restore();x+=iw+gap});y+=h+gap})}
var fy=H-bottom-foot,d=foot-8,cx=pad+d/2,cy=fy+foot/2;c.save();c.beginPath();c.arc(cx,cy,d/2,0,7);c.fillStyle='#6d3fe0';c.fill();c.clip();
if(photo)c.drawImage(photo,cx-d/2,cy-d/2,d,d);else{c.fillStyle='#fff';c.font='700 '+Math.round(d*.46)+'px '+font;c.textAlign='center';c.textBaseline='middle';c.fillText(Array.from(card.name)[0].toUpperCase(),cx,cy+d*.03)}c.restore();
var x0=pad+d+(wide?20:28),fit=function(text,weight,size,least,room){do{c.font=weight+' '+size+'px '+font}while(c.measureText(text).width>room&&(size-=2)>=least);var t=Array.from(text);if(c.measureText(text).width<=room)return text;while(t.length>1&&c.measureText(t.join('')+'…').width>room)t.pop();return t.join('').trimEnd()+'…'};
c.textBaseline='alphabetic';var s1=wide?36:46,s2=wide?21:27,right=0;
if(wide){c.fillStyle='#494949';c.textAlign='right';var a=fit(card.address,'400',s2,15,bw*.46);c.fillText(a,W-pad,cy+s2*.35);right=c.measureText(a).width+32}
c.textAlign='left';var room=W-pad-x0-right;c.fillStyle='#202020';c.fillText(fit(card.title,'700',s1,s1*.7,room),x0,wide?cy-2:cy-20);c.fillStyle='#494949';c.fillText(fit(card.line,'400',s2,s2*.8,room),x0,wide?cy+s2+8:cy+18);
if(!wide){c.fillStyle='#5b2fc9';c.fillText(fit(card.address,'600',s2,15,room),x0,cy+56)}}`;

/** Runs DRAW_JS when a download button is pressed. */
export const SHARE_JS = `${DRAW_JS}
(function(){var el=document.getElementById('share-card');if(!el)return;var card=JSON.parse(el.textContent);document.querySelectorAll('[data-picture]').forEach(function(b){b.addEventListener('click',async function(){var label=b.textContent,size=b.dataset.picture.split('x'),canvas=document.createElement('canvas');b.disabled=true;b.textContent='Drawing…';
try{await drawShareCard(canvas,card,Number(size[0]),Number(size[1]));var blob=await new Promise(function(ok){canvas.toBlob(ok,'image/jpeg',.92)}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=b.dataset.file;a.click();setTimeout(function(){URL.revokeObjectURL(a.href)},10000);b.textContent=label}catch(e){b.textContent='Couldn\\u2019t make the picture'}b.disabled=false})})})();`;

const inScript = (value: unknown): string => JSON.stringify(value).replace(/</g, '\\u003c');

/** The page the build's browser opens to draw a link preview; `window.done` settles when it is drawn. */
export function shareCardPage(card: ShareCard, size: { width: number; height: number }): string {
  return `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Albert+Sans:wght@400;600;700&display=swap"><style>body{margin:0}canvas{display:block}</style></head><body><canvas id="c"></canvas><script>${DRAW_JS}
window.done=drawShareCard(document.getElementById('c'),${inScript(card)},${size.width},${size.height})</script></body></html>`;
}

/** What the Share button opens: the address and a caption to copy, and the two pictures. */
export function sharePanel(input: { heading: string; url: string; caption: string; card: ShareCard; file: string }): string {
  const picture = (kind: keyof typeof SHARE_SIZES): string => {
    const s = SHARE_SIZES[kind];
    return `<button type="button" class="btn secondary" data-picture="${s.width}x${s.height}" data-file="${esc(input.file)}-${kind}.jpg">${s.label}</button>`;
  };
  return `<section><h2>${esc(input.heading)}</h2>
<p>A link posted on a social site shows a preview picture by itself.</p>
<pre class="prompt" id="p-link">${esc(input.url)}</pre><div class="row"><button type="button" class="btn" data-copy="p-link">Copy link</button></div>
<p>A caption to post with it:</p>
<pre class="prompt" id="p-caption">${esc(input.caption)}</pre><div class="row"><button type="button" class="btn secondary" data-copy="p-caption">Copy caption</button></div>
${input.card.designs.length ? `<p>A picture to post, as a JPEG:</p><div class="row">${picture('post')}${picture('story')}</div>` : ''}
<script type="application/json" id="share-card">${inScript(input.card)}</script></section>`;
}
