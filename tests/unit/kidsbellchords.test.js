import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const root = new URL('../../', import.meta.url).pathname;
const src = f => readFileSync(root + f, 'utf8');

test('Kids piano: the starred key advances silently and then sounds through the same key path as the off-star keys', () => {
  const v = src('js/kids/view.js'), w = v.slice(v.indexOf('function wireKey'), v.indexOf('function onNext'));
  assert.ok(w.includes('shared.kidsKeyMute = true;'), 'the star advance is muted');
  assert.ok(!/kidsGoldGo\(k, "key"\);[\s\S]*?return;/.test(w.slice(w.indexOf('if (gold)'), w.indexOf('shared.paEvT'))), 'the star no longer returns before the shared key path');
  assert.equal(w.split('soundFinger(e.pointerId, kk)').length - 1, 1, 'one sound call for every key');
  assert.ok(w.indexOf('kidsGoldGo(k, "key")') < w.indexOf('soundFinger(e.pointerId, kk)'), 'advance first, then the chord');
  assert.ok(src('js/songs/magic.js').includes('if (shared.kidsKeyMute) state.holding = true;'), 'magicPlay skips its own sound while muted');
});

test('Kids piano: every key chord note plays at the single-note velocity (1), on the bell, with no bass voice', () => {
  const t = src('js/ui/touch.js');
  const k = t.slice(t.indexOf('function kidsMajorSpec'), t.indexOf('export function keyTapQuality'));
  assert.ok(k.includes('spec.bassOut = null; spec.noteVel = 1;'));
  assert.equal(t.split('noteVel: spec.noteVel').length - 1, 4, 'press, iOS replay, held restrike, held morph');
  const e = src('js/audio/engine.js');
  assert.equal(e.split('opts.noteVel != null ? opts.noteVel : chordVelocity(midis.length)').length - 1, 2, 'playChord and morphChord honour noteVel');
});
