// Pure chord-grid planner. Data in, a plan out. No DOM.
// The screen (songgrid.js) turns the plan into chips. Jam extras stay in jam.js.
import { wrap12 } from "../theory/quality.js?v=2026.12.02.3";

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

// The five rows include the base row, so a column has at most two chord rows
// above it and two below. Overflow leaves in pairs. A single leftover borrows
// one chord from home so the new column is not a one-chord stub.
function splitScale(chords, aboveCap, belowCap) {
  var happy = [], minor = [];
  chords.forEach(function (s) { (isHappy(s) ? happy : minor).push(s); });
  var homeH = happy.slice(0, aboveCap);
  var extraH = happy.slice(aboveCap);
  var homeM = minor.slice(0, belowCap);
  var extraM = minor.slice(belowCap);
  if (extraH.length % 2 === 1 && homeH.length >= 2 && (extraM.length === 0 || extraH.length >= 3)) extraH.unshift(homeH.pop());
  if (extraM.length % 2 === 1 && homeM.length >= 2 && (extraH.length === 0 || extraM.length >= 3)) extraM.unshift(homeM.pop());
  var extra = extraH.concat(extraM);
  var groups = [];
  var size = Math.max(1, Math.min(2, Math.max(aboveCap, belowCap)));
  for (var i = 0; i < extra.length; i += size) groups.push(extra.slice(i, i + size));
  return { home: homeH.concat(homeM), groups: groups };
}

// Side and between columns hold at most `cap` chords (the seats around the
// empty middle row). Five chords become 3+2, not 4+1.
function splitPacked(chords, cap) {
  if (!cap || cap < 1) cap = 1;
  if (chords.length <= cap) return [chords.slice()];
  var groups = [], rest = chords.slice();
  while (rest.length) {
    if (rest.length <= cap) { groups.push(rest); break; }
    var take = cap;
    if (rest.length - take === 1 && take >= 2) take -= 1;
    groups.push(rest.slice(0, take));
    rest = rest.slice(take);
  }
  return groups;
}

// How many rows a song needs. Five rows total, and the middle one is the base
// row, so a column has at most four chord seats. A chord that does not fit
// spills. The sixth chord of a root spills even when the screen is only
// opening those five rows. Spill columns keep the middle row empty and sit
// between two neighbouring scale notes, so C's overflow and D's overflow share
// the one column between them.
export function songStackPlan(steps, maxRows) {
  var rows = maxRows > 1 ? Math.min(5, maxRows) : 5;
  var chordRows = Math.max(0, rows - 1);
  var aboveCap = Math.min(2, Math.ceil(chordRows / 2));
  var belowCap = Math.min(2, Math.max(0, chordRows - aboveCap));
  var packedCap = Math.max(1, aboveCap + belowCap);
  var left = [], right = [], mids = {};
  var seen = {};
  (steps || []).forEach(function (s, i) {
    if (!s || !s.item || typeof s.hc !== "number") return;
    var id = s.hc + "|" + songChordKey(s.item);
    if (seen[id]) return;
    seen[id] = 1;
    s = Object.assign({ _i: i }, s);
    if (s.hc <= 0) left.push(s);
    else if (s.hc >= 14) right.push(s);
    else (mids[s.hc] || (mids[s.hc] = [])).push(s);
  });

  var specs = [];
  var used = {};
  function claim(hc, dir) {
    var x = Math.round(hc * 1000) / 1000;
    var step = dir < 0 ? -0.25 : 0.25;
    var guard = 0;
    while (used[x] && guard < 8) { x = Math.round((x + step) * 1000) / 1000; guard++; }
    used[x] = 1;
    return x;
  }
  function spillSlot(hc, i) {
    var index = (hc - 1) / 2;
    var center = index % 2 === 0 ? (hc + 1 >= 14 ? 13.5 : hc + 1) : (hc - 1);
    return {
      hc: Math.round((center + i * 0.5) * 1000) / 1000,
      half: index % 2 === 0 ? "lower" : "upper"
    };
  }
  function packSide(list, edge) {
    var by = {}, order = [];
    list.forEach(function (s) {
      var pc = wrap12(s.item.rootPc);
      if (!by[pc]) { by[pc] = []; order.push(pc); }
      by[pc].push(s);
    });
    order.sort(function (a, b) { return a - b; });
    var chunks = [];
    order.forEach(function (pc) {
      splitPacked(sortBands(by[pc]), packedCap).forEach(function (g) {
        if (!g.length) return;
        var cur = chunks.length ? chunks[chunks.length - 1] : null;
        if (!cur || cur.length + g.length > packedCap) chunks.push(g.slice());
        else g.forEach(function (ch) { cur.push(ch); });
      });
    });
    if (chunks.length >= 2 && chunks[chunks.length - 1].length === 1 && chunks[chunks.length - 2].length >= 3) {
      chunks[chunks.length - 1].unshift(chunks[chunks.length - 2].pop());
    }
    chunks.forEach(function (chords, i) {
      if (!chords.length) return;
      var fromEnd = chunks.length - 1 - i;
      var hc = edge === "left" ? (fromEnd ? -2 * fromEnd : 0) : 14 + 2 * i;
      hc = claim(hc);
      specs.push({ hc: hc, kind: edge, hasNote: false, chords: chords });
    });
  }
  packSide(left, "left");
  packSide(right, "right");

  var spillAt = {};
  function addHalf(hc, half, chords, dir) {
    if (!chords.length) return;
    var at = hc;
    if (!spillAt[at]) at = claim(hc, dir);
    var col = spillAt[at] || (spillAt[at] = { hc: at, kind: "spill", hasNote: false, upper: [], lower: [] });
    col[half] = col[half].concat(chords);
  }
  var pendingSpill = [];
  Object.keys(mids).forEach(function (hc) {
    var chords = sortBands(mids[hc]);
    var hasNote = (+hc) % 2 === 1;
    if (!hasNote) {
      splitPacked(chords, packedCap).forEach(function (g, i) {
        if (!g.length) return;
        var at = i === 0 ? +hc : (+hc + i * 0.5);
        specs.push({ hc: claim(at), kind: i === 0 ? "between" : "spill", hasNote: false, chords: g });
      });
      return;
    }
    var split = splitScale(chords, aboveCap, belowCap);
    if (split.home.length) specs.push({ hc: claim(+hc), kind: "scale", hasNote: true, chords: split.home });
    else claim(+hc);
    split.groups.forEach(function (g, i) { pendingSpill.push({ hc: +hc, i: i, chords: g }); });
  });
  pendingSpill.forEach(function (p) {
    var slot = spillSlot(p.hc, p.i);
    addHalf(slot.hc, slot.half, p.chords, slot.half === "lower" ? -1 : 1);
  });
  Object.keys(spillAt).forEach(function (hc) { specs.push(spillAt[hc]); });

  var wantAbove = 0, wantBelow = 0;
  function count(chords) {
    var h = 0, m = 0;
    (chords || []).forEach(function (s) { if (isHappy(s)) h++; else m++; });
    return { h: h, m: m };
  }
  specs.forEach(function (sp) {
    if (sp.upper || sp.lower) {
      if ((sp.upper || []).length) wantAbove = Math.max(wantAbove, Math.min(aboveCap, sp.upper.length));
      if ((sp.lower || []).length) wantBelow = Math.max(wantBelow, Math.min(belowCap, sp.lower.length));
      return;
    }
    var c = count(sp.chords);
    if (sp.hasNote || (c.h && c.m)) {
      wantAbove = Math.max(wantAbove, Math.min(aboveCap, c.h));
      var down = c.m + Math.max(0, c.h - aboveCap);
      wantBelow = Math.max(wantBelow, Math.min(belowCap, down));
    } else {
      var n = c.h + c.m;
      wantAbove = Math.max(wantAbove, Math.min(aboveCap, n));
      if (n > aboveCap) wantBelow = Math.max(wantBelow, Math.min(belowCap, n - aboveCap));
    }
  });
  var above = Math.min(aboveCap, wantAbove);
  var below = Math.min(belowCap, wantBelow);
  var lanes = [];
  for (var i = above - 1; i >= 0; i--) lanes.push(STACK_ABOVE[i]);
  var nAt = lanes.length;
  lanes.push("n");
  for (var j = 0; j < below; j++) lanes.push(STACK_BELOW[j]);
  var belowLanes = lanes.slice(nAt + 1);
  var aboveClosest = [];
  for (var a = nAt - 1; a >= 0; a--) aboveClosest.push(lanes[a]);
  var aboveTop = lanes.slice(0, nAt);

  var cells = {};
  var columns = [];
  function put(s, row, placedHc) {
    cells[s.hc + "|" + songChordKey(s.item)] = { row: row, hc: placedHc, line: row, stack: 0 };
    return { label: chordLabel(s), band: isHappy(s) ? "happy" : "minor", row: row, base: false };
  }
  function seatPacked(sp) {
    var happy = [], minor = [];
    (sp.chords || []).forEach(function (s) { (isHappy(s) ? happy : minor).push(s); });
    var up = aboveClosest.slice();
    var down = belowLanes.slice();
    var placed = [];
    if (!happy.length) {
      var rest = minor.slice();
      belowLanes.forEach(function (row) {
        if (rest.length) placed.push(put(rest.shift(), row, sp.hc));
      });
      aboveClosest.forEach(function (row) {
        if (rest.length) placed.push(put(rest.shift(), row, sp.hc));
      });
      return placed;
    }
    var hi = 0;
    while (hi < happy.length && up.length) placed.push(put(happy[hi++], up.shift(), sp.hc));
    while (hi < happy.length && down.length) placed.push(put(happy[hi++], down.shift(), sp.hc));
    var mi = 0;
    while (mi < minor.length && down.length) placed.push(put(minor[mi++], down.shift(), sp.hc));
    return placed;
  }
  function seatHalf(list, laneList, placedHc, fromTop) {
    var placed = [];
    if (!list || !list.length) return placed;
    if (list.length === 1 && !fromTop && aboveClosest.length) {
      placed.push(put(list[0], aboveClosest[0], placedHc));
      return placed;
    }
    list.forEach(function (s, idx) {
      if (idx < laneList.length) placed.push(put(s, laneList[idx], placedHc));
    });
    return placed;
  }
  specs.sort(function (a, b) { return a.hc - b.hc; });
  specs.forEach(function (sp) {
    var placed;
    if (sp.upper || sp.lower) {
      var upperLanes = (sp.upper || []).length === 1 ? aboveClosest : aboveTop;
      var upper = seatHalf(sp.upper, upperLanes, sp.hc, (sp.upper || []).length !== 1);
      var lower = [];
      (sp.lower || []).forEach(function (s, idx) {
        if (idx < belowLanes.length) lower.push(put(s, belowLanes[idx], sp.hc));
      });
      placed = upper.concat(lower);
    } else placed = seatPacked(sp);
    if (!placed.length) return;
    columns.push({
      hc: sp.hc, kind: sp.kind, hasNote: !!sp.hasNote,
      side: sp.kind === "left" || sp.kind === "right",
      emptyMiddle: !sp.hasNote, chords: placed
    });
  });
  return {
    above: above, below: below, total: lanes.length, minorOnTop: false,
    lanes: lanes, cells: cells, columns: columns, base: true
  };
}

// Plain-text layout: columns left to right, chords top to bottom.
// Base chips are the anchored scale row. Side columns are the out-of-key batches.
export function planLayoutText(plan) {
  plan = plan || {};
  var lines = [];
  lines.push("rows: " + (plan.lanes || []).join(" ") + "  (n is the anchored scale row)");
  lines.push("base: seven scale chips, always visible, on row n");
  (plan.columns || []).forEach(function (col, i) {
    var tag = col.side ? "out-of-key side" : col.kind;
    lines.push("column " + (i + 1) + "  hc " + col.hc + "  " + tag + (col.hasNote ? "  (base chip on the scale row)" : ""));
    var byRow = {};
    (col.chords || []).forEach(function (ch) {
      (byRow[ch.row] || (byRow[ch.row] = [])).push(ch);
    });
    (plan.lanes || []).forEach(function (lane) {
      if (lane === "n") lines.push(col.hasNote ? "  [base]" : "  [empty]");
      (byRow[lane] || []).forEach(function (ch) {
        lines.push("  " + ch.label + (ch.band === "minor" ? "  (minor side)" : "  (happy side)"));
      });
    });
  });
  if (!(plan.columns || []).length) lines.push("(no song chords)");
  return lines.join("\n") + "\n";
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

// True when `columns` chips across `room` pixels would each be under 44px,
// which is when the grid must scroll sideways instead of squeezing further.
export function pitchScrolls(room, columns) {
  if (!(columns > 0) || !(room > 0)) return false;
  return room / columns < 44;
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
