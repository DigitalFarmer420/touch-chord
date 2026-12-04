// Layout counts for the screen. Not the chord plan.
import { wrap12 } from "../theory/quality.js?v=2026.12.03.4";
import { songBand, songChordKey } from "./gridplan.js?v=2026.12.03.4";

export function songBands(steps) {
  var happy = {}, minor = {};
  (steps || []).forEach(function (s) {
    if (!s || !s.item) return;
    if (songBand(s.item) === "minor") minor[songChordKey(s.item)] = 1; else happy[songChordKey(s.item)] = 1;
  });
  return { happy: Object.keys(happy).length, minor: Object.keys(minor).length, minorOnTop: false };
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

export function pitchColumns(hcs) {
  var seen = {};
  for (var n = 0; n < 7; n++) seen[1 + 2 * n] = true;
  for (var i = 0; i < (hcs || []).length; i++) if (typeof hcs[i] === "number") seen[hcs[i]] = true;
  var slots = Object.keys(seen).map(function (k) { return +k; }).sort(function (a, b) { return a - b; });
  var start = {};
  for (var s = 0; s < slots.length; s++) start[slots[s]] = 3 + 2 * s;
  return { slots: slots, start: start, halves: slots.length * 2 };
}

export var SONG_GAP = 3;

export function pitchScrolls(room, columns, gap) {
  if (!(columns > 0) || !(room > 0)) return false;
  return (room - (gap || 0) * columns) / columns < 44;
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
  var gutl = false, gutr = false, list = (chips || []).concat(steps || []);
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
