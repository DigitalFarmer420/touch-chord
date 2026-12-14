import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const root = new URL('../../', import.meta.url).pathname;
const src = f => readFileSync(root + f, 'utf8');
const fn = (t, from, to) => t.slice(t.indexOf(from), t.indexOf(to, t.indexOf(from) + 1));

test('Kids piano: an off-star key sounds through the same suggestPlay as the gold key note, with its own single note', () => {
  const t = src('js/ui/strip.js');
  const apply = fn(t, 'export function applySuggestion', 'function suggestPlay');
  const key = fn(t, 'export function kidsKeyNote', '// v48: scale strip');
  assert.match(apply, /suggestPlay\(spec, hold, needReplay, pending\);\n}/, 'the star (magicPlay -> applySuggestion) ends in suggestPlay');
  assert.match(key, /stopChord\("suggest", null, null, true\)/, 'cuts the ringing note first, as magicPlay does');
  assert.match(key, /suggestPlay\(\{ type: "major", midis: \[midi\], bassOut: null \}, null, needReplay, pending\)/, 'one note, no bass, no hold');
  // the star spec (kidsSoloSpec) is one midi and no bass: the same shape
  assert.match(src('js/ui/keyboard.js'), /o\.midis = pick === null \? \[\] : \[pick\];\n  o\.bassOut = null;/);
});

test('Kids piano: the sound call of that path is the star original (group "suggest", bass null, the style sound, key false, one voice)', () => {
  const sp = fn(src('js/ui/strip.js'), 'function suggestPlay', 'export function kidsKeyNote');
  assert.match(sp, /ChordAudio\.playChord\(sg, spec\.midis, \{ bass: spec\.bassOut, sound: state\.sound, key: shared\.paKeyMidi != null \}\)/);
  assert.match(sp, /var sg = "suggest";/);
  assert.match(sp, /ChordAudio\.stopChord\("suggest"\);/);
});

test('Kids piano: a key press makes no chord: no finger, no soundFinger, no kidsMajorSpec, no hint miss', () => {
  const v = src('js/kids/view.js'), w = fn(v, 'function wireKey', 'function onNext');
  assert.doesNotMatch(w, /soundFinger|liftFinger|resoundHeldFinger|padKey|keyOf\(|paHintMiss|playAlongKeyOk/);
  assert.doesNotMatch(v, /from "\.\.\/ui\/touch\.js/);
});
