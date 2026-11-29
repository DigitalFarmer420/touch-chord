// Simple and Expert share one face for a song chord: mood from the quality,
// borrowed only when a chord tone or the slash bass is outside the key.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './dom-stub.js';

const R = new URL('../../', import.meta.url);
const V = readFileSync(new URL('js/version.js', R), 'utf8').match(/APP_VERSION = "([^"]+)"/)[1];
const html = readFileSync(new URL('index.html', R), 'utf8');
const schemaOf = id => html.match(new RegExp('<script type="application/json" id="' + id + '">([\\s\\S]*?)</script>'))[1];
const realDoc = globalThis.document;
globalThis.document = new Proxy(realDoc, { get: (t, k) => k === 'getElementById' ? (id => /^songSchema(13)?Json$/.test(id) ? { textContent: schemaOf(id) } : t.getElementById(id)) : t[k] });
const S = await import(`../../js/state.js?v=${V}`); S.boot();
const U = await import(`../../js/songs/upload.js?v=${V}`); U.boot();
const { songChipFace } = await import(`../../js/songs/jam.js?v=${V}`);
const playback = readFileSync(new URL('js/songs/playback.js', R), 'utf8');
const songgrid = readFileSync(new URL('js/ui/songgrid.js', R), 'utf8');

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function keyPc(tonic) {
  const m = String(tonic).match(/^([A-G])([#b])?$/);
  let pc = PC[m[1]];
  if (m[2] === '#') pc += 1;
  if (m[2] === 'b') pc -= 1;
  return (pc + 12) % 12;
}
function symbols(song) {
  const out = [];
  (song.sections || []).forEach(sec => (sec.bars || []).forEach(bar => (bar.chords || []).forEach(ch => {
    if (typeof ch.chord !== 'string' || !ch.chord) return;
    let sym = ch.chord;
    if (typeof ch.bass === 'string' && ch.bass) sym = sym.replace(/\/.*$/, '') + '/' + ch.bass.replace(/\u266d/g, 'b').replace(/\u266f/g, '#');
    out.push(sym);
  })));
  return [...new Set(out)];
}
function faces(text) {
  const song = JSON.parse(text).songs[0];
  const key = { pc: keyPc(song.song.key.tonic), mode: song.song.key.mode };
  const map = {};
  symbols(song).forEach(sym => {
    const step = U.upStep(key, sym, 1, 0, null);
    const face = songChipFace(step);
    map[sym] = face.mood + (face.borrowed ? ' borrowed' : '');
  });
  return map;
}

const ask = readFileSync(new URL('tests/fixtures/songs/all-i-ask.json', R), 'utf8');
const anh = readFileSync(new URL('tests/fixtures/upload/anh-v13.json', R), 'utf8');

test('Simple and Expert share one song-chord face', () => {
  assert.match(playback, /songChipFace\(s\)/);
  assert.match(songgrid, /songChipFace\(s\)/);
  assert.match(songgrid, /songChipFace\(matched\)/);
});

test('All I Ask and Anh Da On Hon use the same face for every chord', () => {
  const a = faces(ask);
  const b = faces(anh);
  assert.equal(a['A/B'], 'major');
  assert.equal(a['E/B'], 'major');
  assert.equal(a['F'], 'major borrowed');
  assert.ok(Object.keys(a).length > 8, 'All I Ask chords');
  assert.equal(b['G7'], 'tension borrowed');
  assert.equal(b['Bb'], 'major');
  assert.equal(b['Cm'], 'minor');
  Object.keys(a).forEach(sym => assert.equal(faces(ask)[sym], a[sym]));
  Object.keys(b).forEach(sym => assert.equal(faces(anh)[sym], b[sym]));
});
