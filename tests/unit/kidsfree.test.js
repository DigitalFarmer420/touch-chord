import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { store } from './dom-stub.js';
const root = new URL('../../', import.meta.url).pathname;
const V = readFileSync(root + 'js/version.js', 'utf8').match(/APP_VERSION = "([^"]+)"/)[1];
const S = await import(`../../js/state.js?v=${V}`);
S.boot();
const src = f => readFileSync(root + f, 'utf8');
const put = o => { for (const k in store) delete store[k]; store['touchChord.settings.v1'] = JSON.stringify({ v: 1, settings: o }); return S.loadSettings(); };

test('Kids Training is the default: factory defaults, a first visit and an older save all load kidsFree = false', () => {
  assert.equal(S.factoryDefaults().kidsFree, false);
  for (const k in store) delete store[k];
  assert.equal(S.loadSettings().kidsFree, false);
  assert.equal(put({ style: 'kids' }).kidsFree, false);   // saved before Free play existed
  assert.equal(S.state.kidsFree, false);
});

test('Kids Free play is saved and loads back; junk falls back to Training', () => {
  assert.equal(put({ kidsFree: true }).kidsFree, true);
  assert.equal(put({ kidsFree: false }).kidsFree, false);
  assert.equal(put({ kidsFree: 'yes' }).kidsFree, false);
  assert.equal(put({ kidsFree: 1 }).kidsFree, false);
});

test('Kids Free play round-trips through save and applies on load', () => {
  S.state.kidsFree = true;
  assert.equal(S.collectSettings().kidsFree, true);
  S.state.kidsFree = false;
  assert.equal(S.collectSettings().kidsFree, false);
  assert.match(src('js/settings.js'), /state\.kidsFree = !!s\.kidsFree;/);
});

test('Kids Free play is one branch in wireKey; the gold key path comes first and advances in both modes', () => {
  const v = src('js/kids/view.js'), w = v.slice(v.indexOf('function wireKey'), v.indexOf('function onNext'));
  assert.equal((w.match(/state\.kidsFree/g) || []).length, 2);   // no hint miss, and playable
  assert.ok(w.indexOf('kidsGoldGo(k, "key")') < w.indexOf('state.kidsFree'), 'the gold key is handled before the Free play branch');
  assert.match(w, /if \(state\.kidsFree\) kk\.playable = true;/);
  assert.match(w, /else if \(kk\.playable && keyOutOfKey\(twin/);   // Training keeps the out-of-key mute
  assert.match(w, /keyOf\(k\.dataset\.id, k\.dataset\.pc, k\.dataset\.midi, null, false, true\)/);   // a twin-less key is playable
});

test('Kids Free play switch: two radio segments, Training first, nothing hardcoded outside Kids', () => {
  const v = src('js/kids/view.js');
  assert.match(v, /role", "radiogroup"/);
  assert.match(v, /free \? "Free play" : "Training"/);
  assert.match(v, /b\.setAttribute\("aria-checked", on \? "true" : "false"\)/);
  assert.match(src('css/kids.css'), /\.kv-mode \.kv-mb\.on \{ background: var\(--next\)/);
});
