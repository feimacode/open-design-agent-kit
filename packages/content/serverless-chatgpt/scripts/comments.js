// Feima Design comment layer for preview.html in ChatGPT's side browser.
// render.py preview adds it to the preview only, never to the design or its
// exports. The person turns on Comment, clicks a part of the design, types a
// note, and copies all notes back into the chat as "Feedback on <page>".
// Probed 18-19 Dec 2026: the side browser runs scripts in a frame, lets
// clicks and typing through, refuses navigator.clipboard but allows
// document.execCommand('copy'); the text box stays as a last resort.
(function () {
  if (window.__feimaComments) return;
  window.__feimaComments = true;
  var PAGE = document.documentElement.getAttribute('data-feima-page') || 'the design';
  var KEY = 'feima-notes:' + PAGE;
  var notes = [];
  try { notes = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { notes = []; }

  var css = '.feima-ui,.feima-ui *{all:revert;box-sizing:border-box;font:13px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;color:#1d1a16}' +
    '.feima-hover{outline:2px dashed #ff5a1f!important;outline-offset:2px!important;cursor:crosshair!important}' +
    '.feima-picked{outline:3px solid #ff5a1f!important;outline-offset:2px!important}' +
    '#feima-toggle{position:fixed;right:12px;bottom:12px;z-index:2147483647;padding:8px 14px;border-radius:999px;border:0;background:#1d1a16;color:#fff;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.25)}' +
    '#feima-panel{position:fixed;right:12px;bottom:56px;z-index:2147483647;width:300px;max-height:70vh;overflow:auto;background:#fff;border:1px solid #d6d0c4;border-radius:12px;padding:12px;box-shadow:0 8px 28px rgba(0,0,0,.2)}' +
    '#feima-panel p{margin:0 0 8px}#feima-panel ol{margin:6px 0 8px;padding-left:20px}#feima-panel li{margin:0 0 4px}' +
    '#feima-panel textarea{display:block;width:100%;margin:4px 0;padding:6px;border:1px solid #bbb;border-radius:6px}' +
    '#feima-panel button{margin:4px 6px 0 0;padding:6px 10px;border-radius:6px;border:1px solid #999;background:#f6f4f0;cursor:pointer}' +
    '#feima-panel .feima-primary{background:#1d1a16;color:#fff;border-color:#1d1a16}' +
    '#feima-panel .feima-x{border:0;background:none;padding:0 4px;color:#b3261e}';
  var style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  var ui = function (tag, attrs, html) {
    var el = document.createElement(tag);
    el.className = 'feima-ui';
    for (var k in attrs) el.setAttribute(k, attrs[k]);
    if (html) el.innerHTML = html;
    return el;
  };
  var toggle = ui('button', { id: 'feima-toggle', type: 'button' }, 'Comment');
  var panel = ui('div', { id: 'feima-panel', hidden: '' },
    '<p><b>Comments</b>: click a part of the design, then say what should change.</p>' +
    '<p id="feima-target">Nothing selected yet.</p>' +
    '<textarea id="feima-note" rows="3" placeholder="What should change?"></textarea>' +
    '<button type="button" id="feima-add" class="feima-primary">Add note</button>' +
    '<ol id="feima-list"></ol>' +
    '<button type="button" id="feima-copy" class="feima-primary">Copy feedback</button>' +
    '<button type="button" id="feima-clear">Clear</button>' +
    '<p id="feima-status"></p>' +
    '<textarea id="feima-out" rows="4" readonly hidden></textarea>');
  document.body.appendChild(toggle);
  document.body.appendChild(panel);
  var $ = function (id) { return document.getElementById(id); };

  var on = false, hovered = null, picked = null;
  var inUi = function (el) { return !!(el && el.closest && el.closest('.feima-ui')); };

  // A stable reference the agent can find in the source: data-od-id, then id,
  // then a CSS path from the nearest ancestor that has one.
  function ref(el) {
    var parts = [];
    for (var n = el; n && n.nodeType === 1 && n !== document.body; n = n.parentElement) {
      if (n.getAttribute('data-od-id')) { parts.unshift('[data-od-id="' + n.getAttribute('data-od-id') + '"]'); return parts.join(' > '); }
      if (n.id) { parts.unshift('#' + n.id); return parts.join(' > '); }
      var tag = n.tagName.toLowerCase(), i = 1;
      for (var s = n.previousElementSibling; s; s = s.previousElementSibling) if (s.tagName === n.tagName) i++;
      parts.unshift(tag + ':nth-of-type(' + i + ')');
    }
    return 'body > ' + parts.join(' > ');
  }
  function words(el) {
    var t = (el.innerText || el.textContent || el.getAttribute('alt') || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim();
    return t.length > 50 ? t.slice(0, 47) + '...' : t;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(notes)); } catch (e) {} }
  function render() {
    $('feima-list').innerHTML = notes.map(function (n, i) {
      return '<li><b>' + esc(n.words || n.ref) + '</b>: ' + esc(n.note) + ' <button type="button" class="feima-x" data-i="' + i + '" title="Remove">x</button></li>';
    }).join('');
    toggle.textContent = on ? 'Done commenting' : notes.length ? 'Comment (' + notes.length + ')' : 'Comment';
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function feedback() {
    return 'Feedback on ' + PAGE + ':\n' + notes.map(function (n, i) {
      return (i + 1) + '. ' + n.ref + (n.words ? ' "' + n.words + '"' : '') + ': ' + n.note;
    }).join('\n');
  }

  toggle.addEventListener('click', function () {
    on = !on;
    if (on) panel.hidden = false;
    else if (!notes.length) panel.hidden = true;
    if (!on && hovered) { hovered.classList.remove('feima-hover'); hovered = null; }
    render();
  });
  document.addEventListener('mouseover', function (e) {
    if (!on || inUi(e.target)) return;
    if (hovered) hovered.classList.remove('feima-hover');
    hovered = e.target; hovered.classList.add('feima-hover');
  }, true);
  document.addEventListener('click', function (e) {
    if (!on || inUi(e.target)) return;
    e.preventDefault(); e.stopPropagation();
    if (picked) picked.classList.remove('feima-picked');
    picked = e.target; picked.classList.add('feima-picked');
    $('feima-target').textContent = 'Selected: ' + (words(picked) || picked.tagName.toLowerCase());
    $('feima-note').focus();
  }, true);
  $('feima-add').addEventListener('click', function () {
    var text = $('feima-note').value.trim();
    if (!picked) { $('feima-status').textContent = 'Click a part of the design first.'; return; }
    if (!text) { $('feima-status').textContent = 'Type what should change.'; return; }
    notes.push({ ref: ref(picked), words: words(picked), note: text });
    $('feima-note').value = ''; $('feima-status').textContent = 'Added. Pick another part, or copy the feedback.';
    picked.classList.remove('feima-picked'); picked = null; $('feima-target').textContent = 'Nothing selected yet.';
    save(); render();
  });
  $('feima-list').addEventListener('click', function (e) {
    var i = e.target.getAttribute && e.target.getAttribute('data-i');
    if (i === null || i === undefined) return;
    notes.splice(Number(i), 1); save(); render();
  });
  $('feima-clear').addEventListener('click', function () { notes = []; save(); render(); $('feima-out').hidden = true; $('feima-status').textContent = ''; });
  $('feima-copy').addEventListener('click', function () {
    if (!notes.length) { $('feima-status').textContent = 'Add a note first.'; return; }
    var out = $('feima-out'), text = feedback();
    out.value = text; out.hidden = false;
    var done = function (ok) {
      $('feima-status').textContent = ok ? 'Copied. Paste it into the chat and send.' : 'Select the text below, copy it, and paste it into the chat.';
    };
    var fallback = function () { out.focus(); out.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) {} done(ok); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { done(true); }, fallback);
    else fallback();
  });
  if (notes.length) panel.hidden = false;
  render();
})();
