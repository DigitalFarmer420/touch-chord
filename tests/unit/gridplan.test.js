// Song grid: white-key twins drop, every other chord is seated once.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import './dom-stub.js';

const R = new URL('../../', import.meta.url);
const V = readFileSync(new URL('js/version.js', R), 'utf8').match(/APP_VERSION = "([^"]+)"/)[1];
const html = readFileSync(new URL('index.html', R), 'utf8');
const schemaOf = id => html.match(new RegExp('<script type="application/json" id="' + id + '">([\\s\\S]*?)</script>'))[1];
const realDoc = globalThis.document;
globalThis.document = new Proxy(realDoc, { get: (t, k) => k === 'getElementById' ? (id => /^songSchema(13)?Json$/.test(id) ? { textContent: schemaOf(id) } : t.getElementById(id)) : t[k] });

const S = await import(`../../js/state.js?v=${V}`); S.boot();
const U = await import(`../../js/songs/upload.js?v=${V}`); U.boot();
const songApi = await import(`../../js/songs/song.js?v=${V}`);
const plan = await import(`../../js/songs/gridplan.js?v=${V}`);
const fit = await import(`../../js/songs/gridfit.js?v=${V}`);
const { VOICINGS } = await import(`../../js/theory/voicing.js?v=${V}`);
const { scaleDegrees } = await import(`../../js/theory/keys.js?v=${V}`);

const SCALE = [1, 3, 5, 7, 9, 11, 13];
const VIEWPORTS = [[360, 640], [384, 700], [412, 760], [412, 915], [780, 360], [820, 1180], [1180, 820], [780, 310], [780, 320], [844, 390], [915, 412], [1280, 800], [1440, 900]];
const ext = extra => Object.assign({ six: false, min7: false, maj7: false, nine: false, sus2: false, flat9: false, sharp9: false, thirteen: false, over: 0, flat5: false, sharp5: false }, extra);
const step = (pc, type, hc, extra, name) => ({ item: { rootPc: pc, type, extensions: ext(extra), rootName: name || String(pc) }, hc, name: name || String(pc) });
const pcsOf = key => scaleDegrees(key.pc, key.mode).map(d => d.pc);

function distinct(steps) {
  const seen = new Set();
  return (steps || []).filter(s => {
    if (!s || !s.item || typeof s.hc !== 'number' || s.item.rootPc == null) return false;
    const id = s.hc + '|' + plan.songChordKey(s.item);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

function check(built, steps, rows, key) {
  const cap = Math.max(0, rows - 1);
  const above = Math.min(2, Math.ceil(cap / 2));
  const kept = distinct(steps).filter(s => !plan.sameAsScaleChip(s, key));
  const placed = new Map();
  for (const s of distinct(steps)) {
    const white = key ? plan.scaleChipItem(key, s.item.rootPc) : null;
    const same = !!white && s.hc === plan.rootColumn(s.item.rootPc, pcsOf(key)) && VOICINGS.every(v => plan.chipNotes(s.item, v) === plan.chipNotes(white, v));
    assert.equal(plan.sameAsScaleChip(s, key), same);
    const id = s.hc + '|' + plan.songChordKey(s.item);
    if (same) assert.equal(built.cells[id], undefined);
  }
  for (const s of kept) {
    const id = s.hc + '|' + plan.songChordKey(s.item);
    const cell = built.cells[id];
    assert.ok(cell, 'missing ' + id);
    assert.equal(cell.stack, 0);
    const slot = cell.hc + '|' + cell.row;
    assert.equal(placed.has(slot), false, 'two chords in ' + slot);
    placed.set(slot, id);
  }
  assert.equal(placed.size, kept.length);
  for (const col of built.columns) {
    assert.ok(col.chords.length >= 1);
    assert.ok(col.chords.length <= (col.kind === 'scale' ? above + Math.min(2, cap - above) : rows));
  }
  const byRoot = {};
  for (const s of kept) {
    if (SCALE.includes(s.hc)) continue;
    const cell = built.cells[s.hc + '|' + plan.songChordKey(s.item)];
    (byRoot[s.item.rootPc] = byRoot[s.item.rootPc] || new Set()).add(cell.hc);
  }
  for (const pc of Object.keys(byRoot)) assert.equal(byRoot[pc].size, 1);
  assert.ok(built.lanes.includes('n') && built.total <= 5);
}

function songOf(text) {
  const b = U.upLoadBegin(text, { defer: true });
  let song = b.pending && b.pending.song;
  if (!song && b.list) {
    b.list.items.forEach((_, i) => U.upLoadCheck(b.list, i));
    song = b.list.rows[0] && b.list.rows[0].song;
  }
  if (!song || !song.song || !song.song.key) return null;
  const built = U.upBuild(song, {}, {}, 'full');
  built.locked = true;
  built.liveKey = null;
  S.shared.U = built;
  const tonic = song.song.key.tonic;
  const pc = ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 })[tonic[0]] + (tonic[1] === '#' ? 1 : tonic[1] === 'b' ? -1 : 0);
  const key = { pc: (pc + 12) % 12, mode: song.song.key.mode === 'minor' ? 'minor' : 'major' };
  return { steps: songApi.upSteps(key), key };
}

test('a matching white-key chord is dropped and a different one is seated', () => {
  const key = { pc: 4, mode: 'major' };
  const white = plan.scaleChipItem(key, 4);
  const hc = plan.rootColumn(4, pcsOf(key));
  const twin = step(4, white.type, hc, {});
  const added = step(4, white.type, hc, { min7: true });
  const slash = step(4, white.type, hc, { over: 7 });
  const other = step(4, 'minor', hc, {});
  assert.equal(plan.sameAsScaleChip(twin, key), true);
  assert.equal(plan.sameAsScaleChip(added, key), false);
  assert.equal(plan.sameAsScaleChip(slash, key), false);
  assert.equal(plan.sameAsScaleChip(other, key), false);
  const steps = [twin, added, slash, other, twin];
  const built = plan.songStackPlan(steps, 3, key);
  check(built, steps, 3, key);
  assert.equal(built.columns.flatMap(c => c.chords).length, 3);
  const home = built.columns.find(c => c.hc === hc);
  assert.deepEqual(home.chords.map(ch => ch.row), ['h', 's']);
});

test('a dropped chord steps on its white key', async () => {
  const { prog } = await import(`../../js/songs/playback.js?v=${V}`);
  const { decorateSongGrid } = await import(`../../js/ui/songgrid.js?v=${V}`);
  const key = { pc: 4, mode: 'major' };
  const hc = plan.rootColumn(4, pcsOf(key));
  const twin = step(4, 'major', hc, {});
  const note = { classList: { contains: c => c === 'ss-note', add() {}, remove() {} }, _tc: { hc, row: 'scale' } };
  const el = { querySelectorAll: () => [], classList: { add() {}, remove() {}, contains: () => false }, style: { setProperty() {}, removeProperty() {} } };
  prog.model = { key };
  prog.steps = [twin, twin];
  prog.targets = [];
  decorateSongGrid(el, [], [note], null, plan.songStackPlan(prog.steps, 3, key));
  assert.equal(prog.targets[0], note);
  assert.equal(prog.targets[1], note);
});

test('the planner names no chord, note, or song', () => {
  const src = readFileSync(new URL('../../js/songs/gridplan.js', import.meta.url), 'utf8');
  const strings = src.match(/(['"`])(?:\\.|(?!\1)[\s\S])*?\1/g) || [];
  assert.deepEqual(strings.filter(s => /^['"`][A-G](?:#|b|\u266f|\u266d)?(?:m|maj|dim|sus|add|[0-9])/.test(s) || /All I Ask|Anh/i.test(s)), []);
  assert.match(src, /placeChipMidis\(/);
  assert.match(readFileSync(new URL('../../js/ui/touch.js', import.meta.url), 'utf8'), /return placeChipMidis\(/);
});

test('light sits above dark, a guest joins a free neighbour, and a full pair keeps its own column', () => {
  const rows = plan.songStackPlan([step(4, 'minor', 5, {}, 'dark'), step(4, 'major', 5, {}, 'light')], 3);
  assert.deepEqual(rows.columns.find(c => c.hc === 5).chords.map(ch => ch.label + '@' + ch.row), ['light@h', 'dark@s']);
  const join = plan.songStackPlan([step(2, 'major', 2, { min7: true }, 'guest')], 3);
  assert.ok(join.columns.find(c => c.hc === 3).chords.some(ch => ch.label === 'guest'));
  const own = plan.songStackPlan([
    step(1, 'major', 1, {}), step(1, 'minor', 1, {}),
    step(3, 'major', 3, {}), step(3, 'minor', 3, {}),
    step(2, 'major', 2, {}, 'a'), step(2, 'minor', 2, {}, 'b')
  ], 3);
  assert.equal(own.columns.find(c => c.hc === 2).kind, 'between');
  assert.equal(own.columns.find(c => c.hc === 2).chords.length, 2);
});

test('every repo song seats each kept chord once', () => {
  const files = ['tests/fixtures/songs', 'tests/fixtures/upload'].flatMap(dir =>
    readdirSync(new URL(dir + '/', R)).filter(n => n.endsWith('.json') && !n.includes('expected') && !n.startsWith('diag')).map(n => dir + '/' + n));
  let songs = 0;
  for (const file of files) {
    let song;
    try { song = songOf(readFileSync(new URL(file, R), 'utf8')); } catch { continue; }
    if (!song || !song.steps.length) continue;
    songs++;
    for (const [w, h] of VIEWPORTS) {
      const box = w > h ? Math.max(44, h - 222) : Math.max(44, h - 450);
      const open = fit.songRowsThatFit(box, 44, fit.SONG_GAP);
      assert.ok(open * 44 + (open - 1) * fit.SONG_GAP <= box + 0.5, w + 'x' + h + ' rows ' + open + ' past ' + box);
      const rows = Math.max(2, open);
      check(plan.songStackPlan(song.steps, rows, song.key), song.steps, rows, song.key);
    }
  }
  assert.ok(songs >= 2);
  assert.equal(fit.SONG_GAP, 3);
  assert.equal(fit.songRowsThatFit(181, 44, fit.SONG_GAP), 3);
  assert.ok(4 * 44 + 3 * fit.SONG_GAP > 181);
  assert.match(fit.songStackTemplate(['h', 'n', 's']), /minmax\(44px, 1fr\)/);
  const slots = fit.pitchColumns([0]).slots;
  for (const hc of SCALE) assert.ok(slots.includes(hc));
});
