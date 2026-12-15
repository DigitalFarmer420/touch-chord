// One chart per song: a stored older two-chart song (sectionsFull) is rewritten to its Full chart when the library loads.
import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { store } from './dom-stub.js';
const R = new URL('../../', import.meta.url);
const V = readFileSync(new URL('js/version.js', R), 'utf8').match(/APP_VERSION = "([^"]+)"/)[1];
const html = readFileSync(new URL('index.html', R), 'utf8');
const schemaOf = id => html.match(new RegExp('<script type="application/json" id="' + id + '">([\\s\\S]*?)</script>'))[1];
const realDoc = globalThis.document;
globalThis.document = new Proxy(realDoc, { get: (t, k) => k === 'getElementById' ? (id => /^songSchema(13)?Json$/.test(id) ? { textContent: schemaOf(id) } : t.getElementById(id)) : t[k] });

const anh = JSON.parse(readFileSync(new URL('tests/fixtures/upload/anh-v12.json', R), 'utf8'));
const raw = Object.assign({ contractVersion: "1.2" }, anh.songs ? anh.songs[0] : anh);
assert.ok(raw.sectionsFull && raw.sectionsFull.length);
const entry = (id, ver) => ({ id, title: raw.song.title + id, artist: raw.song.artist, added: 1, song: JSON.parse(JSON.stringify(raw)), ver,
  choice: { simple: { '0:0': 'C' }, full: { '0:1': 'Dmaj7' } }, reviewed: { simple: {}, full: { '0:2': true } } });
store['touchChord.library.v1'] = JSON.stringify({ v: 1, active: 'a', sel: true, songs: [entry('a', 'simple'), entry('b', 'full')] });

const S = await import('../../js/state.js?v=' + V); S.boot();
const U = await import('../../js/songs/upload.js?v=' + V); U.boot();
const L = await import('../../js/songs/library.js?v=' + V); L.boot();

test('a stored two-chart song migrates to its one Full chart on load, Full picks kept', () => {
  const lib = JSON.parse(store['touchChord.library.v1']);
  assert.equal(lib.songs.length, 2);
  for (const e of lib.songs) {
    assert.equal(e.song.sectionsFull, undefined, e.id);
    assert.equal(e.ver, undefined, e.id);
    assert.deepEqual(e.choice, { '0:1': 'Dmaj7' }, e.id);
    assert.deepEqual(e.reviewed, { '0:2': true }, e.id);
    const full = new Set(raw.sectionsFull.flatMap(x => x.chords.map(c => c.chord)));
    assert.ok(e.song.sections.flatMap(x => x.chords.map(c => c.chord)).some(c => full.has(c)), e.id + ' keeps the Full chords');
  }
  assert.ok(S.shared.U && !S.shared.U.two && S.shared.U.raw.sectionsFull === undefined);
  assert.deepEqual(S.shared.U.choice, { '0:1': 'Dmaj7' });
});

test('the removed two-version code is gone', () => {
  for (const f of ['js/expert/model.js', 'js/expert/ui.js', 'js/songs/library.js', 'js/songs/upload.js', 'js/ui/upload-dialog.js']) {
    assert.doesNotMatch(readFileSync(new URL(f, R), 'utf8'), /chartFor|syncChart|libSetVer|choiceAll|\.two\b/, f);
  }
});
