// The comment layer's source (openspec add-comments-on-every-route). The ChatGPT
// web plugin build copies the text between the backticks byte for byte into its
// comments.js, so keep it plain browser JavaScript with no backticks.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';

export const COMMENT_LAYER_JS = String.raw`// Feima Design comment layer: the one copy every route uses (openspec
// add-comments-on-every-route). It is added to preview pages only (the ChatGPT
// web plugin's preview.html, the local .preview/ copy beside each design, the
// hosted viewer's pages), never to a design file or its exports. Turn on
// Comment, click a part of the design, type a note in the box beside it, and
// copy every note back into the chat as "Feedback on <page>".
// Probed 18-19 Dec 2026: ChatGPT's side browser runs scripts in a frame, lets
// clicks and typing through, refuses navigator.clipboard but allows
// document.execCommand('copy'); a select-the-text box is the last resort.
(function () {
  if (window.__feimaComments) return;
  window.__feimaComments = true;
  var PAGE = document.documentElement.getAttribute('data-feima-page') || 'the design';
  var KEY = 'feima-notes:' + PAGE;
  var ACCENT = '#ff5a1f';
  var notes = [];
  try { notes = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { notes = []; }

  var css = [
    '.feima-ui,.feima-ui *{all:revert;box-sizing:border-box;font:13px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;color:#1d1a16;letter-spacing:normal;text-transform:none}',
    '.feima-commenting,.feima-commenting *{cursor:crosshair!important}',
    // Crosshair only on the design: the layer's own controls keep normal cursors.
    '.feima-commenting .feima-ui,.feima-commenting .feima-ui *{cursor:default!important}',
    '.feima-ui button,.feima-commenting .feima-ui button,.feima-commenting .feima-pin{cursor:pointer!important}',
    '.feima-ui textarea,.feima-commenting .feima-ui textarea{cursor:text!important}',
    '.feima-ui button:disabled,.feima-commenting .feima-ui button:disabled{cursor:default!important}',
    '.feima-hover{outline:2px dashed ' + ACCENT + '!important;outline-offset:2px!important}',
    '.feima-picked{outline:2px solid ' + ACCENT + '!important;outline-offset:2px!important}',
    '#feima-tip{position:fixed;z-index:2147483646;pointer-events:none;padding:2px 8px;border-radius:6px;background:' + ACCENT + ';color:#fff;font-size:12px;white-space:nowrap;max-width:260px;overflow:hidden;text-overflow:ellipsis}',
    '#feima-bar{position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:2147483647;display:flex;align-items:center;gap:6px;padding:6px;border-radius:999px;background:#1d1a16;box-shadow:0 6px 24px rgba(0,0,0,.3)}',
    '#feima-bar button{border:0;border-radius:999px;padding:7px 14px;background:transparent;color:#fff;cursor:pointer;font-weight:600}',
    '#feima-bar button:hover{background:rgba(255,255,255,.12)}',
    '#feima-bar .feima-on,#feima-bar .feima-on:hover{background:' + ACCENT + '}',
    '#feima-bar .feima-copy{background:#fff;color:#1d1a16}#feima-bar .feima-copy:hover{background:#f0ebe3}',
    '#feima-bar .feima-copy:disabled{opacity:.45;cursor:default}',
    '#feima-bar .feima-count{color:#cfc7ba;padding:0 6px;font-weight:500}',
    '#feima-pop{position:absolute;z-index:2147483647;width:300px;padding:10px;border-radius:12px;background:#fff;border:1px solid #ddd5c8;box-shadow:0 10px 30px rgba(0,0,0,.22)}',
    '#feima-pop .feima-what{display:block;margin:0 0 6px;color:#6b6256;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '#feima-pop textarea{display:block;width:100%;min-height:64px;margin:0 0 8px;padding:8px;border:1px solid #c9c0b2;border-radius:8px;resize:vertical}',
    '#feima-pop textarea:focus{outline:2px solid ' + ACCENT + ';border-color:transparent}',
    '#feima-pop .feima-row{display:flex;align-items:center;gap:6px}',
    '#feima-pop button{border:1px solid #c9c0b2;border-radius:8px;padding:6px 10px;background:#f6f3ee;cursor:pointer;white-space:nowrap}',
    '#feima-pop .feima-save{margin-left:auto;background:#1d1a16;color:#fff;border-color:#1d1a16;font-weight:600}',
    '#feima-pop .feima-del{color:#b3261e}',
    '#feima-pop .feima-hint{display:block;margin-top:6px;color:#8a8073;font-size:11px}',
    '.feima-pin{position:absolute;z-index:2147483645;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50% 50% 50% 0;border:2px solid #fff;background:' + ACCENT + ';color:#fff;font:700 11px/18px system-ui,sans-serif;text-align:center;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,.3);padding:0}',
    '#feima-toast{position:fixed;left:50%;bottom:64px;transform:translateX(-50%);z-index:2147483647;width:min(420px,calc(100vw - 24px));padding:10px 12px;border-radius:10px;background:#fff;border:1px solid #ddd5c8;box-shadow:0 8px 24px rgba(0,0,0,.2)}',
    '#feima-toast textarea{display:block;width:100%;margin-top:6px;padding:6px;border:1px solid #c9c0b2;border-radius:6px;font:12px ui-monospace,monospace}'
  ].join('\n');
  var style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  function el(tag, attrs, html, parent) {
    var n = document.createElement(tag);
    n.className = 'feima-ui' + (attrs && attrs['class'] ? ' ' + attrs['class'] : '');
    for (var k in attrs) if (k !== 'class') n.setAttribute(k, attrs[k]);
    if (html != null) n.innerHTML = html;
    (parent || document.body).appendChild(n);
    return n;
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var inUi = function (n) { return !!(n && n.closest && n.closest('.feima-ui')); };
  // The page itself isn't a part to comment on.
  var skip = function (n) { return !n || n === document.body || n === document.documentElement || inUi(n); };

  var bar = el('div', { id: 'feima-bar' });
  var toggle = el('button', { type: 'button', title: 'Comment on the design (C)' }, 'Comment', bar);
  var count = el('span', { 'class': 'feima-count' }, '', bar);
  var copy = el('button', { type: 'button', 'class': 'feima-copy', title: 'Copy all notes for the chat' }, 'Copy feedback', bar);
  var clear = el('button', { type: 'button', title: 'Remove all notes' }, 'Clear', bar);
  var tip = el('div', { id: 'feima-tip', hidden: '' });
  var pop = null, toast = null, pins = [];
  var on = false, hovered = null, picked = null;

  // A reference the agent can find in the source: data-od-id, then id, then a
  // CSS path from the nearest ancestor that has one.
  function ref(n) {
    var parts = [];
    for (; n && n.nodeType === 1 && n !== document.body; n = n.parentElement) {
      if (n.getAttribute('data-od-id')) { parts.unshift('[data-od-id="' + n.getAttribute('data-od-id') + '"]'); return parts.join(' > '); }
      if (n.id) { parts.unshift('#' + n.id); return parts.join(' > '); }
      var tag = n.tagName.toLowerCase(), i = 1;
      for (var s = n.previousElementSibling; s; s = s.previousElementSibling) if (s.tagName === n.tagName) i++;
      parts.unshift(tag + ':nth-of-type(' + i + ')');
    }
    return 'body > ' + parts.join(' > ');
  }
  function words(n) {
    var t = (n.innerText || n.textContent || n.getAttribute('alt') || n.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim();
    return t.length > 50 ? t.slice(0, 47) + '...' : t;
  }
  function label(n) {
    var w = words(n);
    if (w) return '"' + w + '"';
    var id = n.getAttribute('data-od-id');
    return id || { img: 'picture', svg: 'drawing', path: 'shape', section: 'section', div: 'block' }[n.tagName.toLowerCase()] || n.tagName.toLowerCase();
  }
  function find(r) { try { return document.querySelector(r); } catch (e) { return null; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(notes)); } catch (e) {} }

  function refresh() {
    toggle.textContent = on ? 'Done' : 'Comment';
    toggle.className = 'feima-ui' + (on ? ' feima-on' : '');
    count.textContent = notes.length ? notes.length + (notes.length === 1 ? ' note' : ' notes') : '';
    count.hidden = !notes.length;
    copy.disabled = !notes.length;
    clear.hidden = !notes.length;
    document.documentElement.classList.toggle('feima-commenting', on);
    placePins();
  }
  function placePins() {
    pins.forEach(function (p) { p.remove(); });
    pins = [];
    notes.forEach(function (n, i) {
      var target = find(n.ref);
      if (!target) return;
      var r = target.getBoundingClientRect();
      var pin = el('button', { type: 'button', 'class': 'feima-pin', title: n.note }, String(i + 1));
      pin.style.left = Math.max(r.left + window.scrollX, 14) + 'px';
      pin.style.top = Math.max(r.top + window.scrollY, 14) + 'px';
      pin.addEventListener('click', function (e) { e.stopPropagation(); e.preventDefault(); openPop(target, i); });
      pins.push(pin);
    });
  }

  function closePop() {
    if (pop) { pop.remove(); pop = null; }
    if (picked) { picked.classList.remove('feima-picked'); picked = null; }
  }
  function openPop(target, index) {
    closePop();
    picked = target;
    target.classList.add('feima-picked');
    var existing = index >= 0 ? notes[index] : null;
    pop = el('div', { id: 'feima-pop' },
      '<span class="feima-what">' + esc(existing ? 'Note ' + (index + 1) + ' on ' + label(target) : 'Comment on ' + label(target)) + '</span>' +
      '<textarea placeholder="What should change?"></textarea>' +
      '<div class="feima-row">' +
      (existing ? '<button type="button" class="feima-del">Delete</button>' : '<button type="button" class="feima-up" title="Select the larger part around it">Select parent</button>') +
      '<button type="button" class="feima-cancel">Cancel</button>' +
      '<button type="button" class="feima-save">' + (existing ? 'Save' : 'Add note') + '</button></div>' +
      '<span class="feima-hint">Enter to save, Shift+Enter for a new line, Esc to cancel</span>');
    var box = pop.querySelector('textarea');
    if (existing) box.value = existing.note;
    var r = target.getBoundingClientRect();
    var left = Math.min(Math.max(8, r.left), document.documentElement.clientWidth - 308) + window.scrollX;
    var below = r.bottom + 180 < window.innerHeight;
    var top = below ? r.bottom + 10 : r.top - 180;
    pop.style.left = left + 'px';
    pop.style.top = Math.max(8, Math.min(top, window.innerHeight - 190)) + window.scrollY + 'px';
    var commit = function () {
      var text = box.value.trim();
      if (!text) { box.focus(); return; }
      if (existing) existing.note = text;
      else notes.push({ ref: ref(target), words: words(target), note: text });
      save(); closePop(); refresh();
    };
    pop.querySelector('.feima-save').onclick = commit;
    pop.querySelector('.feima-cancel').onclick = closePop;
    var up = pop.querySelector('.feima-up');
    if (up) up.onclick = function () { var p = target.parentElement; if (p && p !== document.body && p !== document.documentElement) openPop(p, -1); };
    var del = pop.querySelector('.feima-del');
    if (del) del.onclick = function () { notes.splice(index, 1); save(); closePop(); refresh(); };
    box.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); commit(); }
      if (e.key === 'Escape') { e.preventDefault(); closePop(); }
    });
    box.focus({ preventScroll: true });
  }

  function feedback() {
    return 'Feedback on ' + PAGE + ':\n' + notes.map(function (n, i) {
      return (i + 1) + '. ' + n.ref + (n.words ? ' "' + n.words + '"' : '') + ': ' + n.note;
    }).join('\n');
  }
  function showToast(html, text) {
    if (toast) toast.remove();
    toast = el('div', { id: 'feima-toast' }, html);
    clearTimeout(showToast.timer);
    if (text != null) {
      var t = el('textarea', { rows: '5', readonly: '' }, null, toast);
      t.value = text; t.focus(); t.select();
      var close = el('button', { type: 'button' }, 'Close', toast);
      close.style.marginTop = '6px';
      close.onclick = function () { toast.remove(); toast = null; };
    } else {
      showToast.timer = setTimeout(function () { if (toast) { toast.remove(); toast = null; } }, 3000);
    }
  }
  function copyText(text, done) {
    var fallback = function () {
      var t = document.createElement('textarea');
      t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;top:-1000px;opacity:0';
      document.body.appendChild(t); t.select();
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
      t.remove(); done(ok);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { done(true); }, fallback);
    else fallback();
  }

  function setMode(next) {
    on = next;
    if (!on) { closePop(); if (hovered) hovered.classList.remove('feima-hover'); hovered = null; tip.hidden = true; }
    else if (!notes.length) showToast('Click any part of the design to leave a note.');
    refresh();
  }
  toggle.addEventListener('click', function () { setMode(!on); });
  copy.addEventListener('click', function () {
    if (!notes.length) return;
    var text = feedback();
    copyText(text, function (ok) {
      if (ok) {
        copy.textContent = 'Copied';
        setTimeout(function () { copy.textContent = 'Copy feedback'; }, 1800);
        showToast('<b>Copied ' + notes.length + (notes.length === 1 ? ' note' : ' notes') + '.</b> Paste into the chat and send. Clear them once the changes are in.');
      } else {
        showToast('<b>Copy this</b> (it\'s selected: press Ctrl+C or Cmd+C), then paste it into the chat.', text);
      }
    });
  });
  clear.addEventListener('click', function () {
    if (clear.textContent !== 'Sure?') { clear.textContent = 'Sure?'; setTimeout(function () { clear.textContent = 'Clear'; }, 2500); return; }
    clear.textContent = 'Clear'; notes = []; save(); closePop(); refresh();
  });

  document.addEventListener('mouseover', function (e) {
    if (!on || pop) return;
    if (skip(e.target)) { if (hovered) hovered.classList.remove('feima-hover'); hovered = null; tip.hidden = true; return; }
    if (hovered) hovered.classList.remove('feima-hover');
    hovered = e.target; hovered.classList.add('feima-hover');
    tip.textContent = label(hovered); tip.hidden = false;
  }, true);
  document.addEventListener('mousemove', function (e) {
    if (tip.hidden) return;
    tip.style.left = Math.min(e.clientX + 12, window.innerWidth - 270) + 'px';
    tip.style.top = Math.min(e.clientY + 16, window.innerHeight - 24) + 'px';
  }, true);
  document.documentElement.addEventListener('mouseleave', function () { tip.hidden = true; });
  document.addEventListener('click', function (e) {
    if (!on || inUi(e.target)) return;
    e.preventDefault(); e.stopPropagation();
    if (skip(e.target)) { closePop(); return; }
    if (hovered) { hovered.classList.remove('feima-hover'); hovered = null; }
    tip.hidden = true;
    openPop(e.target, -1);
  }, true);
  document.addEventListener('keydown', function (e) {
    var t = e.target;
    if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT' || t.isContentEditable)) return;
    if (e.key === 'Escape' && on) { if (pop) closePop(); else setMode(false); }
    if ((e.key === 'c' || e.key === 'C') && !e.metaKey && !e.ctrlKey && !e.altKey) setMode(!on);
  });
  var timer = null;
  window.addEventListener('resize', function () { clearTimeout(timer); timer = setTimeout(placePins, 80); });
  window.addEventListener('load', placePins);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(placePins);
  refresh();
})();
`;

/** Folder, inside the design's own folder, that holds the commentable copies. */
export const COMMENTABLE_DIR = '.preview';

/** `html` with the comment layer before its last `</body>` and the page's file name on `<html>`. */
export function withCommentLayer(html: string, page: string): string {
  const name = path.basename(page).replace(/"/g, '');
  const tagged = /<html\b/i.test(html) ? html.replace(/<html\b/i, `<html data-feima-page="${name}"`) : `<html data-feima-page="${name}">${html}`;
  const script = `<script>\n${COMMENT_LAYER_JS.replace(/<\/script/gi, '<\\/script')}\n</script>\n`;
  const ends = [...tagged.matchAll(/<\/body\s*>/gi)];
  const last = ends[ends.length - 1];
  return last?.index !== undefined ? tagged.slice(0, last.index) + script + tagged.slice(last.index) : tagged + script;
}

/** The commentable copy of a design page: the layer plus `<base href="../">`, so it loads the design's files from one folder up. */
export function commentableCopy(html: string, page: string): string {
  let out = html;
  if (!/<base\b/i.test(out)) {
    const base = '<base href="../">';
    out = /<head\b[^>]*>/i.test(out) ? out.replace(/<head\b[^>]*>/i, (m) => `${m}${base}`) : `${base}${out}`;
  }
  return withCommentLayer(out, page);
}

/** Writes `<design folder>/.preview/<entry file>` for an HTML entry and returns its absolute path; undefined for other entries. */
export async function writeCommentableCopy(absEntry: string): Promise<string | undefined> {
  if (!/\.html?$/i.test(absEntry)) return undefined;
  const html = await fs.readFile(absEntry, 'utf8');
  const out = path.join(path.dirname(absEntry), COMMENTABLE_DIR, path.basename(absEntry));
  await fs.mkdir(path.dirname(out), { recursive: true });
  await fs.writeFile(out, commentableCopy(html, absEntry), 'utf8');
  return out;
}
