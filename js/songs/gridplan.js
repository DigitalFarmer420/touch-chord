// Song grid plan. One pass: drop white-key twins, seat scale roots, seat guests, name rows.
import { wrap12, mapQuality } from "../theory/quality.js?v=2026.12.03.2";
import { buildChord } from "../theory/chords.js?v=2026.12.03.2";
import { scaleDegrees } from "../theory/keys.js?v=2026.12.03.2";
import { VOICINGS } from "../theory/voicing.js?v=2026.12.03.2";
import { placeChipMidis } from "../ui/kbmath.js?v=2026.12.03.2";
var SCALE = [1, 3, 5, 7, 9, 11, 13];
export function songBand(item) {
  if (!item) return "happy";
  var t = item.type, e = item.extensions || {};
  if (t === "minor" || t === "dim" || t === "sus2" || t === "sus4" || e.sus2 || e.flat9 || e.sharp9 || e.flat5 || e.sharp5) return "minor";
  return "happy";
}
export function songChordKey(item) {
  if (!item) return "";
  var e = item.extensions || {}, bits = [item.rootPc, item.type, item.bassPc || 0];
  Object.keys(e).sort().forEach(function (k) { if (e[k]) bits.push(k + "=" + e[k]); });
  return bits.join("|");
}
export function rootColumn(pc, scalePcs) {
  pc = wrap12(pc);
  var pcs = (scalePcs || []).map(wrap12).sort(function (a, b) { return a - b; });
  var at = pcs.indexOf(pc);
  if (at >= 0) return 1 + 2 * at;
  var below = 0;
  pcs.forEach(function (p) { if (p < pc) below++; });
  return 2 * below;
}
export function scaleChipItem(key, rootPc) {
  if (!key || key.pc == null || rootPc == null) return null;
  var found = null;
  scaleDegrees(key.pc, key.mode).forEach(function (d) { if (d.pc === wrap12(rootPc)) found = d; });
  if (!found) return null;
  var tri = mapQuality(found.type === "minor" ? "min" : found.type === "dim" ? "dim" : "maj");
  return { rootPc: found.pc, type: tri.type, extensions: tri.extensions, degree: found.degree };
}
export function chipNotes(item, voicing) {
  if (!item || item.rootPc == null || !item.type) return "";
  var chord = buildChord({ rootPc: item.rootPc, type: item.type, extensions: item.extensions, voicing: voicing || "close" });
  var sounded = placeChipMidis(chord, voicing || "close", false);
  return sounded.midis.join(",") + "/" + sounded.bass;
}
export function sameAsScaleChip(step, key) {
  if (!step || !step.item || step.item.rootPc == null || !step.item.type || !key) return false;
  var white = scaleChipItem(key, step.item.rootPc);
  if (!white) return false;
  var pcs = scaleDegrees(key.pc, key.mode).map(function (d) { return d.pc; });
  if (step.hc !== rootColumn(step.item.rootPc, pcs)) return false;
  for (var i = 0; i < VOICINGS.length; i++) if (chipNotes(step.item, VOICINGS[i]) !== chipNotes(white, VOICINGS[i])) return false;
  return true;
}

function light(s) { return songBand(s && s.item) !== "minor"; }
function seatCap(rows) {
  var n = Math.max(0, rows - 1);
  return { above: Math.min(2, Math.ceil(n / 2)), below: Math.min(2, Math.max(0, n - Math.ceil(n / 2))) };
}
function ordered(list) {
  return list.slice().sort(function (a, b) { return (light(a) ? 0 : 1) - (light(b) ? 0 : 1) || a._i - b._i; });
}
function pack(chords, above, below, useMid) {
  var L = [], D = [], up = [], down = [], mid = [];
  chords.forEach(function (s) { (light(s) ? L : D).push(s); });
  while (L.length && up.length < above) up.push(L.shift());
  while (D.length && down.length < below) down.push(D.shift());
  if (useMid && !mid.length) { if (L.length) mid.push(L.shift()); else if (D.length) mid.push(D.shift()); }
  while (L.length && down.length < below) down.push(L.shift());
  while (D.length && up.length < above) up.push(D.shift());
  if (useMid && !mid.length && up.length === 1 && down.length === 1 && !L.length && !D.length) mid.push(down.shift());
  return { up: up, down: down, mid: mid, extra: L.concat(D) };
}
function dedupeWhite(steps, key) {
  var seen = {}, out = [];
  (steps || []).forEach(function (s, i) {
    if (!s || !s.item || typeof s.hc !== "number" || s.item.rootPc == null) return;
    var id = s.hc + "|" + songChordKey(s.item);
    if (seen[id]) return;
    seen[id] = 1;
    s = Object.assign({ _i: i }, s);
    if (!sameAsScaleChip(s, key)) out.push(s);
  });
  return out;
}
function groupByColumn(chords) {
  var scale = {}, guest = {};
  chords.forEach(function (s) {
    if (SCALE.indexOf(s.hc) >= 0) (scale[s.hc] || (scale[s.hc] = [])).push(s);
    else {
      var pc = wrap12(s.item.rootPc);
      if (!guest[pc]) guest[pc] = { pc: pc, hc: s.hc, chords: [] };
      guest[pc].chords.push(s);
    }
  });
  return { scale: scale, guest: guest };
}
function claim(used, hc) {
  var x = hc;
  while (used[x]) x += 0.5;
  used[x] = 1;
  return x;
}
function column(hc, kind, note, body) {
  return { hc: hc, kind: kind, hasNote: note, up: body.up, down: body.down, mid: body.mid || [] };
}
function seatScale(scale, cap) {
  var hosts = {}, used = {}, cols = [];
  SCALE.forEach(function (hc) {
    hosts[hc] = { up: [], down: [] };
    used[hc] = 1;
    var body = pack(ordered(scale[hc] || []), cap.above, cap.below, false);
    hosts[hc].up = body.up;
    hosts[hc].down = body.down;
    var rest = body.extra, n = 0, gap = ((hc - 1) / 2) % 2 === 0 ? hc + 1 : hc - 1;
    while (rest.length) {
      var more = pack(rest, cap.above, cap.below, true);
      cols.push(column(claim(used, gap + n * 0.5), "spill", false, more));
      rest = more.extra;
      n++;
    }
  });
  return { hosts: hosts, used: used, cols: cols };
}
function take(host, chords, cap) {
  var body = pack(chords.slice(), Math.max(0, cap.above - host.up.length), Math.max(0, cap.below - host.down.length), false);
  if (body.extra.length || body.mid.length) return false;
  host.up = host.up.concat(body.up);
  host.down = host.down.concat(body.down);
  return true;
}
function ownCols(g, cap, used) {
  var rest = g.chords, n = 0, cols = [];
  while (rest.length) {
    var body = pack(rest, cap.above, cap.below, true);
    var hc = g.hc <= 0 ? (n ? -2 * n : 0) : g.hc >= 14 ? 14 + 2 * n : g.hc + n * 0.5;
    var kind = n ? "spill" : g.hc <= 0 ? "left" : g.hc >= 14 ? "right" : "between";
    cols.push(column(claim(used, hc), kind, false, body));
    rest = body.extra;
    n++;
  }
  return cols;
}
function seatGuests(guest, hosts, cap, used, cols) {
  var list = Object.keys(guest).map(function (pc) { return guest[pc]; });
  list.forEach(function (g) { g.chords = ordered(g.chords); });
  list.sort(function (a, b) {
    if (a.hc <= 0 && b.hc <= 0) return b.pc - a.pc;
    if (a.hc >= 14 && b.hc >= 14) return a.pc - b.pc;
    return a.hc - b.hc || a.pc - b.pc;
  });
  list.forEach(function (g) {
    var joined = false;
    var near = g.hc <= 0 ? [hosts[1]] : g.hc >= 14 ? [hosts[13]] : [hosts[g.hc + 1], hosts[g.hc - 1]];
    near.forEach(function (host) { if (!joined && host && take(host, g.chords, cap)) joined = true; });
    if (!joined) ownCols(g, cap, used).forEach(function (c) { cols.push(c); });
  });
}
function labelOf(s) {
  var it = (s && s.item) || {};
  var q = it.qualityLabel || it.chipLabel || (it.type === "minor" ? "m" : it.type === "dim" ? "dim" : "");
  return (s && s.name) || ((it.rootName || "") + q);
}
function assignRows(cols, cap) {
  var needA = 0, needB = 0;
  cols.forEach(function (c) {
    if (c.up.length > needA) needA = c.up.length;
    if (c.down.length > needB) needB = c.down.length;
  });
  var above = (cap.above >= 2 ? ["h", "b"] : ["h"]).slice(0, Math.min(needA, cap.above));
  var below = (cap.below >= 2 ? ["s", "t"] : cap.below ? ["s"] : []).slice(0, Math.min(needB, cap.below));
  var lanes = above.slice().reverse();
  lanes.push("n");
  below.forEach(function (name) { lanes.push(name); });
  var cells = {}, columns = [];
  cols.sort(function (a, b) { return a.hc - b.hc; });
  cols.forEach(function (c) {
    var placed = [];
    function put(s, row) {
      cells[s.hc + "|" + songChordKey(s.item)] = { row: row, hc: c.hc, line: row, stack: 0 };
      placed.push({ label: labelOf(s), band: light(s) ? "happy" : "minor", row: row });
    }
    c.up.forEach(function (s, i) { if (above[i]) put(s, above[i]); });
    (c.mid || []).forEach(function (s) { put(s, "n"); });
    c.down.forEach(function (s, i) { if (below[i]) put(s, below[i]); });
    if (placed.length) columns.push({ hc: c.hc, kind: c.kind, hasNote: !!c.hasNote, side: c.kind === "left" || c.kind === "right", chords: placed });
  });
  return { above: above.length, below: below.length, total: lanes.length, minorOnTop: false, lanes: lanes, cells: cells, columns: columns, base: true };
}

export function songStackPlan(steps, maxRows, key) {
  var cap = seatCap(maxRows > 1 ? Math.min(5, maxRows) : 5);
  var grouped = groupByColumn(dedupeWhite(steps, key));
  var seated = seatScale(grouped.scale, cap);
  seatGuests(grouped.guest, seated.hosts, cap, seated.used, seated.cols);
  SCALE.forEach(function (hc) {
    var h = seated.hosts[hc];
    if (h.up.length || h.down.length) seated.cols.push(column(hc, "scale", true, h));
  });
  return assignRows(seated.cols, cap);
}
