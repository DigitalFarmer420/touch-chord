// Song grid: every played chord gets its own cell, unplayed style chords do not reserve one,
// and a chord outside the key keeps its mood fill with a dashed coral outline.
import './dom-stub.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const V = readFileSync(new URL('../../js/version.js', import.meta.url), 'utf8').match(/APP_VERSION = "([^"]+)"/)[1];
const { songMood, placeSongChords, songRowTemplate, scaleRowGutters, songRowsThatFit, rootColumn, progressionRows, pitchColumns, songBand, songBands, songStackPlan, songChordKey } = await import(`../../js/songs/jam.js?v=${V}`);
const { scaleDegrees } = await import(`../../js/theory/keys.js?v=${V}`);
const LOOK = readFileSync(new URL('../../css/look.css', import.meta.url), 'utf8');

const ext = (over) => ({ six: false, min7: false, maj7: false, nine: false, sus2: false, flat9: false, sharp9: false, over: over || 0 });

test('song mood is mint, periwinkle, or taupe by quality', () => {
  assert.equal(songMood({ type: 'major', extensions: ext() }), 'major');
  assert.equal(songMood({ type: 'major', extensions: Object.assign(ext(), { maj7: true, nine: true }) }), 'major');
  assert.equal(songMood({ type: 'minor', extensions: ext() }), 'minor');
  assert.equal(songMood({ type: 'minor', extensions: Object.assign(ext(), { min7: true }) }), 'minor');
  assert.equal(songMood({ type: 'major', extensions: Object.assign(ext(), { min7: true }) }), 'tension');
  assert.equal(songMood({ type: 'sus4', extensions: ext() }), 'tension');
  assert.equal(songMood({ type: 'dim', extensions: ext() }), 'tension');
});

test('a 33-chord song keeps each chord in its root column and shares that cell', () => {
  const claimed = [{ row: 'sad', hc: 9 }];
  const want = [];
  for (let n = 0; n < 33; n++) want.push({ row: ['happy', 'sad', 'tension', 'bright'][n % 4], hc: 1 + (n % 7) * 2 });
  const placed = placeSongChords(want, claimed);
  assert.equal(placed.cells.length, 33);
  assert.equal(placed.halves, 14, 'a full column scrolls inside the cell');
  placed.cells.forEach((cell, n) => assert.equal(cell.hc, want[n].hc, 'chord ' + n + ' left its column'));
  assert.ok(placed.cells.some(c => c.stack > 0));
  const cells = claimed.concat(placed.cells);
  for (let i = 0; i < cells.length; i++) {
    for (let j = i + 1; j < cells.length; j++) {
      if (cells[i].row !== cells[j].row || cells[i].hc === cells[j].hc) continue;
      assert.ok(Math.abs(cells[i].hc - cells[j].hc) >= 2, cells[i].row + ' ' + cells[i].hc + ' overlaps ' + cells[j].hc);
    }
  }
  assert.match(songRowTemplate(['e0']), /e0-start/);
});

function lin(hex) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => {
    v /= 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contrast(a, b) {
  const L1 = lin(a), L2 = lin(b);
  return (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
}

test('a borrowed song chord keeps the quality fill and a dashed coral outline', () => {
  assert.doesNotMatch(LOOK, /ss-song\.borrowed[\s\S]{0,180}background:\s*#E8957E/);
  assert.match(LOOK, /#suggest \.ss-chip\.ss-song\.borrowed[\s\S]{0,240}border:\s*2px dashed #F2A48A/);
  assert.match(LOOK, /x-day:where\(:not\(\.kv\)\) #suggest \.ss-chip\.ss-song\.borrowed[\s\S]{0,220}border-color:\s*#A34B1C/);
  assert.match(LOOK, /#suggest \.ss-chip\.major \{[^}]*background:\s*var\(--tc-major\)/);
  assert.match(LOOK, /#suggest \.ss-chip\.minor \{[^}]*background:\s*var\(--tc-minor\)/);
  assert.ok(contrast('#10372E', '#7ED9BF') >= 4.5, 'major ink');
  assert.ok(contrast('#1C2552', '#A3B4F2') >= 4.5, 'minor ink');
  assert.ok(contrast('#F4EAD9', '#6E5C4C') >= 4.5, 'shared tension ink');
  assert.ok(contrast('#A34B1C', '#F6EFE3') >= 3, 'day coral on cream');
  assert.match(LOOK, /ss-chip\.ss-jam\.borrowed[\s\S]{0,240}border-color:\s*#F2A48A/, 'jam outline chips stay as they were');
  assert.doesNotMatch(LOOK, /\.ss-note\.ss-off/, 'the scale-row buttons stay visible');
  // N51: Simple keeps the dashed borrowed edge along with the mood fill.
  assert.match(LOOK, /html\.simple:where\(:not\(\.kv\)\) #suggest \.ss-chip\.ss-song\.borrowed/);
  assert.match(LOOK, /\.ss \.ss-chip\.tension \{[^}]*background:\s*var\(--tc-tension\) !important/);
});

test('N50 expert song tension chips keep the taupe fill at 4.5:1', () => {
  assert.match(LOOK, /--tc-tension:\s*#6E5C4C/);
  assert.match(LOOK, /--tc-tension-ink:\s*#F4EAD9/);
  assert.match(LOOK, /#suggest \.ss-chip\.ss-song\.tension,\s*html\.expert:where\(:not\(\.kv\)\) #suggest \.ss-chip\.ss-song\.dim \{\s*background:\s*var\(--tc-tension\) !important;\s*color:\s*var\(--tc-tension-ink\) !important;/);
  assert.match(LOOK, /\.ss \.ss-chip\.tension \{[^}]*color:\s*var\(--tc-tension-ink\) !important/);
  assert.ok(contrast('#F4EAD9', '#6E5C4C') >= 4.5, 'taupe ink');
});

test('N49 a short portrait grid keeps 44px rows and scrolls the rest sideways', () => {
  assert.equal(songRowsThatFit(190, 44, 4), 4);
  assert.equal(songRowsThatFit(236, 44, 4), 5);
  assert.equal(songRowsThatFit(150, 44, 0), 3);
  const placed = placeSongChords(
    Array.from({ length: 33 }, (_, n) => ({ row: ['happy', 'sad', 'tension', 'bright'][n % 4], hc: 1 + (n % 7) * 2 })),
    [],
    ['happy', 'sad', 'tension']
  );
  assert.equal(placed.cells.length, 33);
  assert.equal(placed.halves, 14, 'a crowded column scrolls inside itself');
  assert.ok(placed.cells.some(c => c.stack > 0), 'extras share their root column');
  for (const cell of placed.cells) {
    assert.ok(['happy', 'sad', 'tension'].includes(cell.row), cell.row);
    assert.equal(cell.hc, 1 + ((placed.cells.indexOf(cell)) % 7) * 2);
  }
  const port = LOOK.match(/html\.expert\.lay-phone-port:where\(:not\(\.kv\)\):has\(#xSrc\.x-mode-song\) #suggest\.ss \{[\s\S]*?\n\}/);
  assert.ok(port, 'portrait song grid override');
  assert.match(port[0], /overflow-y:\s*hidden/);
  assert.match(port[0], /overflow-x:\s*auto/);
  assert.match(LOOK, /#suggest\.ss\.song-rows-4 \{[\s\S]*?minmax\(44px,\s*1fr\)/);
  const row4 = LOOK.match(/song-rows-4 \{[\s\S]*?\n\}/)[0];
  const row3 = LOOK.match(/song-rows-3 \{[\s\S]*?\n\}/)[0];
  const row2 = LOOK.match(/song-rows-2 \{[\s\S]*?\n\}/)[0];
  assert.doesNotMatch(row4, /b-start/, 'bright is not painted on the happy track');
  assert.match(row4, /\[h-start g-start\][\s\S]*\[n-end s-start\][\s\S]*\[s-end t-start\]/);
  assert.doesNotMatch(row3, /b-start|t-start/);
  assert.doesNotMatch(row2, /b-start|s-start|t-start/);
  assert.match(LOOK, /#suggest\.ss\.ss-pan-r \{[\s\S]*?mask-image:\s*linear-gradient\(90deg/);
  assert.doesNotMatch(LOOK, /lay-phone-port:where\(:not\(\.kv\)\):has\(#xSrc\.x-mode-song\) #suggest \.ss-chip:not\(\.ss-off\) \{ min-height:\s*0/);
});

const D_MAJOR = [1, 2, 4, 6, 7, 9, 11]; // C# D E F# G A B

test('chord columns share the root key, including duplicates and out-of-key roots', () => {
  assert.equal(rootColumn(2, D_MAJOR), 3, 'D');
  assert.equal(rootColumn(4, D_MAJOR), 5, 'E');
  assert.equal(rootColumn(6, D_MAJOR), 7, 'F#');
  assert.equal(rootColumn(7, D_MAJOR), 9, 'G');
  assert.equal(rootColumn(9, D_MAJOR), 11, 'A');
  assert.equal(rootColumn(11, D_MAJOR), 13, 'B');
  assert.equal(rootColumn(0, D_MAJOR), 0, 'C is left of C#, the first scale note');
  assert.notEqual(rootColumn(0, D_MAJOR), 3);
  assert.equal(rootColumn(5, D_MAJOR), 6, 'F sits between E and F#');
  const E = rootColumn(4, D_MAJOR), A = rootColumn(9, D_MAJOR), F = rootColumn(5, D_MAJOR);
  const both = placeSongChords([
    { row: 'sad', hc: E },
    { row: 'sad', hc: F },
    { row: 'sad', hc: A },
    { row: 'sad', hc: A }
  ], []);
  assert.equal(both.cells[0].hc, E, 'Em keeps E');
  assert.equal(both.cells[0].row, 'sad');
  assert.equal(both.cells[1].hc, F, 'F stays between E and F#');
  assert.notEqual(both.cells[1].row, 'sad', 'F moves to another row rather than covering E');
  assert.equal(both.cells[2].hc, A, 'the first A stays on A');
  assert.equal(both.cells[3].hc, A, 'the second A keeps A on another row');
  assert.notEqual(both.cells[2].row, both.cells[3].row);
  const crowded = placeSongChords([
    { row: 'sad', hc: A },
    { row: 'sad', hc: A }
  ], [{ row: 'bright', hc: A }, { row: 'happy', hc: A }, { row: 'tension', hc: A }]);
  assert.equal(crowded.cells[0].hc, A);
  assert.equal(crowded.cells[1].hc, A, 'a duplicate stays on A when every row is taken');
  assert.ok(crowded.cells[1].stack > 0, 'the extra A shares the A cell');
  for (const cells of [both.cells, crowded.cells]) {
    for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length; j++) {
      if (cells[i].row === cells[j].row && cells[i].hc !== cells[j].hc) assert.ok(Math.abs(cells[i].hc - cells[j].hc) >= 2);
    }
  }
  const moved = placeSongChords([{ row: 'tension', hc: A }], [{ row: 'happy', hc: A }], ['happy', 'sad']);
  assert.deepEqual({ row: moved.cells[0].row, hc: moved.cells[0].hc }, { row: 'sad', hc: A }, 'a closed row keeps the root column on the next open row');
  const alone = placeSongChords([{ row: 'bright', hc: F }], []);
  assert.equal(alone.cells[0].hc, F, 'F stays between E and F# when those columns are empty');
});

const C_MINOR = [0, 2, 3, 5, 7, 8, 10]; // C D Eb F G Ab Bb

test('out-of-key roots follow pitch order, including every key', () => {
  assert.equal(rootColumn(11, C_MINOR), 14, 'Bm is right of Bb');
  assert.ok(rootColumn(11, C_MINOR) > rootColumn(10, C_MINOR));
  assert.equal(rootColumn(9, C_MINOR), 12, 'A is between Ab and Bb');
  assert.ok(rootColumn(9, C_MINOR) > rootColumn(8, C_MINOR) && rootColumn(9, C_MINOR) < rootColumn(10, C_MINOR));
  for (const mode of ['major', 'minor']) {
    for (let tonic = 0; tonic < 12; tonic++) {
      const pcs = scaleDegrees(tonic, mode).map(d => d.pc).sort((a, b) => a - b);
      let prev = -1;
      for (let pc = 0; pc < 12; pc++) {
        const hc = rootColumn(pc, pcs);
        assert.ok(hc >= prev, mode + ' ' + tonic + ' pc ' + pc + ' hc ' + hc + ' is left of pc ' + (pc - 1));
        prev = hc;
        if (pcs.indexOf(pc) >= 0) continue;
        const below = pcs.filter(x => x < pc).length;
        assert.equal(hc, 2 * below, mode + ' ' + tonic + ' pc ' + pc);
        if (pc < pcs[0]) assert.equal(hc, 0);
        if (pc > pcs[pcs.length - 1]) assert.equal(hc, pcs.length * 2);
      }
    }
  }
});

test('an out-of-key column does not share a track with its neighbours', () => {
  const plan = pitchColumns([0, 12, 14]);
  const slots = plan.slots;
  for (let i = 1; i < slots.length; i++) assert.equal(plan.start[slots[i]], plan.start[slots[i - 1]] + 2);
  assert.ok(plan.start[12] > plan.start[11] && plan.start[12] < plan.start[13], 'A sits between Ab and Bb');
  assert.ok(plan.start[0] < plan.start[1], 'a root below the first note is the left column');
  assert.ok(plan.start[14] > plan.start[13], 'a root above the last note is the right column');
  assert.equal(pitchColumns([]).halves, 14);
  assert.ok(plan.halves > 14);
});

test('a root fills the open rows before two chords share a cell', () => {
  const rows = ['bright', 'happy', 'sad', 'tension'];
  const placed = placeSongChords([
    { row: 'happy', hc: 5 },
    { row: 'sad', hc: 5 },
    { row: 'tension', hc: 5 },
    { row: 'bright', hc: 5 },
    { row: 'happy', hc: 5 }
  ], [], rows);
  assert.equal(placed.cells.filter(c => c.stack > 0).length, 1, 'only the fifth E shares a cell');
  assert.equal(new Set(placed.cells.filter(c => !c.stack).map(c => c.row)).size, 4);
  placed.cells.forEach(c => assert.equal(c.hc, 5));
  assert.ok(placed.halves <= 15, 'the grid does not grow a sixth row of columns');
});

test('N58 a short progression opens only rows that have a chord', () => {
  assert.deepEqual(progressionRows({ happy: 3, sad: 3, tension: 1, bright: 1 }, 2), ['happy', 'sad']);
  assert.deepEqual(progressionRows({ happy: 3, sad: 3, bright: 2 }, 3), ['bright', 'happy', 'sad']);
  assert.ok(!progressionRows({ happy: 3, sad: 3, bright: 2 }, 3).includes('tension'));
  assert.deepEqual(progressionRows({ happy: 4 }, 3), ['happy']);
});

test('N57 phone landscape gives each open row its own 44px track', () => {
  assert.equal(songRowsThatFit(148, 44, 0), 3);
  assert.equal(songRowsThatFit(159, 44, 0), 3);
  assert.equal(songRowsThatFit(181, 44, 0), 4);
  const land4 = LOOK.match(/#suggest\.ss\.song-rows-4 \{\s*grid-template-rows:[\s\S]*?\n\}/g).pop();
  const land3 = LOOK.match(/#suggest\.ss\.song-rows-3 \{\s*grid-template-rows:[\s\S]*?\n\}/g).pop();
  const land2 = LOOK.match(/#suggest\.ss\.song-rows-2 \{\s*grid-template-rows:[\s\S]*?\n\}/g).pop();
  assert.match(land4, /minmax\(44px,\s*1fr\)/);
  assert.doesNotMatch(land4, /b-start/);
  assert.doesNotMatch(land3, /b-start|t-start/);
  assert.doesNotMatch(land2, /b-start|s-start|t-start/);
  assert.match(LOOK, /lay-phone-land:where\(:not\(\.kv\)\):is\(:has\(#xSrc\.x-mode-song\), :has\(#xSrc\.x-mode-prog\)\) #suggest\.ss\.song-rows-3,[\s\S]*overflow-y:\s*hidden/);
  assert.match(LOOK, /lay-phone-land:where\(:not\(\.kv\)\):has\(#xSrc\.x-mode-song\) #suggest \.ss-chip:not\(\.ss-off\) \{ min-height:\s*0/);
  const grid = readFileSync(new URL('../../js/ui/songgrid.js', import.meta.url), 'utf8');
  assert.match(grid, /lay-phone-port[\s\S]{0,80}lay-phone-land/);
});

test('song bands keep majors above minors even when minors outnumber them', () => {
  const major = { type: 'major', extensions: ext(), rootPc: 0 };
  const dom = { type: 'major', extensions: Object.assign(ext(), { min7: true }), rootPc: 4 };
  const maj7 = { type: 'major', extensions: Object.assign(ext(), { maj7: true }), rootPc: 7 };
  const add9 = { type: 'major', extensions: Object.assign(ext(), { nine: true }), rootPc: 5 };
  const min = { type: 'minor', extensions: ext(), rootPc: 9 };
  const sus = { type: 'sus4', extensions: ext(), rootPc: 7 };
  assert.equal(songBand(major), 'happy');
  assert.equal(songBand(dom), 'happy');
  assert.equal(songBand(maj7), 'happy');
  assert.equal(songBand(add9), 'happy');
  assert.equal(songBand(min), 'minor');
  assert.equal(songBand(sus), 'minor');
  assert.equal(songBand({ type: 'dim', extensions: ext(), rootPc: 11 }), 'minor');
  const normal = songBands([
    { item: major }, { item: Object.assign({}, major, { rootPc: 5 }) }, { item: Object.assign({}, major, { rootPc: 7 }) }, { item: min }
  ]);
  assert.equal(normal.minorOnTop, false);
  const heavy = songBands([
    { item: min }, { item: Object.assign({}, min, { rootPc: 2 }) }, { item: Object.assign({}, min, { rootPc: 4 }) }, { item: major }
  ]);
  assert.equal(heavy.minorOnTop, false, 'a larger minor group does not move above');
  assert.equal(songBands([{ item: major }, { item: min }]).minorOnTop, false);
  const placed = placeSongChords([
    { row: 'sad', hc: 1, item: major },
    { row: 'happy', hc: 11, item: min }
  ], [], ['happy', 'sad'], normal);
  assert.equal(placed.cells[0].row, 'happy', 'major sits above the scale');
  assert.equal(placed.cells[1].row, 'sad', 'minor sits below the scale');
  const still = placeSongChords([
    { row: 'happy', hc: 1, item: major },
    { row: 'sad', hc: 5, item: Object.assign({}, min, { rootPc: 2 }) },
    { row: 'sad', hc: 9, item: Object.assign({}, min, { rootPc: 4 }) },
    { row: 'sad', hc: 11, item: min }
  ], [], ['happy', 'sad'], heavy);
  assert.equal(still.cells[0].row, 'happy', 'major stays above even when minors outnumber');
  assert.equal(still.cells[1].row, 'sad');
  assert.equal(still.cells[2].row, 'sad');
  assert.equal(still.cells[3].row, 'sad');
  assert.equal(placed.cells[0].hc, 1);
  assert.equal(placed.cells[1].hc, 11);
});

test('same-root chords stack in one column without a gap, up to 5 rows', () => {
  const scale = [1, 2, 4, 6, 7, 9, 11];
  const item = (pc, type, extra) => ({ rootPc: pc, type: type, extensions: Object.assign(ext(), extra || {}) });
  const chords = [
    ['C', 0, 'major'], ['Dm7', 2, 'minor', { min7: true }], ['E7', 4, 'major', { min7: true }],
    ['F', 5, 'major'], ['Gmaj7', 7, 'major', { maj7: true }], ['Am7', 9, 'minor', { min7: true }],
    ['Cm', 0, 'minor'], ['Dm', 2, 'minor'], ['Em7', 4, 'minor', { min7: true }],
    ['Fm', 5, 'minor'], ['Am', 9, 'minor']
  ].map(([name, pc, type, extra]) => ({ item: item(pc, type, extra), hc: rootColumn(pc, scale), name: name }));
  const plan = songStackPlan(chords);
  assert.ok(plan.total >= 3 && plan.total <= 5, 'rows ' + plan.total);
  assert.equal(plan.total, plan.above + 1 + plan.below);
  assert.equal(plan.minorOnTop, false, 'minors do not move above majors');
  function rowAt(cell) { return plan.lanes.indexOf(cell.row); }
  const cHc = rootColumn(0, scale), fHc = rootColumn(5, scale);
  const cMaj = plan.cells[cHc + '|' + songChordKey(chords.find(s => s.name === 'C').item)];
  const cMin = plan.cells[cHc + '|' + songChordKey(chords.find(s => s.name === 'Cm').item)];
  const fMaj = plan.cells[fHc + '|' + songChordKey(chords.find(s => s.name === 'F').item)];
  const fMin = plan.cells[fHc + '|' + songChordKey(chords.find(s => s.name === 'Fm').item)];
  assert.ok(rowAt(cMaj) < rowAt(cMin), 'C is above Cm');
  assert.ok(rowAt(fMaj) < rowAt(fMin), 'F is above Fm');
  [2, 3, 4, 5].forEach(max => {
    const tight = songStackPlan([
      { item: item(0, 'major'), hc: 0 },
      { item: item(0, 'minor'), hc: 0 },
      { item: item(0, 'major', { maj7: true }), hc: 0 },
      { item: item(0, 'major', { min7: true }), hc: 0 },
      { item: item(0, 'sus4'), hc: 0 },
      { item: item(5, 'major'), hc: 6 },
      { item: item(5, 'minor'), hc: 6 },
      { item: item(5, 'major', { maj7: true }), hc: 6 }
    ], max);
    ['0', '6'].forEach(hc => {
      const happy = [], minor = [];
      Object.keys(tight.cells).forEach(k => {
        if (k.indexOf(hc + '|') !== 0) return;
        const cell = tight.cells[k];
        const type = (k.split('|')[2] || '');
        const band = type === 'minor' || type === 'dim' || type === 'sus4' || type === 'sus2' ? 'minor' : 'happy';
        (band === 'happy' ? happy : minor).push(cell);
      });
      happy.forEach(h => minor.forEach(m => {
        if (h.hc !== m.hc) return;
        const hr = tight.lanes.indexOf(h.row), mr = tight.lanes.indexOf(m.row);
        assert.ok(hr < mr, 'maxRows ' + max + ' happy row ' + hr + ' above minor ' + mr);
        assert.equal(h.stack, 0);
        assert.equal(m.stack, 0);
      }));
    });
  });
  const byHc = {};
  chords.forEach(s => {
    const cell = plan.cells[s.hc + '|' + songChordKey(s.item)];
    const scaleCol = s.hc % 2 === 1 && s.hc >= 1 && s.hc <= 13;
    if (scaleCol) assert.equal(cell.hc, s.hc, s.name);
    else assert.ok(Math.abs(cell.hc - s.hc) <= 1 || (s.hc <= 0 && cell.hc === 1), s.name + ' stays or joins a neighbour');
    assert.equal(cell.stack, 0, s.name + ' has its own cell');
    (byHc[cell.hc] = byHc[cell.hc] || []).push(plan.lanes.indexOf(cell.row));
  });
  Object.keys(byHc).forEach(hc => {
    const rows = [...new Set(byHc[hc].concat([plan.lanes.indexOf('n')]))];
    rows.sort((a, b) => a - b);
    byHc[hc] = rows;
    for (let i = 1; i < rows.length; i++) assert.equal(rows[i], rows[i - 1] + 1, 'gap in column ' + hc);
  });
  const cRows = byHc[1];
  assert.ok(cRows.length >= 2, 'C and Cm share the C# column with no gap');
  const six = songStackPlan(Array.from({ length: 6 }, (_, i) => ({ item: item(0, i < 3 ? 'major' : 'minor', { nine: i }), hc: 0 })));
  assert.equal(six.total, 5);
  const placedHc = Object.keys(six.cells).map(k => six.cells[k].hc);
  assert.ok(new Set(placedHc).size > 1, 'a sixth chord spills to another column');
  assert.ok(Object.keys(six.cells).every(k => six.cells[k].stack === 0), 'a spilled chord does not share a cell');
});

test('N52 portrait song columns stay flexible so the white row keeps its gutter', () => {
  const port = LOOK.match(/#suggest\.ss\.song-notes \{[\s\S]*?\n\}/);
  assert.ok(port, 'song-notes column override');
  assert.match(port[0], /repeat\(14,\s*minmax\(0,\s*1fr\)\)/);
  assert.doesNotMatch(port[0], /minmax\(22px/);
  assert.match(LOOK, /:is\(\.lay-phone-port, \.lay-pad-port\):where\(:not\(\.kv\)\):has\(#xSrc\.x-mode-song\) #suggest\.ss\.song-notes/);
  const gut = scaleRowGutters([{ hc: 5 }], [{ hc: 0 }, { hc: 3 }]);
  assert.deepEqual(gut, { gutl: true, gutr: false });
  assert.deepEqual(scaleRowGutters([{ hc: 14 }], []), { gutl: false, gutr: true });
  assert.deepEqual(scaleRowGutters([{ hc: 1 }, { hc: 13 }], [{ hc: 7 }]), { gutl: false, gutr: false });
});
