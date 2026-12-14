import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const root = new URL('../../', import.meta.url).pathname;
const src = f => readFileSync(root + f, 'utf8');

test('Kids keys: an off-star key plays its major triad with no bass voice, like the starred key', () => {
  const t = src('js/ui/touch.js');
  const k = t.slice(t.indexOf('function kidsMajorSpec'), t.indexOf('export function keyTapQuality'));
  assert.ok(k.includes('spec = computeSpec(); spec.bassOut = null;'), 'kidsMajorSpec drops the bass voice');
  // the starred key: kidsSoloSpec clears the bass too, and the song path plays that spec
  assert.ok(src('js/ui/keyboard.js').includes('o.bassOut = null;'));
  // every Kids key sound path goes through kidsMajorSpec: the definition plus press, iOS replay, held refresh
  assert.equal(t.split('kidsMajorSpec(finger)').length - 1, 4);
});
