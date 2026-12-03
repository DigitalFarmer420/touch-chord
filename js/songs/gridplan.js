// Pure chord-grid planner. Data in, a plan out. No DOM.
// The screen (songgrid.js) turns the plan into chips. Jam extras stay in jam.js.
import { wrap12, mapQuality } from "../theory/quality.js?v=2026.12.03.2";
import { buildChord } from "../theory/chords.js?v=2026.12.03.2";
import { scaleDegrees } from "../theory/keys.js?v=2026.12.03.2";
import { VOICINGS } from "../theory/voicing.js?v=2026.12.03.2";
import { placeChipMidis } from "../ui/kbmath.js?v=2026.12.03.2";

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

// Counts for tests and comments. Happy is always the top side.
export function songBands(steps) {
  var happy = {}, minor = {};
  (steps || []).forEach(function (s) {
    if (!s || !s.item) return;
    var id = songChordKey(s.item);
    if (songBand(s.item) === "minor") minor[id] = 1;
    else happy[id] = 1;
  });
  return { happy: Object.keys(happy).length, minor: Object.keys(minor).length, minorOnTop: false };
}

// Rows above the scale, closest first, then further up. Below, closest first.
// Two on each side of the base row is the full five-row grid.
var STACK_ABOVE = ["h", "b", "a", "e", "f"];
var STACK_BELOW = ["s", "t", "u", "v", "w"];

function isHappy(s) { return songBand(s && s.item) !== "minor"; }

// The white key of a scale degree: the plain triad of that degree, bass = root.
// Same construction the scale row uses. Null when the pitch is not a scale degree.
export function scaleChipItem(key, rootPc) {
  if (!key || key.pc == null || rootPc == null) return null;
  var degrees = scaleDegrees(key.pc, key.mode);
  var found = null;
  for (var i = 0; i < degrees.length; i++) if (degrees[i].pc === wrap12(rootPc)) found = degrees[i];
  if (!found) return null;
  var tri = mapQuality(found.type === "minor" ? "min" : found.type === "dim" ? "dim" : "maj");
  return { rootPc: found.pc, type: tri.type, extensions: tri.extensions, degree: found.degree };
}

// Sounding notes of a chip, by the same placement the audio uses, plus its bass.
export function chipNotes(item, voicing) {
  if (!item || item.rootPc == null || !item.type) return "";
  var chord = buildChord({ rootPc: item.rootPc, type: item.type, extensions: item.extensions, voicing: voicing || "close" });
  var sounded = placeChipMidis(chord, voicing || "close", false);
  return sounded.midis.join(",") + "/" + sounded.bass;
}

// Left out only when every voicing sounds the same notes and the same bass as the white key.
export function sameAsScaleChip(step, key) {
  if (!step || !step.item || step.item.rootPc == null || !step.item.type || !key) return false;
  var white = scaleChipItem(key, step.item.rootPc);
  if (!white) return false;
  var pcs = scaleDegrees(key.pc, key.mode).map(function (d) { return d.pc; }).sort(function (a, b) { return a - b; });
  if (step.hc !== rootColumn(step.item.rootPc, pcs)) return false;
  for (var i = 0; i < VOICINGS.length; i++) {
    if (chipNotes(step.item, VOICINGS[i]) !== chipNotes(white, VOICINGS[i])) return false;
  }
  return true;
}

function sortBands(list) {
  return list.slice().sort(function (a, b) {
    var ah = isHappy(a) ? 0 : 1, bh = isHappy(b) ? 0 : 1;
    return ah - bh || (a._i || 0) - (b._i || 0);
  });
}

function chordLabel(s) {
  if (s && s.name) return s.name;
  var it = (s && s.item) || {};
  var root = it.rootName || (it.rootPc == null ? "?" : String(it.rootPc));
  var q = it.qualityLabel || it.chipLabel || "";
  if (!q) {
    if (it.type === "minor") q = "m";
    else if (it.type === "dim") q = "dim";
    else if (it.type === "sus4") q = "sus4";
    else if (it.type === "sus2") q = "sus2";
  }
  return root + q;
}

function seatCap(rows) {
  var chordRows = Math.max(0, rows - 1);
  var above = Math.min(2, Math.ceil(chordRows / 2));
  var below = Math.min(2, Math.max(0, chordRows - above));
  return { above: above, below: below };
}

// Light above, dark below, then the other side. useMiddle is only for a
// column with no white key. One leftover takes the furthest home chord
// when the home column keeps at least one chord.
function fillColumn(chords, aboveCap, belowCap, useMiddle) {
  var lights = [], darks = [];
  chords.forEach(function (s) { (isHappy(s) ? lights : darks).push(s); });
  var up = [], down = [], mid = [];
  while (lights.length && up.length < aboveCap) up.push(lights.shift());
  while (darks.length && down.length < belowCap) down.push(darks.shift());
  if (useMiddle && !mid.length) {
    if (lights.length) mid.push(lights.shift());
    else if (darks.length) mid.push(darks.shift());
  }
  while (lights.length && down.length < belowCap) down.push(lights.shift());
  while (darks.length && up.length < aboveCap) up.push(darks.shift());
  if (useMiddle && !mid.length && up.length === 1 && down.length === 1 && !lights.length && !darks.length) mid.push(down.shift());
  var extra = lights.concat(darks);
  if (extra.length === 1 && up.length + down.length + mid.length >= 2) {
    var pool = [];
    up.forEach(function (s, i) { pool.push({ s: s, list: up, far: i + 1, off: isHappy(s) ? 0 : 1 }); });
    mid.forEach(function (s) { pool.push({ s: s, list: mid, far: 0, off: 0 }); });
    down.forEach(function (s, i) { pool.push({ s: s, list: down, far: i + 1, off: isHappy(s) ? 1 : 0 }); });
    pool.sort(function (a, b) {
      if (a.far !== b.far) return b.far - a.far;
      if (a.off !== b.off) return b.off - a.off;
      return (b.s._i || 0) - (a.s._i || 0);
    });
    var pick = pool[0];
    pick.list.splice(pick.list.indexOf(pick.s), 1);
    extra.unshift(pick.s);
  }
  return { up: up, down: down, mid: mid, extra: extra };
}

function countOf(body) { return body.up.length + body.down.length + (body.mid ? body.mid.length : 0); }

// Two chords in a column with no white key sit on the middle row and the
// row beside it. They do not leave the middle empty between them.
function closeMiddle(body) {
  body.mid = body.mid || [];
  if (!body.mid.length && body.up.length === 1 && body.down.length === 1) body.mid.push(body.down.shift());
  return body;
}

export function songStackPlan(steps, maxRows, key) {
  var rows = maxRows > 1 ? Math.min(5, maxRows) : 5;
  var caps = seatCap(rows);
  var aboveCap = caps.above, belowCap = caps.below;
  var SCALE = [1, 3, 5, 7, 9, 11, 13];
  var hosts = {};
  SCALE.forEach(function (hc) { hosts[hc] = { hc: hc, up: [], down: [], mid: [] }; });
  var seen = {}, scaleGroups = {}, guests = {};
  (steps || []).forEach(function (s, i) {
    if (!s || !s.item || typeof s.hc !== "number" || s.item.rootPc == null) return;
    var id = s.hc + "|" + songChordKey(s.item);
    if (seen[id]) return;
    seen[id] = 1;
    s = Object.assign({ _i: i }, s);
    if (sameAsScaleChip(s, key)) return;
    if (SCALE.indexOf(s.hc) >= 0) (scaleGroups[s.hc] || (scaleGroups[s.hc] = [])).push(s);
    else {
      var pc = wrap12(s.item.rootPc);
      if (!guests[pc]) guests[pc] = { pc: pc, hc: s.hc, chords: [] };
      guests[pc].chords.push(s);
    }
  });
  var spills = {};
  function gapOf(hc) {
    var index = (hc - 1) / 2;
    return index % 2 === 0 ? hc + 1 : hc - 1;
  }
  Object.keys(scaleGroups).forEach(function (hc) {
    var packed = fillColumn(sortBands(scaleGroups[hc]), aboveCap, belowCap, false);
    hosts[+hc].up = packed.up;
    hosts[+hc].down = packed.down;
    hosts[+hc].mid = packed.mid;
    if (!packed.extra.length) return;
    var gap = gapOf(+hc);
    (spills[gap] || (spills[gap] = [])).push({ hc: +hc, chords: packed.extra });
  });
  var specs = [];
  var used = {};
  SCALE.forEach(function (hc) { used[hc] = 1; });
  function claim(hc) {
    var x = Math.round(hc * 1000) / 1000, guard = 0;
    while (used[x] && guard < 16) { x = Math.round((x + 0.5) * 1000) / 1000; guard++; }
    used[x] = 1;
    return x;
  }
  function pushBody(hc, kind, note, body) {
    if (!note) closeMiddle(body);
    if (!countOf(body)) return;
    specs.push({ hc: hc, kind: kind, hasNote: note, up: body.up, down: body.down, mid: body.mid || [] });
  }
  Object.keys(spills).forEach(function (gap) {
    var parts = spills[gap].slice().sort(function (a, b) { return a.hc - b.hc; });
    if (parts.length === 1) {
      var rest = sortBands(parts[0].chords), n = 0;
      while (rest.length) {
        var body = fillColumn(rest, aboveCap, belowCap, true);
        pushBody(claim(+gap + n * 0.5), "spill", false, body);
        rest = body.extra;
        n++;
      }
      return;
    }
    var lower = parts[0], higher = parts[parts.length - 1];
    var highChords = sortBands(higher.chords), lowChords = sortBands(lower.chords);
    pushBody(claim(+gap), "spill", false, { up: highChords.slice(0, aboveCap), down: lowChords.slice(0, belowCap), mid: [] });
    [[higher.hc, highChords.slice(aboveCap), 1], [lower.hc, lowChords.slice(belowCap), -1]].forEach(function (job) {
      var rest = job[1], n = 1;
      while (rest.length) {
        var body = fillColumn(rest, aboveCap, belowCap, true);
        pushBody(claim(job[0] + job[2] * n), "spill", false, body);
        rest = body.extra;
        n++;
      }
    });
  });
  function tryJoin(host, chords) {
    var freeA = aboveCap - host.up.length, freeB = belowCap - host.down.length;
    if (chords.length > freeA + freeB) return false;
    var lights = [], darks = [];
    chords.forEach(function (s) { (isHappy(s) ? lights : darks).push(s); });
    var onA = Math.min(lights.length, freeA), onB = Math.min(darks.length, freeB);
    var leftL = lights.length - onA, leftD = darks.length - onB;
    if (leftL > freeB - onB || leftD > freeA - onA) return false;
    var i;
    for (i = 0; i < onA; i++) host.up.push(lights[i]);
    for (i = 0; i < onB; i++) host.down.push(darks[i]);
    for (i = 0; i < leftL; i++) host.down.push(lights[onA + i]);
    for (i = 0; i < leftD; i++) host.up.push(darks[onB + i]);
    return true;
  }
  function neighbours(g) {
    if (g.hc <= 0) return [hosts[1]];
    if (g.hc >= 14) return [hosts[13]];
    var out = [];
    if (hosts[g.hc + 1]) out.push(hosts[g.hc + 1]);
    if (hosts[g.hc - 1]) out.push(hosts[g.hc - 1]);
    return out;
  }
  var guestList = Object.keys(guests).map(function (pc) { return guests[pc]; });
  guestList.forEach(function (g) { g.chords = sortBands(g.chords); });
  guestList.sort(function (a, b) {
    if (a.hc <= 0 && b.hc <= 0) return b.pc - a.pc;
    if (a.hc >= 14 && b.hc >= 14) return a.pc - b.pc;
    return a.hc - b.hc || a.pc - b.pc;
  });
  var own = [];
  guestList.forEach(function (g) {
    var joined = false;
    neighbours(g).forEach(function (host) {
      if (!joined && host && tryJoin(host, g.chords)) joined = true;
    });
    if (!joined) own.push(g);
  });
  function spillOwn(start, chords, kind) {
    var rest = chords, n = 0;
    while (rest.length) {
      var body = fillColumn(rest, aboveCap, belowCap, true);
      pushBody(claim(start + n * 0.5), n ? "spill" : kind, false, body);
      rest = body.extra;
      n++;
    }
  }
  own.forEach(function (g) {
    if (g.hc > 0 && g.hc < 14) spillOwn(g.hc, g.chords, "between");
  });
  function placeEdge(groups, edge) {
    var bodies = [];
    groups.slice().sort(function (a, b) { return a.pc - b.pc; }).forEach(function (g) {
      var rest = g.chords;
      while (rest.length) {
        var body = fillColumn(rest, aboveCap, belowCap, true);
        bodies.push(body);
        rest = body.extra;
      }
    });
    bodies.forEach(function (body, i) {
      if (!countOf(body)) return;
      var fromEnd = bodies.length - 1 - i;
      var hc = edge === "left" ? (fromEnd ? -2 * fromEnd : 0) : 14 + 2 * i;
      pushBody(claim(hc), edge, false, body);
    });
  }
  placeEdge(own.filter(function (g) { return g.hc <= 0; }), "left");
  placeEdge(own.filter(function (g) { return g.hc >= 14; }), "right");
  SCALE.forEach(function (hc) { pushBody(hc, "scale", true, hosts[hc]); });

  var wantAbove = 0, wantBelow = 0;
  specs.forEach(function (sp) {
    if (sp.up.length) wantAbove = Math.max(wantAbove, Math.min(aboveCap, sp.up.length));
    if (sp.down.length) wantBelow = Math.max(wantBelow, Math.min(belowCap, sp.down.length));
  });
  var aboveNames = aboveCap >= 2 ? ["h", "b"] : aboveCap ? ["h"] : [];
  var belowNames = belowCap >= 2 ? ["s", "t"] : belowCap ? ["s"] : [];
  var usedAbove = aboveNames.slice(0, wantAbove);
  var usedBelow = belowNames.slice(0, wantBelow);
  var lanes = usedAbove.slice().reverse();
  lanes.push("n");
  usedBelow.forEach(function (name) { lanes.push(name); });
  var cells = {}, columns = [];
  function put(s, row, placedHc) {
    cells[s.hc + "|" + songChordKey(s.item)] = { row: row, hc: placedHc, line: row, stack: 0 };
    return { label: chordLabel(s), band: isHappy(s) ? "happy" : "minor", row: row };
  }
  specs.sort(function (a, b) { return a.hc - b.hc; });
  specs.forEach(function (sp) {
    var placed = [];
    sp.up.forEach(function (s, i) { if (usedAbove[i]) placed.push(put(s, usedAbove[i], sp.hc)); });
    (sp.mid || []).forEach(function (s) { placed.push(put(s, "n", sp.hc)); });
    sp.down.forEach(function (s, i) { if (usedBelow[i]) placed.push(put(s, usedBelow[i], sp.hc)); });
    if (!placed.length) return;
    columns.push({ hc: sp.hc, kind: sp.kind, hasNote: !!sp.hasNote, side: sp.kind === "left" || sp.kind === "right", chords: placed });
  });
  return { above: wantAbove, below: wantBelow, total: lanes.length, minorOnTop: false, lanes: lanes, cells: cells, columns: columns, base: true };
}

export function planLayoutText(plan) {
  plan = plan || {};
  var lines = ["rows: " + (plan.lanes || []).join(" ") + "  (n is the white-key row)", "base: seven white keys, always visible, on row n"];
  (plan.columns || []).forEach(function (col, i) {
    lines.push("column " + (i + 1) + "  hc " + col.hc + "  " + (col.side ? "out-of-key side" : col.kind) + (col.hasNote ? "  (white key on the middle row)" : ""));
    var byRow = {};
    (col.chords || []).forEach(function (ch) { (byRow[ch.row] || (byRow[ch.row] = [])).push(ch); });
    (plan.lanes || []).forEach(function (lane) {
      if (lane === "n" && col.hasNote) lines.push("  [base]");
      else if (lane === "n" && !(byRow[lane] || []).length) lines.push("  [empty]");
      (byRow[lane] || []).forEach(function (ch) { lines.push("  " + ch.label + (ch.band === "minor" ? "  (dark)" : "  (light)")); });
    });
  });
  if (!(plan.columns || []).length) lines.push("(no song chords)");
  return lines.join("\n") + "\n";
}

export function songStackTemplate(lanes) {
  var out = "", list = lanes || [];
  for (var i = 0; i < list.length; i++) {
    var name = list[i];
    if (i === 0) out += "[" + name + "-start g-start] ";
    else out += "[" + list[i - 1] + "-end " + name + "-start] ";
    out += "minmax(44px, 1fr) ";
    if (i === list.length - 1) out += "[" + name + "-end g-end]";
  }
  return out;
}


// Half-column of a root against the seven scale notes, in the order the row
// reads left to right (pitch going up, not wrapped around the octave).
// An in-key root uses that note's column. An out-of-key root sits in the gap
// after every scale note that is lower than it: the left edge when it is
// below the first note, the right edge when it is above the last, and the
// boundary between its two neighbors otherwise.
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

// Each used pitch slot gets its own pair of tracks. The seven scale columns
// are always present. Extra columns (side batches, spills) are included even
// when their half-column is left of 0 or not a whole number. `start` is the
// grid-column index (the label is column 1, the left gutter is column 2).
export function pitchColumns(hcs) {
  var seen = {};
  for (var n = 0; n < 7; n++) seen[1 + 2 * n] = true;
  for (var i = 0; i < (hcs || []).length; i++) {
    var hc = hcs[i];
    if (typeof hc === "number") seen[hc] = true;
  }
  var slots = Object.keys(seen).map(function (k) { return +k; });
  slots.sort(function (a, b) { return a - b; });
  var start = {};
  for (var s = 0; s < slots.length; s++) start[slots[s]] = 3 + 2 * s;
  return { slots: slots, start: start, halves: slots.length * 2 };
}

// Space between song chips, in both directions. Horizontal space is chip
// margin (a column-gap would split a chip that spans two half-columns).
export var SONG_GAP = 3;

// True when `columns` chips across `room` pixels would each be under 44px
// after `gap` px of space between them. That is when the grid scrolls
// sideways instead of squeezing further.
export function pitchScrolls(room, columns, gap) {
  if (!(columns > 0) || !(room > 0)) return false;
  gap = gap || 0;
  return (room - columns * gap) / columns < 44;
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

var SONG_ROWS = ["bright", "happy", "sad", "tension"];
var SONG_LINE = { bright: "b", happy: "h", sad: "s", tension: "t" };

// Progression seating (no song loaded). A chord stays in its root column.
// Sharing a cell is only for a root that still does not fit. Song mode does
// not use this; it uses songStackPlan, which spills instead of sharing.
export function placeSongChords(want, claimed, rows, band) {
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
  for (var ci = 0; ci < cells.length; ci++) if (cells[ci].hc > maxHc) maxHc = cells[ci].hc;
  for (var k = 0; k < occ.length; k++) if (occ[k].hc > maxHc) maxHc = occ[k].hc;
  return { cells: cells, halves: Math.max(14, maxHc + 1) };
}
