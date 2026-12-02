// The pure grid planner: order, the anchored scale row, side columns, spill, mood, 44px.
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
const songApi = await import(`../../js/songs/song.js?v=${V}`);
const { songStackPlan, planLayoutText, pitchColumns, pitchScrolls, rootColumn, songBand, songRowsThatFit } = await import(`../../js/songs/gridplan.js?v=${V}`);
const { songMood, songChipFace } = await import(`../../js/songs/jam.js?v=${V}`);

function ext(extra) {
  return Object.assign({ six: false, min7: false, maj7: false, nine: false, sus2: false, flat9: false, sharp9: false, thirteen: false, over: 0, flat5: false, sharp5: false }, extra || {});
}
function item(pc, type, extra, name) {
  return { rootPc: pc, type: type, extensions: ext(extra), rootName: name || String(pc) };
}
function step(pc, type, hc, extra, name) {
  return { item: item(pc, type, extra, name), hc: hc, name: name };
}
const D_MAJOR = [1, 2, 4, 6, 7, 9, 11];

test('lowest root is the left column and the scale row stays in the middle', () => {
  const plan = songStackPlan([
    step(0, 'major', rootColumn(0, D_MAJOR), {}, 'C'),
    step(11, 'major', rootColumn(11, D_MAJOR), {}, 'B'),
    step(2, 'minor', rootColumn(2, D_MAJOR), {}, 'Dm')
  ]);
  assert.ok(plan.lanes.includes('n'), 'the scale row is anchored');
  assert.equal(plan.lanes.indexOf('n'), plan.above);
  assert.equal(plan.total, plan.above + 1 + plan.below);
  assert.equal(plan.base, true);
  const hcs = plan.columns.map(c => c.hc);
  assert.deepEqual(hcs, hcs.slice().sort((a, b) => a - b));
  assert.ok(hcs[0] < hcs[hcs.length - 1], 'C is left of B');
  assert.match(planLayoutText(plan), /base: seven scale chips/);
});

test('an unplayed base row is still there when the song uses none of those notes', () => {
  const plan = songStackPlan([step(0, 'major', 0, {}, 'C'), step(0, 'minor', 0, {}, 'Cm')]);
  assert.ok(plan.lanes.includes('n'));
  assert.match(planLayoutText(plan), /\[base\]|seven scale chips/);
});

test('same-root major stays above minor, including when minors outnumber and rows are tight', () => {
  [2, 3, 4, 5, 6].forEach(max => {
    const plan = songStackPlan([
      step(4, 'minor', 5, { min7: true }, 'Em7'),
      step(4, 'minor', 5, {}, 'Em'),
      step(4, 'minor', 5, { nine: true }, 'Em9'),
      step(4, 'major', 5, {}, 'E'),
      step(4, 'dim', 5, {}, 'Edim')
    ], max);
    const byCol = {};
    Object.keys(plan.cells).forEach(k => {
      const cell = plan.cells[k];
      (byCol[cell.hc] = byCol[cell.hc] || []).push({ key: k, cell: cell });
    });
    Object.keys(byCol).forEach(hc => {
      const happy = byCol[hc].filter(x => songBand(stepFromKey(x.key)) !== 'minor');
      const minor = byCol[hc].filter(x => songBand(stepFromKey(x.key)) === 'minor');
      happy.forEach(h => minor.forEach(m => {
        const hr = plan.lanes.indexOf(h.cell.row);
        const mr = plan.lanes.indexOf(m.cell.row);
        assert.ok(hr < mr, 'max ' + max + ' col ' + hc + ' happy ' + hr + ' minor ' + mr);
      }));
    });
    assert.equal(plan.minorOnTop, false);
    assert.ok(Object.keys(plan.cells).every(k => plan.cells[k].stack === 0));
  });
});

function stepFromKey(key) {
  const bits = key.split('|');
  const type = bits[2];
  const extra = {};
  bits.slice(4).forEach(pair => {
    const [k, v] = pair.split('=');
    extra[k] = v === 'true' ? true : v;
  });
  return { item: { type: type, extensions: extra } };
}

test('five rows include the base row, and a sixth chord spills instead of opening another row', () => {
  const chords = [0, 1, 2, 3, 4, 5].map(i => step(2, i < 3 ? 'major' : 'minor', 3, { nine: i }, 'D' + i));
  [3, 5, 6].forEach(max => {
    const plan = songStackPlan(chords, max);
    assert.ok(plan.total <= 5, 'maxRows ' + max + ' opened ' + plan.total);
    assert.equal(plan.lanes[plan.above], 'n');
    assert.equal(plan.total, plan.above + 1 + plan.below);
    assert.ok(plan.above <= 2 && plan.below <= 2);
    assert.ok(Object.values(plan.cells).every(c => c.stack === 0));
    const home = plan.columns.find(c => c.kind === 'scale');
    const spill = plan.columns.filter(c => c.kind === 'spill');
    assert.ok(home && home.chords.length <= 4);
    assert.ok(spill.length >= 1, 'the sixth chord leaves the root column');
    spill.forEach(col => {
      assert.ok(col.chords.every(ch => ch.row !== 'n'), 'spill middle stays empty');
      assert.match(planLayoutText(plan), /\[empty\]/);
    });
  });
  const full = songStackPlan(chords);
  const home = full.columns.find(c => c.kind === 'scale');
  const spill = full.columns.find(c => c.kind === 'spill');
  assert.equal(home.chords.length, 4, 'two above and two below the base row');
  assert.equal(spill.chords.length, 2, 'the overflow is a pair, not one chord');
  assert.ok(spill.hc < home.hc, 'D spills into the gap on its left');
});

test('six C chords and six D chords share one spill column between them', () => {
  const many = (pc, hc, name) => [0, 1, 2, 3, 4, 5].map(i => step(pc, i < 3 ? 'major' : 'minor', hc, { nine: i }, name + i));
  const plan = songStackPlan(many(0, 1, 'C').concat(many(2, 3, 'D')));
  assert.equal(plan.total, 5);
  assert.equal(plan.lanes[plan.above], 'n');
  const spill = plan.columns.filter(c => c.kind === 'spill');
  assert.equal(spill.length, 1, 'one column between C and D');
  assert.equal(spill[0].hc, 2);
  assert.equal(spill[0].chords.length, 4);
  assert.ok(spill[0].chords.every(ch => ch.row !== 'n'));
  const text = planLayoutText(plan);
  const lines = text.split('\n');
  const at = lines.findIndex(l => l.indexOf('hc 2') >= 0);
  const body = lines.slice(at + 1, at + 6);
  assert.deepEqual(body, [
    '  D2  (happy side)',
    '  D5  (minor side)',
    '  [empty]',
    '  C2  (happy side)',
    '  C5  (minor side)'
  ]);
  const cHome = plan.columns.find(c => c.hc === 1);
  const dHome = plan.columns.find(c => c.hc === 3);
  assert.equal(cHome.chords.length, 4);
  assert.equal(dHome.chords.length, 4);
  assert.match(text, /\[base\]/);
});

test('a root fills its four seats, crossing the middle, before one chord spills', () => {
  const five = [0, 1, 2, 3, 4].map(i => step(0, 'major', 1, { nine: i }, 'C' + i));
  const plan = songStackPlan(five);
  const home = plan.columns.find(c => c.kind === 'scale');
  const spill = plan.columns.find(c => c.kind === 'spill');
  assert.equal(home.chords.length, 3, 'one more chord moves with the single overflow');
  assert.equal(spill.chords.length, 2, 'the spill is a pair, not a stub');
  assert.ok(home.chords.some(ch => ch.row !== 'h' && ch.row !== 'b'), 'a light chord uses the rows below the middle');
  const tight = songStackPlan([
    step(4, 'major', 5, {}, 'E'),
    step(4, 'major', 5, { over: 7 }, 'E/B')
  ], 3);
  assert.equal(tight.columns.length, 1, 'two light chords share E when the screen has one row on each side');
  assert.ok(tight.columns[0].chords.some(ch => ch.row === 'h') && tight.columns[0].chords.some(ch => ch.row === 's'));
});

test('a dark chord uses the free middle row when the rows below are full', () => {
  const plan = songStackPlan([
    step(0, 'minor', 0, {}, 'Cm'),
    step(0, 'minor', 0, { min7: true }, 'Cm7'),
    step(0, 'minor', 0, { nine: true }, 'Cm9')
  ]);
  assert.equal(plan.columns.length, 1);
  const rows = plan.columns[0].chords.map(ch => ch.row);
  assert.ok(rows.indexOf('s') >= 0 && rows.indexOf('n') >= 0, 'the extra dark chord uses the free middle row');
});

test('D7 and Dm join the D# column, and C joins C#, on a 4-row grid', () => {
  const plan = songStackPlan([
    step(1, 'major', 1, { min7: true }, 'C#7'),
    step(1, 'minor', 1, {}, 'C#m'),
    step(0, 'major', 0, {}, 'C'),
    step(2, 'major', 2, { min7: true }, 'D7'),
    step(2, 'minor', 2, {}, 'Dm')
  ], 4);
  const csharp = plan.columns.find(c => c.hc === 1);
  assert.deepEqual(csharp.chords.map(ch => ch.label + '@' + ch.row), ['C#7@h', 'C@b', 'C#m@s']);
  const dSharp = plan.columns.find(c => c.hc === 3);
  assert.equal(dSharp.kind, 'scale');
  assert.deepEqual(dSharp.chords.map(ch => ch.label + '@' + ch.row), ['D7@h', 'Dm@s']);
  assert.ok(!plan.columns.some(c => c.hc === 0 || c.hc === 2));
});

test('a between root uses the lower neighbour only when the upper one is full', () => {
  const plan = songStackPlan([
    step(3, 'major', 3, {}, 'D#'),
    step(3, 'major', 3, { min7: true }, 'D#7'),
    step(3, 'minor', 3, {}, 'D#m'),
    step(2, 'major', 2, { min7: true }, 'D7'),
    step(2, 'minor', 2, {}, 'Dm')
  ], 4);
  const csharp = plan.columns.find(c => c.hc === 1);
  assert.deepEqual(csharp.chords.map(ch => ch.label + '@' + ch.row), ['D7@h', 'Dm@s']);
  assert.ok(!plan.columns.some(c => c.hc === 2));
  const dSharp = plan.columns.find(c => c.hc === 3);
  assert.equal(dSharp.chords.length, 3);
});

test('All I Ask at 4 rows seats C with C# and D with D#', () => {
  const plan = songStackPlan(expertSteps(askText), 4);
  assert.deepEqual(plan.lanes, ['b', 'h', 'n', 's']);
  const at = hc => plan.columns.find(c => c.hc === hc);
  assert.deepEqual(at(1).chords.map(ch => ch.label + '@' + ch.row), ['C#7@h', 'C@b', 'C#m@s']);
  assert.deepEqual(at(3).chords.map(ch => ch.label + '@' + ch.row), ['D7@h', 'Dm@s']);
  assert.ok(at(7).chords.some(ch => ch.label === 'F' && ch.row === 'h'));
  assert.ok(at(7).chords.some(ch => ch.label === 'F#m'));
  assert.equal(at(8).kind, 'between', 'Gm fits in neither neighbour');
  assert.ok(at(8).chords.some(ch => ch.label === 'Gm'));
  assert.ok(at(13).chords.some(ch => ch.label === 'Bb/C' && ch.row === 'b'));
  assert.ok(at(13).chords.some(ch => ch.label === 'B'));
  assert.ok(!plan.columns.some(c => c.hc === 0 || c.hc === 2 || c.hc === 6 || c.hc === 12 || c.kind === 'spill'));
  assert.equal(plan.columns.length, 8);
});

test('out-of-key roots below the scale join the first scale note while it has room', () => {
  // Lowest scale note is F, so C C# D Eb E all sit to its left.
  const scale = [5, 6, 7, 8, 9, 10, 11];
  const three = [0, 1, 2].map(pc => step(pc, 'major', rootColumn(pc, scale), {}, 'p' + pc));
  three.forEach(s => assert.equal(s.hc, 0));
  const one = songStackPlan(three);
  const joined = one.columns.find(c => c.hc === 1);
  assert.equal(joined.kind, 'scale');
  assert.equal(joined.chords.length, 2, 'the two roots nearest F take its two seats above');
  const left = one.columns.filter(c => c.kind === 'left');
  assert.equal(left.length, 1, 'the third root keeps its own column');
  assert.equal(left[0].chords.length, 1);
  const seven = [
    step(0, 'major', 0, {}, 'C'), step(0, 'minor', 0, {}, 'Cm'),
    step(1, 'major', 0, {}, 'C#'), step(2, 'major', 0, {}, 'D'),
    step(3, 'major', 0, {}, 'Eb'), step(4, 'major', 0, {}, 'E'),
    step(4, 'minor', 0, {}, 'Em')
  ];
  const two = songStackPlan(seven);
  const home = two.columns.find(c => c.hc === 1);
  assert.equal(home.chords.length, 3, 'E, Em and Eb fit beside F');
  const sides = two.columns.filter(c => c.kind === 'left');
  assert.equal(sides.length, 3, 'D, C# and C no longer fit, so each keeps a column');
  assert.deepEqual(sides.map(c => c.chords.length), [2, 1, 1]);
  assert.ok(sides.some(c => c.chords.some(ch => ch.row === 'n')), 'a pair that keeps its own column uses the middle row');
  assert.ok(sides[0].hc < sides[1].hc, 'the lower root is further left');
});

test('out-of-key roots above the scale join the last scale note, and a full root still spills', () => {
  const scale = [0, 1, 2, 3, 4, 5, 6];
  const three = [7, 8, 9].map(pc => step(pc, 'major', rootColumn(pc, scale), {}, 'p' + pc));
  const one = songStackPlan(three);
  assert.equal(one.columns.find(c => c.hc === 13).chords.length, 2, 'the two roots nearest B join it');
  assert.equal(one.columns.filter(c => c.kind === 'right').length, 1);
  const seven = [0, 1, 2, 3, 4, 5, 6].map(i => step(11, i < 4 ? 'major' : 'minor', 14, { nine: i }, 'B' + i));
  const plan = songStackPlan(seven);
  assert.deepEqual(plan.columns.map(c => c.chords.length), [5, 2], 'seven chords of one root need two columns');
  assert.equal(plan.columns[0].kind, 'right');
  assert.equal(plan.columns[1].kind, 'right');
  assert.ok(plan.columns[0].hc < plan.columns[1].hc);
  const between = songStackPlan([step(5, 'major', rootColumn(5, D_MAJOR), {}, 'F'), step(5, 'minor', rootColumn(5, D_MAJOR), {}, 'Fm')]);
  const host = between.columns.find(c => c.hc === 7);
  assert.equal(host.kind, 'scale', 'F joins F#, the higher neighbour');
  assert.deepEqual(host.chords.map(ch => ch.label), ['F', 'Fm']);
  assert.ok(!between.columns.some(c => c.kind === 'between'));
});

test('mood colour stays on the chord and the scale columns are always in the pitch map', () => {
  const dom = { type: 'major', extensions: ext({ min7: true }) };
  assert.equal(songBand(dom), 'happy', 'plain dominant 7 sits above the scale');
  assert.equal(songMood(dom), 'tension', 'and it is still coloured taupe');
  assert.equal(songMood({ type: 'major', extensions: ext() }), 'major');
  assert.equal(songMood({ type: 'minor', extensions: ext() }), 'minor');
  assert.equal(songChipFace({ item: dom, outside: true }).borrowed, true);
  const cols = pitchColumns([-2, 0, 6, 14, 16]);
  [1, 3, 5, 7, 9, 11, 13].forEach(hc => assert.ok(cols.slots.includes(hc), 'scale column ' + hc));
  assert.ok(cols.start[-2] < cols.start[0]);
  assert.ok(cols.start[0] < cols.start[1]);
  assert.ok(cols.start[14] > cols.start[13]);
  assert.equal(cols.halves, cols.slots.length * 2);
});

test('the grid scrolls only when a column would be under 44px', () => {
  assert.equal(pitchScrolls(44 * 7, 7), false);
  assert.equal(pitchScrolls(44 * 7 - 1, 7), true);
  assert.equal(pitchScrolls(440, 10), false);
  assert.equal(pitchScrolls(439, 10), true);
  assert.equal(pitchScrolls(0, 8), false);
  assert.equal(songRowsThatFit(236, 44, 4), 5);
  assert.equal(songRowsThatFit(150, 44, 0), 3);
});

test('a 3px song gap is counted in the row fit and the 44px column floor', () => {
  const look = readFileSync(new URL('../../css/look.css', import.meta.url), 'utf8');
  assert.match(look, /#suggest\.ss\.song-on \{ row-gap: 3px; \}/);
  assert.match(look, /song-on \.ss-note \{ margin-left: 1\.5px; margin-right: 1\.5px; \}/);
  // 5 rows of 44 with 3px between them is 5*44 + 4*3 = 232. One pixel less fits 4.
  assert.equal(songRowsThatFit(232, 44, 3), 5);
  assert.equal(songRowsThatFit(231, 44, 3), 4);
  assert.equal(songRowsThatFit(185, 44, 3), 4);
  assert.equal(songRowsThatFit(184, 44, 3), 3);
  assert.equal(pitchScrolls(7 * 44 + 7 * 3, 7, 3), false);
  assert.equal(pitchScrolls(7 * 44 + 7 * 3 - 1, 7, 3), true);
});

function expertSteps(text) {
  const b = U.upLoadBegin(text, { defer: true });
  let song = b.pending && b.pending.song;
  if (!song && b.list) {
    b.list.items.forEach((_, i) => U.upLoadCheck(b.list, i));
    song = b.list.rows[0] && b.list.rows[0].song;
  }
  assert.ok(song, 'fixture loaded');
  const built = U.upBuild(song, {}, {}, 'full');
  built.locked = true;
  built.liveKey = null;
  S.shared.U = built;
  const tonic = song.song.key.tonic;
  const pc = ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 })[tonic[0]] + (tonic[1] === '#' ? 1 : tonic[1] === 'b' ? -1 : 0);
  return songApi.upSteps({ pc: (pc + 12) % 12, mode: song.song.key.mode === 'minor' ? 'minor' : 'major' });
}

const anhText = readFileSync(new URL('tests/fixtures/upload/anh-v13.json', R), 'utf8');
const askText = readFileSync(new URL('tests/fixtures/songs/all-i-ask.json', R), 'utf8');
const anhDump = readFileSync(new URL('tests/unit/fixtures/anh-grid.txt', R), 'utf8');
const askDump = readFileSync(new URL('tests/unit/fixtures/all-i-ask-grid.txt', R), 'utf8');

test('Anh Da On Hon (Expert full chart) matches the planner snapshot', () => {
  const plan = songStackPlan(expertSteps(anhText));
  const text = planLayoutText(plan);
  assert.equal(text, anhDump);
  assert.ok(plan.lanes.includes('n'));
  assert.ok(plan.columns.every(c => c.chords.length <= 5 && c.hasNote));
  assert.equal(plan.columns.length, 7, 'every Anh full-chart root is an Eb major scale note');
});

test('All I Ask matches the planner snapshot', () => {
  const plan = songStackPlan(expertSteps(askText));
  const text = planLayoutText(plan);
  assert.equal(text, askDump);
  assert.ok(plan.lanes.includes('n'));
  assert.ok(plan.columns.every(c => c.chords.length <= 5));
  assert.ok(plan.columns.length >= 7, 'the song spreads across the scale');
});
