import assert from 'node:assert/strict';
import { test } from 'node:test';
import { prepareComponentSheet } from '../component-sheet.mjs';

const page = (body, head = '') => `<!doctype html><html><head>${head}<style>:root{--accent:#533afd}</style></head><body>${body}</body></html>`;

test('keeps a static sheet and drops upstream’s preventDefault handlers', () => {
  const r = prepareComponentSheet(page('<form onsubmit="event.preventDefault();"><input></form><a href="#pricing">x</a>'));
  assert.ok('html' in r);
  assert.ok(!r.html.includes('onsubmit'));
});

test('allows Google Fonts and nothing else from outside', () => {
  assert.ok('html' in prepareComponentSheet(page('', '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter">')));
  assert.match(prepareComponentSheet(page('<img src="https://example.com/a.png">')).reason, /example\.com/);
  assert.match(prepareComponentSheet(page('', "<style>@font-face{src:url('https://cdn.jsdelivr.net/x.woff2')}</style>")).reason, /cdn\.jsdelivr\.net/);
  assert.match(prepareComponentSheet(page('<img src="logo.png">')).reason, /next to it/);
});

test('rejects scripts, other handlers, frames and javascript: URLs', () => {
  assert.match(prepareComponentSheet(page('<script>1</script>')).reason, /script/);
  assert.match(prepareComponentSheet(page('<button onclick="go()">x</button>')).reason, /handler/);
  assert.match(prepareComponentSheet(page('<iframe src="#"></iframe>')).reason, /frame/);
  assert.match(prepareComponentSheet(page('<a href="javascript:alert(1)">x</a>')).reason, /javascript/);
});
