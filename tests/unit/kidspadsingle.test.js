import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const root = new URL('../../', import.meta.url).pathname;
const src = f => readFileSync(root + f, 'utf8');
const fn = (t, from, to) => t.slice(t.indexOf(from), t.indexOf(to, t.indexOf(from) + 1));

test('Kids pads: a pressed Kids note pad sounds its chord root as one note through kidsKeyNote (the keys / star path)', () => {
  const t = src('js/ui/strip.js');
  const press = fn(t, 'export function stripPress', 'export function stripRelease');
  assert.ok(press.includes("if (kidsGoldPad(b)) { kidsGoldGo(b, \"pad\"); return; }"), 'the gold pad still advances through kidsGoldGo');
  assert.ok(press.includes("paHintMiss(\"chip\", b);"), 'pad hint miss unchanged');
  assert.ok(press.includes("stripDown(item, e.pointerId, state.style === \"kids\" && !!b && b.classList.contains(\"ss-kidpad\"))"), 'only Kids pads are marked');
  const apply = fn(t, 'export function applySuggestion', '// The root of a pad');
  assert.ok(apply.includes("if (hold && hold.kidsPad && state.style === \"kids\" && !shared.kidsSolo && shared.paKeyMidi == null)"));
  assert.ok(apply.includes("var root = kidsPadRoot(spec, item.rootPc);"));
  assert.ok(apply.includes("kidsKeyNote(root);"));
  assert.ok(apply.indexOf('kbSound(') < apply.indexOf('kidsKeyNote(root)'), 'window / chord bookkeeping still runs first');
  const pad = apply.slice(apply.indexOf('var root = kidsPadRoot'), apply.indexOf('suggestPlay(spec, hold'));
  assert.ok(!pad.includes('suggestPreview'), 'a Kids pad lights only the root it plays (no chord preview over it)');
  assert.ok(!pad.includes('highlightMidisFromSpec'), 'no chord highlight for a Kids pad');
  const key = fn(t, 'export function kidsKeyNote', '// v48: scale strip');
  assert.ok(key.includes("suggestPlay({ type: \"major\", midis: [midi], bassOut: null }, null, needReplay, pending)"), 'one note, no bass');
});

test('Kids pads: the root comes from the pad chord (its pitch class), not a hardcoded midi', () => {
  const f = fn(src('js/ui/strip.js'), '// The root of a pad', '// The sound end');
  assert.ok(f.includes("wrap12(ms[i]) === pc"));
  assert.ok(!new RegExp('\\b(60|62|64|65|67|69|71)\\b').test(f));
});
