// Jam extras: the chords offered beside a loaded song. Pure (no DOM).
// A later idea, not built here: context-aware "best next moves" from the chord that is sounding.
import { keyRootSpell } from "../keys.js?v=2026.12.02.5";
import { scaleDegrees } from "../theory/keys.js?v=2026.12.02.5";
import { wrap12, blankExt } from "../theory/quality.js?v=2026.12.02.5";
import { spellRoot, noteName } from "../theory/spelling.js?v=2026.12.02.5";

export const JAM_CAP = 6;
var EXT_KEYS = ["six", "min7", "maj7", "nine", "sus2", "flat9", "sharp9", "thirteen", "over", "sharp5", "flat5"];

// Root plus basic triad family. G7 and Gsus4 are the same family as G; Am7 is the same family as Am.
export function chordFamily(item) {
  if (!item) return "";
  var t = item.type, e = item.extensions || {};
  if (t === "sus4" || t === "sus2" || e.sus2) return "major";
  if (t === "minor") return "minor";
  if (t === "dim") return "dim";
  if (t === "major") return "major";
  return t || "";
}

export function sameSongChord(a, b) {
  if (!a || !b || wrap12(a.rootPc) !== wrap12(b.rootPc) || a.type !== b.type) return false;
  var ea = a.extensions || {}, eb = b.extensions || {};
  for (var i = 0; i < EXT_KEYS.length; i++) {
    var k = EXT_KEYS[i];
    if ((ea[k] || 0) !== (eb[k] || 0)) return false;
  }
  return true;
}

// The song's own chords, exact matches folded, in order of first appearance.
export function songChordList(steps) {
  var out = [];
  (steps || []).forEach(function (s) {
    var it = s && s.item ? s.item : s;
    if (!it || it.rootPc == null || it.rootPc < 0) return;
    for (var i = 0; i < out.length; i++) if (sameSongChord(out[i], it)) return;
    out.push(it);
  });
  return out;
}

function songHasFamily(song, pc, family) {
  pc = wrap12(pc);
  for (var i = 0; i < song.length; i++) if (wrap12(song[i].rootPc) === pc && chordFamily(song[i]) === family) return true;
  return false;
}

function degsOf(key) {
  // The key's own spelling (Db, Gb), not the sharp chromatic name of the same pitch.
  return scaleDegrees(key.pc, key.mode === "minor" ? "minor" : "major", keyRootSpell(key));
}

function spellPc(degs, pc) {
  pc = wrap12(pc);
  for (var i = 0; i < degs.length; i++) if (degs[i].pc === pc) return degs[i].name;
  for (var j = 0; j < degs.length; j++) if (degs[j].pc === wrap12(pc + 1)) {
    var rs = degs[j].rootSpell;
    return noteName({ li: rs.li, acc: rs.acc - 1 });
  }
  for (var k = 0; k < degs.length; k++) if (degs[k].pc === wrap12(pc - 1)) {
    var rs2 = degs[k].rootSpell;
    return noteName({ li: rs2.li, acc: rs2.acc + 1 });
  }
  return noteName(spellRoot(pc));
}

// Half-column of a root on the scale strip (same rule as the chord grid).
export function rootHc(key, pc) {
  var notes = degsOf(key).slice().sort(function (a, b) { return a.pc - b.pc; });
  pc = wrap12(pc);
  for (var i = 0; i < notes.length; i++) if (notes[i].pc === pc) return 1 + 2 * i;
  var below = 0;
  for (var j = 0; j < notes.length; j++) if (notes[j].pc < pc) below++;
  return 2 * below;
}

function extOf(min7) {
  var e = blankExt();
  if (min7) e.min7 = true;
  return e;
}

function symOf(root, type, min7) {
  if (type === "minor") return root + "m";
  if (type === "sus4") return root + "sus4";
  if (type === "dim") return root + "dim";
  if (min7) return root + "7";
  return root;
}

function make(key, degs, pc, type, min7, kind, degree) {
  var root = spellPc(degs, pc);
  var family = type === "minor" ? "minor" : type === "dim" ? "dim" : "major";
  var row = type === "minor" ? "sad"
    : type === "sus4" || type === "dim" ? "tension"
    : (kind === "secdom" || kind === "bVII") ? "bright"
    : "happy";
  return {
    sym: symOf(root, type, min7),
    rootPc: wrap12(pc),
    rootName: root,
    type: type,
    extensions: extOf(min7),
    family: family,
    kind: kind,
    degree: degree || 0,
    row: row,
    hc: rootHc(key, pc)
  };
}

// bVI / bIII in a major key, and anything diminished or augmented, stay out.
function forbidden(key, pc, type) {
  if (type === "dim") return true;
  if (key.mode === "minor") return false;
  var p = wrap12(pc);
  return p === wrap12(key.pc + 3) || p === wrap12(key.pc + 8);
}

function push(out, song, chord) {
  if (!chord || forbidden(keyOf(chord), chord.rootPc, chord.type)) return;
  if (songHasFamily(song, chord.rootPc, chord.family)) return;
  for (var i = 0; i < out.length; i++) if (sameSongChord(out[i], chord)) return;
  out.push(chord);
}
var keyOf = function () { return { pc: 0, mode: "major" }; };

// Every Jam candidate, best first. No cap: the grid keeps the first ones it can place.
export function jamRank(key, song) {
  song = song || [];
  key = { pc: wrap12(key && key.pc != null ? key.pc : 0), mode: key && key.mode === "minor" ? "minor" : "major" };
  keyOf = function () { return key; };
  var degs = degsOf(key), out = [], minor = key.mode === "minor";
  if (!minor) {
    [6, 2, 3, 4, 5, 1].forEach(function (deg) {
      var d = degs[deg - 1];
      push(out, song, make(key, degs, d.pc, d.type === "minor" ? "minor" : "major", false, "diatonic", deg));
    });
  } else {
    [4, 5, 3].forEach(function (deg) {
      var d = degs[deg - 1];
      push(out, song, make(key, degs, d.pc, d.type === "minor" ? "minor" : "major", false, "diatonic", deg));
    });
    var v = degs[4];
    push(out, song, make(key, degs, v.pc, "major", true, "V7", 5));
    push(out, song, make(key, degs, degs[6].pc, "major", false, "bVII", 7));
    push(out, song, make(key, degs, degs[5].pc, "major", false, "bVI", 6));
  }
  var targets = [], seen = {};
  song.forEach(function (s, i) {
    var fam = chordFamily(s);
    if (fam !== "major" && fam !== "minor") return;
    var id = wrap12(s.rootPc) + fam;
    if (seen[id]) { seen[id].n++; return; }
    seen[id] = { pc: wrap12(s.rootPc), n: 1, i: i };
    targets.push(seen[id]);
  });
  targets.sort(function (a, b) { return b.n - a.n || a.i - b.i; });
  targets.forEach(function (t) {
    push(out, song, make(key, degs, wrap12(t.pc + 7), "major", true, "secdom", 0));
  });
  if (!minor) {
    var iv = degs[3];
    push(out, song, make(key, degs, iv.pc, "minor", false, "iv", 4));
    var seven = degs[6];
    push(out, song, make(key, degs, wrap12(seven.pc - 1), "major", false, "bVII", 7));
  }
  var susV = degs[4], susI = degs[0];
  push(out, song, make(key, degs, susV.pc, "sus4", false, "sus", 5));
  push(out, song, make(key, degs, susI.pc, "sus4", false, "sus", 1));
  return out;
}

// Song grid only while a song is the current chart, and never in Kids.
export function songGridOn(ctx) {
  ctx = ctx || {};
  if (ctx.kids || ctx.kv || ctx.style === "kids") return false;
  return !!ctx.song;
}

// Mood of a song chord, the same fills as the key's own buttons.
// Major (and maj7 / add9) is mint, minor is periwinkle, and dominant 7, sus and dim are taupe.
export function songMood(item) {
  if (!item) return "major";
  var t = item.type, e = item.extensions || {};
  if (t === "minor") return "minor";
  if (t === "dim" || t === "sus4" || t === "sus2" || e.sus2 || e.flat9 || e.sharp9) return "tension";
  if (t === "major" && e.min7 && !e.maj7) return "tension";
  return "major";
}

// One face for a song chord in both modes. `outside` is upStep's check: every
// chord tone, including the slash bass, is in the key. A major triad over a
// diatonic bass (A/B, E/B in E major) is mint and not borrowed.
export function songChipFace(step) {
  return { mood: songMood(step && step.item), borrowed: !!(step && step.outside) };
}

// Which side of the scale a song chord belongs on. Major, maj7, add9 and an
// unaltered dominant sit on the happy side. Minor, sus, dim and altered
// tension sit on the minor side. The fill (mint / periwinkle / taupe) is
// songMood; this is only the row.
export function songBand(item) {
  if (!item) return "happy";
  var t = item.type, e = item.extensions || {};
  if (t === "minor" || t === "dim" || t === "sus2" || t === "sus4" || e.sus2) return "minor";
  if (e.flat9 || e.sharp9 || e.flat5 || e.sharp5) return "minor";
  return "happy";
}

export function songChordKey(item) {
  if (!item) return "";
  var e = item.extensions || {};
  var bits = [item.rootPc, item.type, item.bassPc || 0];
  Object.keys(e).sort().forEach(function (k) { if (e[k]) bits.push(k + "=" + e[k]); });
  return bits.join("|");
}
function bandKey(item) { return songChordKey(item); }

// Counts for tests and comments. Happy is always the top side. The old
// minorOnTop swap is retired: a larger minor group does not move above.
export function songBands(steps) {
  var happy = {}, minor = {};
  (steps || []).forEach(function (s) {
    if (!s || !s.item) return;
    var id = bandKey(s.item);
    if (songBand(s.item) === "minor") minor[id] = 1;
    else happy[id] = 1;
  });
  return { happy: Object.keys(happy).length, minor: Object.keys(minor).length, minorOnTop: false };
}

// Rows above the scale, closest first, then the ones further up. Below, closest first.
var STACK_ABOVE = ["h", "b", "a", "e"];
var STACK_BELOW = ["s", "t", "u", "v"];

// How many rows a song needs. Each root column stacks its own chords, with the
// scale note kept on the middle track when that column has one. The grid is
// tall enough for the busiest column and no taller, and never past 5. A sixth
// chord in one column shares the edge cell of its side.
export function songStackPlan(steps, maxRows) {
  var cols = {};
  (steps || []).forEach(function (s) {
    if (!s || !s.item || typeof s.hc !== "number") return;
    var id = bandKey(s.item);
    var col = cols[s.hc] || (cols[s.hc] = { top: [], bot: [], seen: {} });
    if (col.seen[id]) return;
    col.seen[id] = 1;
    // Happy is always the top of the stack. A larger minor group does not flip it.
    if (songBand(s.item) === "happy") col.top.push(s);
    else col.bot.push(s);
  });
  var wantAbove = 0, wantBelow = 0;
  Object.keys(cols).forEach(function (hc) {
    if (cols[hc].top.length > wantAbove) wantAbove = cols[hc].top.length;
    if (cols[hc].bot.length > wantBelow) wantBelow = cols[hc].bot.length;
  });
  var cap = maxRows > 1 ? Math.min(5, maxRows) : 5;
  var budget = Math.max(0, cap - 1);
  var above = 0, below = 0;
  // Keep one row for each side that has chords before giving extras to the busier side.
  if (wantAbove && budget) { above = 1; budget--; }
  if (wantBelow && budget) { below = 1; budget--; }
  while (budget > 0 && (above < wantAbove || below < wantBelow)) {
    if (above < wantAbove && (below >= wantBelow || above <= below)) { above++; budget--; }
    else if (below < wantBelow) { below++; budget--; }
    else break;
  }
  var lanes = [];
  for (var i = above - 1; i >= 0; i--) lanes.push(STACK_ABOVE[i]);
  var nAt = lanes.length;
  lanes.push("n");
  for (var j = 0; j < below; j++) lanes.push(STACK_BELOW[j]);
  var aboveLanes = lanes.slice(0, nAt);
  var belowLanes = lanes.slice(nAt + 1);
  var cells = {};
  var used = {};
  function put(s, row) {
    var key = row;
    var stack = used[s.hc + "|" + key] || 0;
    used[s.hc + "|" + key] = stack + 1;
    cells[s.hc + "|" + bandKey(s.item)] = { row: row, hc: s.hc, line: row, stack: stack };
  }
  Object.keys(cols).forEach(function (hc) {
    var col = cols[hc];
    var note = (+hc) % 2 === 1;
    // No above row: happies share the highest chord row minors use, seated first.
    var happyLanes = aboveLanes.length ? aboveLanes : (belowLanes.length ? [belowLanes[0]] : [lanes[nAt]]);
    var minorLanes = belowLanes.length ? belowLanes : (aboveLanes.length ? [aboveLanes[aboveLanes.length - 1]] : [lanes[nAt]]);
    if (!note) {
      // Empty scale cell can hold a chord so a pair sits on consecutive rows.
      if (!aboveLanes.length) happyLanes = [lanes[nAt]].concat(belowLanes);
      if (!belowLanes.length) minorLanes = aboveLanes.concat([lanes[nAt]]);
      else if (aboveLanes.length) minorLanes = [lanes[nAt]].concat(belowLanes);
    }
    col.top.forEach(function (s, idx) {
      var at = Math.min(idx, happyLanes.length - 1);
      // Closest to the scale is the end of the above list.
      if (aboveLanes.length && happyLanes === aboveLanes) at = aboveLanes.length - 1 - Math.min(idx, aboveLanes.length - 1);
      put(s, happyLanes[Math.max(0, at)]);
    });
    col.bot.forEach(function (s, idx) {
      var at = Math.min(idx, minorLanes.length - 1);
      put(s, minorLanes[at]);
    });
  });
  return { above: above, below: below, total: lanes.length, minorOnTop: false, lanes: lanes, cells: cells };
}

export function songStackTemplate(lanes) {
  var out = "";
  lanes = lanes || [];
  for (var i = 0; i < lanes.length; i++) {
    var name = lanes[i];
    if (i === 0) out += "[" + name + "-start g-start] ";
    else out += "[" + lanes[i - 1] + "-end " + name + "-start] ";
    out += "minmax(0, 1fr) ";
    if (i === lanes.length - 1) out += "[" + name + "-end g-end]";
  }
  return out;
}

// One cell per song chord. The seven odd half-columns are the note columns; a chip
// on an even half-column sits across a note boundary and covers the buttons beside it.
// Unplayed strip chords are not in `claimed`, so their cells are free. When the four
// chord rows are full, extra rows (e0, e1, ...) open inside the grid.
var SONG_ROWS = ["bright", "happy", "sad", "tension"];
var SONG_LINE = { bright: "b", happy: "h", sad: "s", tension: "t" };

// Half-column of a root against the seven scale notes, in the order the row
// reads left to right (pitch going up, not wrapped around the octave).
// An in-key root uses that note's column. An out-of-key root sits in the gap
// after every scale note that is lower than it: the left edge when it is
// below the first note, the right edge when it is above the last, and the
// boundary between its two neighbors otherwise. B in C minor is above Bb, so
// it is the right edge, not the C column.
export function rootColumn(pc, scalePcs) {
  pc = wrap12(pc);
  var pcs = [];
  for (var i = 0; i < (scalePcs || []).length; i++) pcs.push(wrap12(scalePcs[i]));
  pcs.sort(function (a, b) { return a - b; });
  var at = pcs.indexOf(pc);
  if (at >= 0) return 1 + 2 * at;
  var below = 0;
  for (var k = 0; k < pcs.length; k++) if (pcs[k] < pc) below++;
  return 2 * below;
}

// Each used pitch slot gets its own pair of tracks, so an out-of-key chord
// between two notes does not share a track with either neighbour. The seven
// scale columns are always present. `start` is the grid-column index (the
// label is column 1, the left gutter is column 2).
export function pitchColumns(hcs) {
  var seen = {};
  for (var n = 0; n < 7; n++) seen[1 + 2 * n] = true;
  for (var i = 0; i < (hcs || []).length; i++) {
    var hc = hcs[i];
    if (typeof hc === "number" && hc >= 0) seen[hc] = true;
  }
  var slots = Object.keys(seen).map(function (k) { return +k; });
  slots.sort(function (a, b) { return a - b; });
  var start = {};
  for (var s = 0; s < slots.length; s++) start[slots[s]] = 3 + 2 * s;
  return { slots: slots, start: start, halves: slots.length * 2 };
}

export function songRowTemplate(extra) {
  var names = ["b", "h", "n", "s", "t"].concat(extra || []);
  var out = "";
  for (var i = 0; i < names.length; i++) {
    if (i === 0) out += "[b-start g-start] ";
    var next = i + 1 < names.length ? names[i + 1] + "-start" : "g-end";
    out += "minmax(44px, 1fr) [" + names[i] + "-end " + next + "]";
    if (i + 1 < names.length) out += " ";
  }
  return out;
}

// Gutters beside the white scale row. A root past the first or last scale note
// sits at hc 0 or hc 14 and opens that column. Song buttons are placed on the
// seven note columns, so those placed cells alone would close the gutter and the
// notes would shift. The strip's own chips and the song's natural half-columns
// both count.
export function scaleRowGutters(chips, steps) {
  var gutl = false, gutr = false;
  var list = (chips || []).concat(steps || []);
  for (var i = 0; i < list.length; i++) {
    var hc = list[i] && list[i].hc;
    if (hc === 0) gutl = true;
    if (hc === 14) gutr = true;
  }
  return { gutl: gutl, gutr: gutr };
}

// How many grid rows (the scale row plus chord rows) fit in `boxH` at `row` px
// with `gap` between them. Five is the full strip. A shorter box uses fewer rows
// so each one stays at least `row` px; the chords that lose a row go sideways.
// Which chord rows a short landscape progression actually opens. Only rows
// that contain a chord, portrait order bright / happy / sad / tension, and
// no more than `slots` of them. A tie keeps the earlier portrait row so an
// empty tension track is not opened in place of the borrowed row.
var PROG_ROW_ORDER = ["bright", "happy", "sad", "tension"];
export function progressionRows(counts, slots) {
  var occupied = PROG_ROW_ORDER.filter(function (r) { return counts && counts[r]; });
  if (!(slots > 0)) return occupied;
  var ranked = occupied.slice().sort(function (a, b) {
    return (counts[b] - counts[a]) || (PROG_ROW_ORDER.indexOf(a) - PROG_ROW_ORDER.indexOf(b));
  });
  var chosen = ranked.slice(0, slots);
  chosen.sort(function (a, b) { return PROG_ROW_ORDER.indexOf(a) - PROG_ROW_ORDER.indexOf(b); });
  return chosen;
}

export function songRowsThatFit(boxH, row, gap) {
  row = row || 44;
  gap = gap || 0;
  if (!(boxH >= row)) return 5;
  var n = 1;
  while (n < 5 && (n + 1) * row + n * gap <= boxH + 0.5) n++;
  return n;
}

export function placeSongChords(want, claimed, rows, band) {
  // A chord stays in its own root column, or its pitch-order boundary column.
  // The five-row grid gives it another row in that column first. Sharing the
  // cell is only for a root that still does not fit, and it never moves under
  // a neighbor key. In-key chords are seated before a between-note chord, so
  // Em keeps E and F uses another row.
  // `band` locks a song chord to its side of the scale. Happy stays above.
  // A minor never takes a happy row, and a taken cell stacks under the chord
  // already there. Happies of a column are seated first so they lead a share.
  var useRows = rows && rows.length ? rows : SONG_ROWS;
  var occ = (claimed || []).map(function (c) { return { row: c.row, hc: c.hc }; });
  function taken(row, hc) {
    for (var i = 0; i < occ.length; i++) if (occ[i].row === row && Math.abs(occ[i].hc - hc) < 2) return true;
    return false;
  }
  function stackAt(row, hc) {
    var n = 0;
    for (var i = 0; i < occ.length; i++) if (occ[i].row === row && occ[i].hc === hc) n++;
    return n;
  }
  function rowOrder(c) {
    if (band && c.item) {
      var top = songBand(c.item) === "happy";
      var list = top ? ["bright", "happy", "h", "b"] : ["sad", "tension", "s", "t"];
      var open = [];
      for (var i = 0; i < list.length; i++) if (useRows.indexOf(list[i]) >= 0 && open.indexOf(useRows[useRows.indexOf(list[i])]) < 0) open.push(list[i]);
      // No row on this side: share the nearest row of the other side. Happies
      // are queued first, so they keep stack 0 and the minor follows.
      if (!open.length) open = useRows.slice();
      return open.length ? open : ["happy"];
    }
    var order = [];
    if (useRows.indexOf(c.row) >= 0) order.push(c.row);
    for (var r = 0; r < useRows.length; r++) if (order.indexOf(useRows[r]) < 0) order.push(useRows[r]);
    return order.length ? order : ["happy"];
  }
  function choose(c) {
    var order = rowOrder(c);
    var wantHc = typeof c.hc === "number" ? c.hc : 1;
    for (var i = 0; i < order.length; i++) if (!taken(order[i], wantHc)) return { row: order[i], hc: wantHc, stack: 0 };
    var row = order[0];
    return { row: row, hc: wantHc, stack: stackAt(row, wantHc) };
  }
  var queue = (want || []).map(function (c, i) { return { c: c, i: i }; });
  queue.sort(function (a, b) {
    var ae = a.c.hc % 2 === 0 ? 1 : 0, be = b.c.hc % 2 === 0 ? 1 : 0;
    var as = band && a.c.item && songBand(a.c.item) !== "happy" ? 1 : 0;
    var bs = band && b.c.item && songBand(b.c.item) !== "happy" ? 1 : 0;
    return ae - be || as - bs || a.i - b.i;
  });
  var cells = new Array(queue.length);
  for (var q = 0; q < queue.length; q++) {
    var picked = choose(queue[q].c);
    occ.push(picked);
    cells[queue[q].i] = { row: picked.row, hc: picked.hc, line: SONG_LINE[picked.row] || picked.row, stack: picked.stack || 0 };
  }
  var maxHc = 13;
  for (var i = 0; i < cells.length; i++) if (cells[i].hc > maxHc) maxHc = cells[i].hc;
  for (var k = 0; k < occ.length; k++) if (occ[k].hc > maxHc) maxHc = occ[k].hc;
  return { cells: cells, halves: Math.max(14, maxHc + 1) };
}

export function jamExtras(key, song, limit) {
  var all = jamRank(key, song);
  if (limit == null) limit = JAM_CAP;
  return all.slice(0, limit);
}

// Place ranked extras into the grid. An extra that matches a pad already there uses that pad.
// Otherwise it needs the empty cell of its root in its family's row; a taken cell is skipped
// and the next ranked chord is tried. `limit` counts pads actually placed.
export function takeJam(ranked, occupied, limit) {
  if (limit == null) limit = JAM_CAP;
  var occ = (occupied || []).map(function (o) { return { row: o.row, hc: o.hc, item: o.item || null }; });
  var out = [];
  function taken(row, hc) {
    for (var i = 0; i < occ.length; i++) if (occ[i].row === row && Math.abs(occ[i].hc - hc) < 2) return true;
    return false;
  }
  for (var i = 0; i < ranked.length && out.length < limit; i++) {
    var c = ranked[i], hit = null;
    for (var k = 0; k < occ.length; k++) if (occ[k].item && sameSongChord(occ[k].item, c)) { hit = occ[k]; break; }
    if (hit) { out.push(c); continue; }
    if (taken(c.row, c.hc)) continue;
    out.push(c);
    occ.push({ row: c.row, hc: c.hc, item: c });
  }
  return out;
}
