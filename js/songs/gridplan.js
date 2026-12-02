// Pure chord-grid planner. Data in, a plan out. No DOM.
// The screen (songgrid.js) turns the plan into chips. Jam extras stay in jam.js.
import { wrap12 } from "../theory/quality.js?v=2026.12.02.8";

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

// One column holds as many chords as the open rows, or one fewer when the
// middle row is the base chip. Majors take the rows above, minors the rows
// below. The middle row is next if it is free. A full side then uses a free
// seat on the other side. If exactly one chord would spill, one more moves
// with it so the new column is not a stub.
function packColumn(chords, aboveCap, belowCap, useMiddle) {
  var happy = [], minor = [];
  chords.forEach(function (s) { (isHappy(s) ? happy : minor).push(s); });
  var up = [], mid = [], down = [];
  while (happy.length && up.length < aboveCap) up.push(happy.shift());
  while (minor.length && down.length < belowCap) down.push(minor.shift());
  if (useMiddle && !mid.length) {
    if (happy.length) mid.push(happy.shift());
    else if (minor.length) mid.push(minor.shift());
    else if (up.length && down.length) mid.push(down.shift());
  }
  while (happy.length && down.length < belowCap) down.push(happy.shift());
  while (minor.length && up.length < aboveCap) up.push(minor.shift());
  var extra = happy.concat(minor);
  var home = up.length + mid.length + down.length;
  if (extra.length === 1 && home >= 2) {
    var moved = down.length ? down.pop() : mid.length ? mid.pop() : up.pop();
    extra.unshift(moved);
  }
  return { up: up, mid: mid, down: down, extra: extra };
}

function chunkSpill(extra, cap) {
  if (!extra.length) return [];
  if (!cap || cap < 1) cap = 1;
  if (extra.length <= cap) return [extra.slice()];
  var groups = [], rest = extra.slice();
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
// row on a scale note, so that column holds one fewer chord than the row count.
// A column with no white chip uses the middle row, so it holds the row count.
// A chord past that capacity spills. A spill beside a scale note keeps the
// middle row empty, so C's overflow and D's overflow share the one column
// between them. A spill that is not beside a white chip may use the middle row.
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
  // The seven scale columns exist even when the song never plays that note,
  // so an out-of-key root can sit in a free seat beside the white chip.
  var SCALE_HCS = [1, 3, 5, 7, 9, 11, 13];
  var hosts = {};
  SCALE_HCS.forEach(function (hc) {
    hosts[hc] = { hc: hc, kind: "scale", hasNote: true, up: [], mid: [], down: [] };
    claim(hc);
  });
  function groupsOf(list) {
    var by = {}, order = [];
    (list || []).forEach(function (s) {
      var pc = wrap12(s.item.rootPc);
      if (!by[pc]) { by[pc] = []; order.push(pc); }
      by[pc].push(s);
    });
    return order.map(function (pc) {
      return { pc: pc, hc: by[pc][0].hc, chords: sortBands(by[pc]) };
    });
  }
  function placeEdge(groups, edge) {
    var homes = [], extras = [];
    groups.slice().sort(function (a, b) { return a.pc - b.pc; }).forEach(function (g) {
      var packed = packColumn(g.chords, aboveCap, belowCap, true);
      homes.push(packed);
      chunkSpill(packed.extra, packedCap + 1).forEach(function (chunk) {
        extras.push(packColumn(chunk, aboveCap, belowCap, true));
      });
    });
    var cols = edge === "left" ? extras.concat(homes) : homes.concat(extras);
    cols.forEach(function (packed, i) {
      if (!packed.up.length && !packed.mid.length && !packed.down.length) return;
      var fromEnd = cols.length - 1 - i;
      var hc = edge === "left" ? (fromEnd ? -2 * fromEnd : 0) : 14 + 2 * i;
      specs.push({ hc: claim(hc), kind: edge, hasNote: false, up: packed.up, mid: packed.mid, down: packed.down });
    });
  }
  // A guest root fits only when every one of its chords has a free seat on
  // its own side. Majors take the rows above, minors the rows below. The
  // middle row is the white chip, so a guest never sits there.
  function canJoin(host, chords) {
    var happy = 0, minor = 0;
    chords.forEach(function (s) { if (isHappy(s)) happy++; else minor++; });
    return host.up.length + happy <= aboveCap && host.down.length + minor <= belowCap;
  }
  function joinHost(host, chords) {
    var happy = [], minor = [];
    chords.forEach(function (s) { (isHappy(s) ? happy : minor).push(s); });
    happy.forEach(function (s) { host.up.push(s); });
    minor.forEach(function (s) { host.down.push(s); });
  }
  // Between a pair of scale notes, try the higher one first (D joins D#,
  // F joins F#). A root below the first scale note has only the note above
  // it (C joins C#). A root above the last scale note has only the note below.
  function neighbourHosts(g) {
    if (g.hc <= 0) return [hosts[1]];
    if (g.hc >= 14) return [hosts[13]];
    var list = [];
    if (hosts[g.hc + 1]) list.push(hosts[g.hc + 1]);
    if (hosts[g.hc - 1]) list.push(hosts[g.hc - 1]);
    return list;
  }

  var spillAt = {};
  function addHalf(hc, half, chords, dir) {
    if (!chords.length) return;
    var at = hc;
    if (!spillAt[at]) at = claim(hc, dir);
    var col = spillAt[at] || (spillAt[at] = { hc: at, kind: "spill", hasNote: false, upper: [], lower: [] });
    col[half] = col[half].concat(chords);
  }
  var pendingSpill = [];
  var halfCap = Math.max(aboveCap, belowCap, 1);
  function pushPacked(at, kind, note, body) {
    if (!body.up.length && !body.mid.length && !body.down.length) return;
    specs.push({ hc: at, kind: kind, hasNote: note, up: body.up, mid: body.mid, down: body.down });
  }
  Object.keys(mids).forEach(function (hc) {
    if ((+hc) % 2 !== 1) return;
    var chords = sortBands(mids[hc]);
    var packed = packColumn(chords, aboveCap, belowCap, false);
    var host = hosts[+hc];
    host.up = packed.up;
    host.down = packed.down;
    host.mid = packed.mid;
    if (packed.extra.length && packed.extra.length <= halfCap) pendingSpill.push({ hc: +hc, i: 0, chords: packed.extra });
    else chunkSpill(packed.extra, Math.max(1, aboveCap + belowCap)).forEach(function (g, i) {
      var slot = spillSlot(+hc, i);
      pushPacked(claim(slot.hc, slot.half === "lower" ? -1 : 1), "spill", false, packColumn(g, aboveCap, belowCap, false));
    });
  });
  var guests = [];
  Object.keys(mids).forEach(function (hc) {
    if ((+hc) % 2 === 1) return;
    groupsOf(mids[hc]).forEach(function (g) { guests.push(g); });
  });
  var leftGroups = groupsOf(left);
  var rightGroups = groupsOf(right);
  // Nearer roots claim a scale seat before a root further from that note.
  guests.sort(function (a, b) { return a.hc - b.hc || a.pc - b.pc; });
  leftGroups.sort(function (a, b) { return b.pc - a.pc; });
  rightGroups.sort(function (a, b) { return a.pc - b.pc; });
  function seatGuest(g) {
    var hostsToTry = neighbourHosts(g);
    for (var i = 0; i < hostsToTry.length; i++) {
      if (canJoin(hostsToTry[i], g.chords)) { joinHost(hostsToTry[i], g.chords); return true; }
    }
    return false;
  }
  var leftOwn = [], rightOwn = [];
  leftGroups.forEach(function (g) { if (!seatGuest(g)) leftOwn.push(g); });
  rightGroups.forEach(function (g) { if (!seatGuest(g)) rightOwn.push(g); });
  guests.forEach(function (g) {
    if (seatGuest(g)) return;
    var packed = packColumn(g.chords, aboveCap, belowCap, true);
    pushPacked(claim(g.hc), "between", false, packed);
    chunkSpill(packed.extra, Math.max(1, aboveCap + belowCap)).forEach(function (chunk, i) {
      pushPacked(claim(g.hc + (i + 1) * 0.5), "spill", false, packColumn(chunk, aboveCap, belowCap, false));
    });
  });
  placeEdge(leftOwn, "left");
  placeEdge(rightOwn, "right");
  SCALE_HCS.forEach(function (hc) {
    var host = hosts[hc];
    if (!host.up.length && !host.down.length && !host.mid.length) return;
    specs.push({ hc: hc, kind: "scale", hasNote: true, up: host.up, mid: host.mid, down: host.down });
  });
  pendingSpill.forEach(function (p) {
    var slot = spillSlot(p.hc, p.i);
    addHalf(slot.hc, slot.half, p.chords, slot.half === "lower" ? -1 : 1);
  });
  Object.keys(spillAt).forEach(function (hc) { specs.push(spillAt[hc]); });

  var wantAbove = 0, wantBelow = 0;
  specs.forEach(function (sp) {
    if (sp.upper || sp.lower) {
      if ((sp.upper || []).length) wantAbove = Math.max(wantAbove, Math.min(aboveCap, sp.upper.length));
      if ((sp.lower || []).length) wantBelow = Math.max(wantBelow, Math.min(belowCap, sp.lower.length));
    }
    if ((sp.up || []).length) wantAbove = Math.max(wantAbove, Math.min(aboveCap, sp.up.length));
    if ((sp.down || []).length) wantBelow = Math.max(wantBelow, Math.min(belowCap, sp.down.length));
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
    } else {
      var upLanes = aboveClosest.slice();
      var downLanes = belowLanes.slice();
      placed = [];
      (sp.up || []).forEach(function (s) { if (upLanes.length) placed.push(put(s, upLanes.shift(), sp.hc)); });
      (sp.mid || []).forEach(function (s) { placed.push(put(s, "n", sp.hc)); });
      (sp.down || []).forEach(function (s) { if (downLanes.length) placed.push(put(s, downLanes.shift(), sp.hc)); });
    }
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
      if (lane === "n" && col.hasNote) lines.push("  [base]");
      else if (lane === "n" && !(byRow[lane] || []).length) lines.push("  [empty]");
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
