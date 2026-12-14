import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const root = new URL('../../', import.meta.url).pathname;
const src = f => readFileSync(root + f, 'utf8');

test('Kids Play is always Free play: no kidsFree setting, no Training | Free play switch', () => {
  for (const f of ['js/state.js', 'js/settings.js', 'js/kids/view.js', 'css/kids.css']) assert.doesNotMatch(src(f), /kidsFree|kv-mode|kv-mb/, f);
});

test('Kids piano: the gold key is handled first and is the only key that advances; every other key sounds its own note', () => {
  const v = src('js/kids/view.js'), w = v.slice(v.indexOf('function wireKey'), v.indexOf('function onNext'));
  assert.doesNotMatch(w, /keyOutOfKey/);
  assert.doesNotMatch(v, /function keyOutOfKey/);
  assert.ok(w.indexOf('kidsGoldGo(k, "key")') < w.indexOf('kidsKeyNote('), 'the gold key is handled before the off-star path');
  assert.match(w, /kidsKeyNote\(Number\(k\.dataset\.midi\)\)/);   // any key, low and out-of-key ones included
});

test('Kids piano: an off-star key is no play-along hint miss', () => {
  const v = src('js/kids/view.js'), w = v.slice(v.indexOf('function wireKey'), v.indexOf('function onNext'));
  assert.doesNotMatch(w, /paHintMiss/);
  assert.doesNotMatch(v, /paHintMiss/);
});
