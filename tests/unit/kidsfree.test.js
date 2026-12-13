import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const root = new URL('../../', import.meta.url).pathname;
const src = f => readFileSync(root + f, 'utf8');

test('Kids Play is always Free play: no kidsFree setting, no Training | Free play switch', () => {
  for (const f of ['js/state.js', 'js/settings.js', 'js/kids/view.js', 'css/kids.css']) assert.doesNotMatch(src(f), /kidsFree|kv-mode|kv-mb/, f);
});

test('Kids piano: every off-star key is playable, the gold key is still handled first and is the only key that advances', () => {
  const v = src('js/kids/view.js'), w = v.slice(v.indexOf('function wireKey'), v.indexOf('function onNext'));
  assert.match(w, /kk\.playable = true;/);
  assert.doesNotMatch(w, /keyOutOfKey/);
  assert.doesNotMatch(v, /function keyOutOfKey/);
  assert.match(w, /keyOf\(k\.dataset\.id, k\.dataset\.pc, k\.dataset\.midi, null, false, true\)/);   // a twin-less key is playable
  assert.ok(w.indexOf('kidsGoldGo(k, "key")') < w.indexOf('kk.playable = true;'), 'the gold key is handled before the off-star path');
  assert.match(src('js/ui/touch.js'), /a Kids piano key outside the hidden window/);
});

test('Kids piano: an off-star key is no play-along hint miss', () => {
  const v = src('js/kids/view.js'), w = v.slice(v.indexOf('function wireKey'), v.indexOf('function onNext'));
  assert.doesNotMatch(w, /paHintMiss/);
  assert.doesNotMatch(v, /paHintMiss/);
});
