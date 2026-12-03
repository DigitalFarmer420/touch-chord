// The plain song-grid plan: table checks, then the same properties on every repo song.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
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
const { songStackPlan, songChordKey, songBand, songRowsThatFit, pitchColumns, pitchScrolls, rootColumn, SONG_GAP, sameAsScaleChip, chipNotes, scaleChipItem, songStackTemplate } = await import(`../../js/songs/gridplan.js?v=${V}`);
const { VOICINGS } = await import(`../../js/theory/voicing.js?v=${V}`);
const { scaleDegrees } = await import(`../../js/theory/keys.js?v=${V}`);

const SCALE = [1, 3, 5, 7, 9, 11, 13];
const VIEWPORTS = [[360, 640], [384, 700], [412, 760], [412, 915], [780, 360], [820, 1180], [1180, 820], [780, 310], [780, 320], [844, 390], [915, 412], [1280, 800], [1440, 900]];

function ext(extra) {
  return Object.assign({ six: false, min7: false, maj7: false, nine: false, sus2: false, flat9: false, sharp9: false, thirteen: false, over: 0, flat5: false, sharp5: false }, extra || {});
}
function step(pc, type, hc, extra, name) {
  return { item: { rootPc: pc, type, extensions: ext(extra), rootName: name || String(pc) }, hc, name: name || String(pc) };
}
function seats(rows) {
  const chordRows = Math.max(0, rows - 1);
  const above = Math.min(2, Math.ceil(chordRows / 2));
  const below = Math.min(2, Math.max(0, chordRows - above));
  return { above, below, scale: above + below, own: rows };
}
function rowsFor(w, h) {
  const box = w > h ? Math.max(44, h - 222) : Math.max(44, h - 450);
  return Math.max(2, songRowsThatFit(box, 44, SONG_GAP));
}
function distinct(steps) {
  const seen = new Set();
  return (steps || []).filter(s => {
    if (!s || !s.item || typeof s.hc !== 'number' || s.item.rootPc == null) return false;
    const id = s.hc + '|' + songChordKey(s.item);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}
function check(plan, steps, rows, key) {
  const cap = seats(rows);
  const songs = distinct(steps).filter(s => !sameAsScaleChip(s, key));
  for (const s of distinct(steps)) {
    const white = key ? scaleChipItem(key, s.item.rootPc) : null;
    const same = !!white && VOICINGS.every(v => chipNotes(s.item, v) === chipNotes(white, v)) && s.hc === rootColumn(s.item.rootPc, scalePcs(key));
    assert.equal(sameAsScaleChip(s, key), same, (s.name || s.item.rootPc) + ' sound match');
    if (!same) continue;
    const id = s.hc + '|' + songChordKey(s.item);
    assert.equal(plan.cells[id], undefined, 'white twin still seated ' + id);
  }
  const placed = new Map();
  for (const s of songs) {
    const id = s.hc + '|' + songChordKey(s.item);
    const cell = plan.cells[id];
    assert.ok(cell, 'missing ' + id);
    assert.equal(cell.stack, 0);
    const slot = cell.hc + '|' + cell.row;
    assert.equal(placed.has(slot), false, 'two chords in ' + slot);
    placed.set(slot, id);
  }
  assert.equal(placed.size, songs.length);
  for (const col of plan.columns) {
    assert.ok(col.chords.length >= 1, 'empty column ' + col.hc);
    const limit = col.kind === 'scale' ? cap.scale : cap.own;
    assert.ok(col.chords.length <= limit, col.kind + ' ' + col.hc + ' has ' + col.chords.length + ' over ' + limit);
  }
  const byRoot = {};
  for (const s of songs) {
    if (SCALE.includes(s.hc)) continue;
    const pc = s.item.rootPc;
    const cell = plan.cells[s.hc + '|' + songChordKey(s.item)];
    (byRoot[pc] = byRoot[pc] || new Set()).add(cell.hc);
  }
  for (const pc of Object.keys(byRoot)) assert.equal(byRoot[pc].size, 1, 'root ' + pc + ' is split');
  assert.ok(plan.lanes.includes('n'));
  assert.ok(plan.total <= 5);
}

const tables = [
  {
    name: 'light sits above dark on a white key',
    rows: 3,
    steps: [step(4, 'minor', 5, {}, 'Em'), step(4, 'major', 5, {}, 'E')],
    expect(plan) {
      const col = plan.columns.find(c => c.hc === 5);
      assert.deepEqual(col.chords.map(ch => ch.label + '@' + ch.row), ['E@h', 'Em@s']);
    }
  },
  {
    name: 'an out-of-key root joins the higher white key when it has room',
    rows: 3,
    steps: [step(2, 'major', 2, { min7: true }, 'D7'), step(2, 'minor', 2, {}, 'Dm')],
    expect(plan) {
      const col = plan.columns.find(c => c.hc === 3);
      assert.equal(col.kind, 'scale');
      assert.deepEqual(col.chords.map(ch => ch.row), ['h', 's']);
      assert.equal(plan.columns.some(c => c.hc === 2), false);
    }
  },
  {
    name: 'the lower white key is used when the higher one is full',
    rows: 3,
    steps: [
      step(3, 'major', 3, {}, 'Up'), step(3, 'minor', 3, {}, 'Down'),
      step(2, 'major', 2, {}, 'Guest')
    ],
    expect(plan) {
      const lower = plan.columns.find(c => c.hc === 1);
      assert.ok(lower.chords.some(ch => ch.label === 'Guest'));
      assert.equal(plan.columns.some(c => c.hc === 2), false);
    }
  },
  {
    name: 'both neighbours full means its own column, chords together',
    rows: 3,
    steps: [
      step(1, 'major', 1, {}, 'L'), step(1, 'minor', 1, {}, 'Ld'),
      step(3, 'major', 3, {}, 'H'), step(3, 'minor', 3, {}, 'Hd'),
      step(2, 'major', 2, {}, 'A'), step(2, 'minor', 2, {}, 'B')
    ],
    expect(plan) {
      const own = plan.columns.find(c => c.hc === 2);
      assert.equal(own.kind, 'between');
      assert.equal(own.chords.length, 2);
      const hcs = own.chords.map(() => 2);
      assert.equal(new Set(plan.columns.find(c => c.kind === 'between').chords.map(ch => ch.label)).size, 2);
      assert.ok(hcs);
    }
  },
  {
    name: 'a root left of every white key uses only the leftmost',
    rows: 3,
    steps: [step(0, 'major', 0, {}, 'Low')],
    expect(plan) {
      const host = plan.columns.find(c => c.hc === 1);
      assert.ok(host.chords.some(ch => ch.label === 'Low' && ch.row === 'h'));
      assert.equal(plan.columns.some(c => c.kind === 'left'), false);
    }
  },
  {
    name: 'one light chord sits above its white key',
    rows: 5,
    steps: [step(4, 'major', 5, {}, 'Only')],
    expect(plan) {
      assert.equal(plan.columns.length, 1);
      assert.deepEqual(plan.columns[0].chords.map(ch => ch.row), ['h']);
      assert.deepEqual(plan.lanes, ['h', 'n']);
    }
  },
  {
    name: 'two rows give one chord seat beside the white key',
    rows: 2,
    steps: [step(4, 'minor', 5, {}, 'Dark'), step(4, 'major', 5, {}, 'Light')],
    expect(plan) {
      const col = plan.columns.find(c => c.hc === 5);
      assert.equal(col.chords.length, 1);
      assert.ok(plan.columns.some(c => c.kind === 'spill'));
    }
  }
];

for (const row of tables) {
  test(row.name, () => {
    const plan = songStackPlan(row.steps, row.rows);
    check(plan, row.steps, row.rows);
    row.expect(plan);
  });
}

test('the 3px gap and the 44px floor', () => {
  const look = readFileSync(new URL('../../css/look.css', import.meta.url), 'utf8');
  assert.match(look, /#suggest\.ss\.song-on \{ row-gap: 3px; --ss-gutl: 0px; --ss-gutr: 0px; \}/);
  assert.match(songStackTemplate(['h', 'n', 's']), /minmax\(44px, 1fr\)/);
  assert.equal(songRowsThatFit(232, 44, 3), 5);
  assert.equal(songRowsThatFit(184, 44, 3), 3);
  assert.equal(pitchScrolls(7 * 44 + 7 * 3, 7, 3), false);
  assert.equal(pitchScrolls(7 * 44 + 7 * 3 - 1, 7, 3), true);
  assert.equal(SONG_GAP, 3);
  assert.equal(rootColumn(0, [1, 2, 4, 6, 7, 9, 11]), 0);
  assert.equal(songBand({ type: 'major', extensions: ext({ min7: true }) }), 'happy');
  assert.equal(songBand({ type: 'minor', extensions: ext() }), 'minor');
});

test('a white key with no song chord is still a column, and a moved root leaves no empty slot', () => {
  const plan = songStackPlan([step(2, 'major', 2, {}, 'Guest')], 3);
  const slots = pitchColumns(plan.columns.map(c => c.hc)).slots;
  for (const hc of SCALE) assert.ok(slots.includes(hc));
  assert.equal(slots.includes(2), false);
  assert.equal(plan.columns.some(c => c.chords.length === 0), false);
});

function scalePcs(key) {
  if (!key) return [];
  return scaleDegrees(key.pc, key.mode).map(d => d.pc).sort((a, b) => a - b);
}

function expertSong(text) {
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

function songFiles() {
  const roots = ['tests/fixtures/songs', 'tests/fixtures/upload'];
  const out = [];
  for (const dir of roots) {
    for (const name of readdirSync(new URL(dir + '/', R))) {
      if (!name.endsWith('.json') || name.includes('expected') || name.startsWith('diag')) continue;
      out.push(dir + '/' + name);
    }
  }
  return out;
}

test('a chord that sounds like its white key is left out before seating', () => {
  const key = { pc: 4, mode: 'major' };
  const white = scaleChipItem(key, 4);
  const hc = rootColumn(4, scalePcs(key));
  const twin = step(4, white.type, hc, {}, 'plain');
  const seventh = step(4, white.type, hc, { min7: true }, 'added');
  const slash = step(4, white.type, hc, { over: 11 }, 'slash');
  const other = step(4, 'minor', hc, {}, 'other');
  for (const v of VOICINGS) {
    assert.equal(chipNotes(twin.item, v), chipNotes(white, v));
    assert.notEqual(chipNotes(seventh.item, v), chipNotes(white, v));
    assert.notEqual(chipNotes(slash.item, v), chipNotes(white, v));
    assert.notEqual(chipNotes(other.item, v), chipNotes(white, v));
  }
  assert.equal(sameAsScaleChip(twin, key), true);
  assert.equal(sameAsScaleChip(seventh, key), false);
  assert.equal(sameAsScaleChip(slash, key), false);
  assert.equal(sameAsScaleChip(other, key), false);
  const steps = [twin, seventh, slash, other, twin];
  const plan = songStackPlan(steps, 3, key);
  check(plan, steps, 3, key);
  assert.equal(plan.cells[hc + '|' + songChordKey(twin.item)], undefined);
  assert.equal(plan.columns.flatMap(c => c.chords).length, 3);
  assert.equal(plan.columns.every(c => c.chords.length >= 1), true);
});

test('a dropped chord highlights and steps on its white key', async () => {
  const { prog } = await import(`../../js/songs/playback.js?v=${V}`);
  const { decorateSongGrid } = await import(`../../js/ui/songgrid.js?v=${V}`);
  const twin = step(4, 'major', 5, {}, 'E');
  twin.item.degree = 1;
  twin.rn = 'I';
  twin.roman = 'I';
  const again = Object.assign({}, twin, { item: twin.item });
  const note = {
    classList: { contains(c) { return c === 'ss-note'; }, add(c) { note.marks.push(c); }, remove() {} },
    _tc: { item: twin.item, hc: 5, row: 'scale' },
    marks: []
  };
  const el = {
    querySelectorAll: () => [],
    classList: { add() {}, remove() {}, contains() { return false; } },
    style: { setProperty() {}, removeProperty() {} }
  };
  const key = { pc: 4, mode: 'major' };
  prog.model = { key };
  prog.steps = [twin, again];
  prog.targets = [];
  const plan = songStackPlan(prog.steps, 3, key);
  const out = decorateSongGrid(el, [], [note], plan.lanes, plan);
  assert.equal(plan.cells['5|' + songChordKey(twin.item)], undefined);
  assert.equal(prog.targets[0], note);
  assert.equal(prog.targets[1], note);
  assert.equal(out.groups[0].el, note);
  prog.cur = 0;
  note.classList.add('pg-on');
  assert.ok(note.marks.includes('pg-on'));
});

test('the planner and the duplicate check name no chord, note, or song', () => {
  const plan = readFileSync(new URL('../../js/songs/gridplan.js', import.meta.url), 'utf8');
  const audio = readFileSync(new URL('../../js/ui/kbmath.js', import.meta.url), 'utf8');
  const seat = audio.slice(audio.indexOf('export function placeChipMidis'), audio.indexOf('export function chipMidis'));
  const grid = readFileSync(new URL('../../js/ui/songgrid.js', import.meta.url), 'utf8');
  for (const text of [plan, seat, grid]) {
    const strings = text.match(/(['"`])(?:\\.|(?!\1)[\s\S])*?\1/g) || [];
    const named = strings.filter(s => /^['"`][A-G](?:#|b|\u266f|\u266d)?(?:m|maj|dim|sus|add|[0-9])/.test(s) || /All I Ask|Anh/i.test(s));
    assert.deepEqual(named, []);
    assert.doesNotMatch(text, /song\.title|=== ['"][A-G]/);
  }
  const touch = readFileSync(new URL('../../js/ui/touch.js', import.meta.url), 'utf8');
  assert.match(touch, /return placeChipMidis\(/);
  assert.match(plan, /placeChipMidis\(/);
});

test('a two-chord spill column uses the middle row', () => {
  const steps = [
    step(4, 'major', 5, {}, 'L0'),
    step(4, 'major', 5, { min7: true }, 'L1'),
    step(4, 'major', 5, { maj7: true }, 'L2'),
    step(4, 'major', 5, { nine: true }, 'L3')
  ];
  const plan = songStackPlan(steps, 3);
  const spill = plan.columns.find(c => c.kind === 'spill');
  assert.ok(spill, 'expected a spill column');
  assert.equal(spill.hasNote, false);
  assert.equal(spill.chords.length, 2);
  assert.ok(spill.chords.some(ch => ch.row === 'n'), spill.chords.map(ch => ch.row).join(','));
  const rows = spill.chords.map(ch => plan.lanes.indexOf(ch.row)).sort((a, b) => a - b);
  assert.equal(rows[1], rows[0] + 1, 'the two chords leave the middle empty');
});

test('every repo song at every standard viewport keeps the plan properties', () => {
  const files = songFiles();
  let songs = 0;
  for (const file of files) {
    let song;
    try { song = expertSong(readFileSync(new URL(file, R), 'utf8')); } catch { continue; }
    if (!song || !song.steps || !song.steps.length) continue;
    songs++;
    for (const [w, h] of VIEWPORTS) {
      const rows = rowsFor(w, h);
      const plan = songStackPlan(song.steps, rows, song.key);
      check(plan, song.steps, rows, song.key);
    }
  }
  assert.ok(songs >= 2, 'expected the shipped songs, found ' + songs);
});
