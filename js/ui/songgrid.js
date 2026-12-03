// Loaded song: the grid shows the chords the song plays. Other style pads are taken
// out of the layout (they do not hold a cell). Jam, the circle and the dashed extras,
// is still in this file but off unless JAM_IN_SONG is set true. Kids is not touched.
import { prog } from "../songs/playback.js?v=2026.12.03.3";
import { jamRank, takeJam, songChordList, sameSongChord, chordFamily, songGridOn, songMood, songChipFace, songBand, songRowsThatFit, pitchColumns, pitchScrolls, SONG_GAP, songStackPlan, songStackTemplate, songChordKey, planLayoutText, sameAsScaleChip } from "../songs/jam.js?v=2026.12.03.3";
import { sameChord } from "../songs/presets.js?v=2026.12.03.3";
import { upSelected } from "../songs/song.js?v=2026.12.03.3";
import { state, shared, scheduleSave } from "../state.js?v=2026.12.03.3";
import { STRIP_QUAL, styleDegreeQual, wireStripTap, prettyAcc, stripLabel } from "./strip.js?v=2026.12.03.3";

var ROWN = { bright: "b", happy: "h", sad: "s", tension: "t" };

// The empty top-row cell above B: the rightmost note column (B when B is in the key).
// grid-column 15 / span 2 is half-column 13, grid-row b (the bright row, the top row).
// A chip spans two half-columns, so hc 12 and hc 14 overlap that cell (the same rule as cellTaken).
// false: Song mode does not offer Jam. The circle, the ranking and the dashed extras
// stay below; set this true to put them back in the grid.
export var JAM_IN_SONG = false;
export var JAM_TOGGLE = { row: "bright", hc: 13, gridRow: "b", gridColumn: "15 / span 2" };
export function jamToggleSlot(row, hc) {
  return row === JAM_TOGGLE.row && typeof hc === "number" && Math.abs(hc - JAM_TOGGLE.hc) < 2;
}

function kidsOn() {
  if (state.style === "kids" || shared.kidsView) return true;
  try {
    var cl = document.documentElement.classList;
    return !!(cl && cl.contains("kv") === true);
  } catch (e) { return false; }
}

function cloneExt(src) {
  var e = { six: false, min7: false, maj7: false, nine: false, sus2: false, flat9: false, sharp9: false, thirteen: false, over: 0, sharp5: false, flat5: false };
  if (src) for (var k in src) if (Object.prototype.hasOwnProperty.call(src, k)) e[k] = src[k];
  return e;
}

// Where the style already names this diatonic degree (jazz ii → m7), use that name.
function voiceExtra(extra, mode) {
  if (!extra || extra.kind !== "diatonic") return extra;
  var q = styleDegreeQual(state.style, mode, extra.degree, false);
  var spec = q && STRIP_QUAL[q];
  if (!spec) return extra;
  var ext = cloneExt(spec.ext);
  if (chordFamily({ type: spec.type, extensions: ext }) !== extra.family) return extra;
  var qual = spec.label || "";
  return Object.assign({}, extra, { type: spec.type, extensions: ext, sym: extra.rootName + qual, voiced: q });
}

function chipItem(chip) { return chip && chip._tc && chip._tc.item; }

function findChip(chips, item) {
  for (var i = 0; i < chips.length; i++) if (sameSongChord(chipItem(chips[i]), item)) return chips[i];
  return null;
}

function cellTaken(chips, row, hc) {
  for (var i = 0; i < chips.length; i++) {
    var t = chips[i]._tc;
    if (t && t.row === row && Math.abs(t.hc - hc) < 2) return true;
  }
  return false;
}

function addChip(el, extra) {
  var color = extra.type === "minor" ? "minor" : extra.row === "tension" || extra.type === "sus4" ? "tension" : extra.row === "bright" ? "color" : "major";
  var b = document.createElement("button");
  b.type = "button";
  b.className = "ss-chip ss-jam ss-jamextra tmp " + color + " r-" + (ROWN[extra.row] || "h") + (color === "color" ? " borrowed" : "") + (extra.hc % 2 === 0 ? " half" : "");
  b.style.gridRow = ROWN[extra.row] || "h";
  b.style.gridColumn = (2 + extra.hc) + " / span 2";
  var root = prettyAcc(extra.rootName), sym = prettyAcc(extra.sym), qual = sym.slice(root.length);
  b.innerHTML = "<span class=\"nm\"><span class=\"r\"></span><span class=\"q\"></span></span><span class=\"rn\"></span>";
  b.querySelector(".r").textContent = root;
  b.querySelector(".q").textContent = qual;
  b.setAttribute("aria-label", sym + ", jam chord");
  var item = {
    rootPc: extra.rootPc, rootName: extra.rootName, type: extra.type, extensions: extra.extensions,
    qualityLabel: qual, chipLabel: qual, degree: extra.degree || null
  };
  b._tc = { item: item, hc: extra.hc, row: extra.row };
  wireStripTap(b, item);
  el.appendChild(b);
  return b;
}

// A short grid used to drop a crowded chord into the nearest free column, so it
// sat under a different key. Extra chords share their own column and scroll
// sideways inside that cell instead.
export function unwrapShares(el) {
  if (!el || !el.querySelectorAll) return;
  Array.prototype.forEach.call(el.querySelectorAll(".ss-share"), function (share) {
    while (share.firstChild) el.insertBefore(share.firstChild, share);
    if (share.parentNode) share.parentNode.removeChild(share);
  });
}

export function seatChip(el, chip, cell) {
  var line = cell.line || "h";
  var col = (2 + cell.hc) + " / span 2";
  chip.classList.remove("r-b", "r-h", "r-s", "r-t", "half");
  chip.classList.add("r-" + line);
  if (cell.hc % 2 === 0) chip.classList.add("half");
  if (chip._tc) {
    chip._tc.row = cell.row;
    chip._tc.hc = cell.hc;
    chip._tc.stack = cell.stack || 0;
  }
  var share = null;
  Array.prototype.forEach.call(el.querySelectorAll(".ss-share"), function (n) {
    if (n.dataset.row === cell.row && n.dataset.hc === String(cell.hc)) share = n;
  });
  if (!share && cell.stack) {
    share = document.createElement("div");
    share.className = "ss-share";
    share.dataset.row = cell.row;
    share.dataset.hc = String(cell.hc);
    share.style.gridRow = line;
    share.style.gridColumn = col;
    var prev = null;
    Array.prototype.forEach.call(el.children, function (n) {
      if (prev || !n._tc || n.classList.contains("ss-note")) return;
      if (n._tc.row === cell.row && n._tc.hc === cell.hc) prev = n;
    });
    el.appendChild(share);
    if (prev) {
      prev.style.gridRow = "";
      prev.style.gridColumn = "";
      share.appendChild(prev);
    }
  }
  if (share) {
    chip.style.gridRow = "";
    chip.style.gridColumn = "";
    share.appendChild(chip);
    return;
  }
  chip.style.gridRow = line;
  chip.style.gridColumn = col;
  if (chip.parentNode !== el) el.appendChild(chip);
}

var LINE = { bright: "b", happy: "h", sad: "s", tension: "t" };

// Chips that landed in one root column share that cell, even if they were seated
// in an order that left one of them as its own grid item.
export function groupShares(el) {
  if (!el || !el.querySelectorAll) return;
  var groups = {};
  Array.prototype.forEach.call(el.querySelectorAll(".ss-chip"), function (chip) {
    if (!chip._tc || chip.classList.contains("ss-off") || chip.classList.contains("ss-note")) return;
    var key = chip._tc.row + ":" + chip._tc.hc;
    if (!groups[key]) groups[key] = [];
    groups[key].push(chip);
  });
  Object.keys(groups).forEach(function (key) {
    var list = groups[key];
    if (list.length < 2) return;
    // A shared cell keeps the major first, so a squeeze cannot paint the minor above it.
    list.sort(function (a, b) {
      var ah = songBand(a._tc && a._tc.item) === "happy" ? 0 : 1;
      var bh = songBand(b._tc && b._tc.item) === "happy" ? 0 : 1;
      if (ah !== bh) return ah - bh;
      return (a._tc.stack || 0) - (b._tc.stack || 0);
    });
    var first = list[0];
    var share = first.closest(".ss-share");
    if (!share || share.parentElement !== el) {
      share = document.createElement("div");
      share.className = "ss-share";
      share.dataset.row = first._tc.row;
      share.dataset.hc = String(first._tc.hc);
      share.style.gridRow = first.style.gridRow || LINE[first._tc.row] || "h";
      share.style.gridColumn = first.style.gridColumn || ((2 + first._tc.hc) + " / span 2");
      el.insertBefore(share, first);
    }
    list.forEach(function (chip) {
      chip.style.gridRow = "";
      chip.style.gridColumn = "";
      share.appendChild(chip);
    });
    share.classList.toggle("ss-more", list.length > 1);
    if (!share._tcCue) {
      share._tcCue = true;
      share.addEventListener("scroll", function () { cueShare(share); shareScrollHook(); }, { passive: true });
    }
  });
}

// Extra pitch columns stay on screen when a chip would still be at least 44px.
// When they would not, each chip keeps that width and the grid scrolls.
export function sizePitchColumns(el) {
  if (!el) return;
  var halves = +(el.dataset.pitchHalves || 0);
  var song = el.classList.contains("song-on");
  if (!(halves > 14) && !song) {
    el.classList.remove("ss-pitch");
    el.style.removeProperty("grid-template-columns");
    el.style.removeProperty("overflow-x");
    return;
  }
  if (!(halves > 0)) return;
  el.classList.add("ss-pitch");
  var lbl = el.querySelector(".ss-lbl");
  var room = el.clientWidth - (lbl ? lbl.offsetWidth : 0);
  if (room < 80) return;
  var slots = halves / 2;
  var gap = song ? SONG_GAP : 0;
  var scroll = pitchScrolls(room, slots, gap);
  var min = scroll ? (44 + gap) / 2 : 0;
  el.style.setProperty("--song-halves", String(halves));
  el.style.setProperty("grid-template-columns", "var(--ss-lbl) 0px repeat(" + halves + ", minmax(" + min + "px, 1fr)) 0px", "important");
  if (scroll) el.style.setProperty("overflow-x", "auto", "important");
  else el.style.removeProperty("overflow-x");
}

var shareScrollHook = function () {};
export function setShareScrollHook(fn) { shareScrollHook = fn || function () {}; }

export function cueShare(share) {
  if (!share) return;
  var over = share.scrollWidth > share.clientWidth + 4;
  share.classList.toggle("ss-more", over);
  share.classList.toggle("ss-cue-l", over && share.scrollLeft > 2);
  share.classList.toggle("ss-cue-r", over && share.scrollLeft + share.clientWidth < share.scrollWidth - 2);
}

export function syncScrollCues(el) {
  if (!el) return;
  var over = el.scrollWidth > el.clientWidth + 4;
  el.classList.toggle("ss-pan", over);
  el.classList.toggle("ss-pan-l", over && el.scrollLeft > 2);
  el.classList.toggle("ss-pan-r", over && el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
  Array.prototype.forEach.call(el.querySelectorAll(".ss-share"), cueShare);
}

function outsideBox(scroller, node) {
  if (!scroller || !node) return false;
  var s = scroller.getBoundingClientRect();
  var r = node.getBoundingClientRect();
  return r.width >= 1 && (r.left < s.left - 1 || r.right > s.right + 1);
}
function scrollNode(scroller, node) {
  if (!scroller || !node) return;
  var s = scroller.getBoundingClientRect();
  var r = node.getBoundingClientRect();
  if (r.width < 1) return;
  if (r.left < s.left + 1) scroller.scrollLeft -= s.left + 1 - r.left;
  else if (r.right > s.right - 1) scroller.scrollLeft += r.right - (s.right - 1);
}
// Bring a chip fully into its shared cell and the grid.
export function revealChip(chip) {
  if (!chip || !chip.getBoundingClientRect) return;
  var grid = chip.closest ? chip.closest("#suggest") : null;
  var share = chip.closest ? chip.closest(".ss-share") : null;
  scrollNode(share, chip);
  scrollNode(grid, share || chip);
  if (grid) syncScrollCues(grid);
}
// primary is the chip that must stay fully visible (the Next dot). secondary
// (the chord that is playing) is shown too when both fit.
export function revealFocus(primary, secondary) {
  var grid = document.getElementById("suggest");
  function place(node) {
    if (!node) return;
    var share = node.closest && node.closest(".ss-share");
    scrollNode(share, node);
    scrollNode(grid, node);
  }
  if (primary) place(primary);
  if (secondary && secondary !== primary) {
    var g0 = grid ? grid.scrollLeft : 0;
    var share = secondary.closest && secondary.closest(".ss-share");
    var s0 = share ? share.scrollLeft : 0;
    place(secondary);
    var shareP = primary && primary.closest && primary.closest(".ss-share");
    if (primary && (outsideBox(grid, primary) || outsideBox(shareP, primary))) {
      if (grid) grid.scrollLeft = g0;
      if (share && share !== shareP) share.scrollLeft = s0;
      place(primary);
    }
  }
  if (grid) syncScrollCues(grid);
}

// Give every pitch slot its own column. An out-of-key chord between two notes
// opens a column there, and the notes to its right move over, so the boxes
// do not cover each other. The grid squeezes to make room.
export function applyPitchGrid(el) {
  if (!el || !el.querySelectorAll) return;
  var hcs = [];
  Array.prototype.forEach.call(el.querySelectorAll(".ss-note, .ss-chip"), function (n) {
    if (!n._tc || typeof n._tc.hc !== "number" || n.classList.contains("ss-off")) return;
    hcs.push(n._tc.hc);
  });
  var plan = pitchColumns(hcs);
  function col(hc) {
    var at = plan.start[hc];
    return at == null ? "" : (at + " / span 2");
  }
  Array.prototype.forEach.call(el.querySelectorAll(".ss-note, .ss-chip"), function (n) {
    if (!n._tc || n.closest(".ss-share") || n.classList.contains("ss-off")) return;
    var c = col(n._tc.hc);
    if (c) n.style.gridColumn = c;
  });
  Array.prototype.forEach.call(el.querySelectorAll(".ss-share"), function (share) {
    var c = col(+share.dataset.hc);
    if (c) share.style.gridColumn = c;
  });
  Array.prototype.forEach.call(el.querySelectorAll(".ss-gc"), function (g, i) {
    var c = col(1 + 2 * i);
    if (c) g.style.gridColumn = c;
  });
  el.dataset.pitchHalves = String(plan.halves);
  sizePitchColumns(el);
  if (!el._tcPanCue) {
    el._tcPanCue = true;
    el.addEventListener("scroll", function () { syncScrollCues(el); }, { passive: true });
  }
  // The end column is the out-of-key root. A second gutter beside it only
  // steals width the squeezed notes need.
  if (plan.start[0] != null) el.classList.remove("gutl");
  if (plan.start[14] != null) el.classList.remove("gutr");
}

function clearGrid(el) {
  Array.prototype.forEach.call(el.querySelectorAll(".ss-jamextra, .jam-toggle, .jam-pill"), function (n) { n.parentNode.removeChild(n); });
  Array.prototype.forEach.call(el.querySelectorAll(".ss-chip"), function (c) {
    c.classList.remove("ss-off", "ss-song", "ss-jam");
    c.removeAttribute("aria-hidden");
  });
  if (prog.badges) prog.badges.forEach(function (b) { if (b.el) { b.el.style.visibility = ""; b.el.removeAttribute("aria-hidden"); } });
}

function paintToggle(el, on) {
  var b = document.createElement("button");
  b.type = "button";
  b.className = "jam-toggle" + (on ? " is-on" : "");
  b.style.gridRow = JAM_TOGGLE.gridRow;
  b.style.gridColumn = JAM_TOGGLE.gridColumn;
  b.setAttribute("aria-pressed", on ? "true" : "false");
  b.setAttribute("aria-label", "Jam: show extra chords");
  var glyph = document.createElement("span");
  glyph.className = "jam-glyph";
  glyph.setAttribute("aria-hidden", "true");
  glyph.textContent = on ? "\u2212" : "+";
  b.appendChild(glyph);
  b.addEventListener("click", function (e) {
    e.preventDefault();
    e.stopPropagation();
    state.jam = !state.jam;
    scheduleSave();
    layoutSongGrid(el);
  });
  el.appendChild(b);
}

function paintSongMood(chip) {
  var item = chipItem(chip);
  if (!item) return;
  chip.classList.remove("color", "major", "minor", "tension", "dim");
  chip.classList.add(songMood(item));
}

// Song mode: one button per chord the song plays. Chords the style offers but the song
// never plays are not targets here, so they do not keep a cell. Each played chord that is
// not already a strip button gets the next free note-column. Extra rows scroll inside the grid.
var CHORD_ROWS = ["happy", "sad", "tension", "bright"];

// Phone portrait and phone landscape: five 44px rows do not fit in a short grid
// (190px at 360x640, about 150px at 780x310). Open only as many chord rows as
// fit beside the scale row. The rest goes to extra columns and scrolls sideways.
// Returns null on a tall grid, and on a grid too short for two 44px rows.
export function songChordRows(el) {
  if (!el || !el.clientHeight) return null;
  var root = document.documentElement;
  if (root.classList.contains("kv")) return null;
  if (!root.classList.contains("lay-phone-port") && !root.classList.contains("lay-phone-land")) return null;
  var gap = parseFloat(getComputedStyle(el).rowGap) || 0;
  var fit = songRowsThatFit(el.clientHeight, 44, gap);
  if (fit >= 5 || fit < 2) return null;
  return { fit: fit, rows: CHORD_ROWS.slice(0, Math.max(1, fit - 1)) };
}

function chordPackKey(item) {
  if (!item) return "";
  var e = item.extensions || {};
  var bits = [item.rootPc, item.type, item.bassPc || 0];
  Object.keys(e).sort().forEach(function (k) { if (e[k]) bits.push(k + "=" + e[k]); });
  return bits.join("|");
}

// The plan the screen last painted. The test hook dumps this, so a screenshot
// and its text layout describe the same grid.
var lastPlan = null;
export function lastSongPlan() { return lastPlan; }
export function songPlanText() { return planLayoutText(lastPlan); }

// As many rows as the busiest column needs, and never more than the rows that
// fit at 44px (five at most). A chord that does not fit spills to the next
// column. It does not share a cell, and it does not cover the piano.
export function songPackRows(el, steps, key) {
  if (!el || !el.clientHeight) return { name: null, rows: null, plan: null };
  var root = document.documentElement;
  if (root.classList.contains("kv")) return { name: null, rows: null, plan: null };
  if (!root.classList.contains("lay-phone-port") && !root.classList.contains("lay-phone-land") && !root.classList.contains("lay-pad-port") && !root.classList.contains("lay-pad-land")) return { name: null, rows: null, plan: null };
  // Song rows use the 3px gap. The class that sets it is applied after this
  // measure, so the computed gap is still 0 and four 44px rows would be 4px
  // taller than the grid.
  var fit = songRowsThatFit(el.clientHeight, 44, SONG_GAP);
  var plan = songStackPlan(steps, fit < 2 ? 2 : fit, key);
  lastPlan = plan;
  if (!plan.total) return { name: null, rows: null, plan: null };
  return { name: "song-stack", rows: plan.lanes, plan: plan, template: songStackTemplate(plan.lanes) };
}

export function decorateSongGrid(el, chipEls, noteEls, rows, planIn) {
  unwrapShares(el);
  var groups = [];
  var claimed = [];
  var pending = [];
  prog.steps.forEach(function (s, i) {
    for (var g = 0; g < groups.length; g++) {
      if (sameChord(groups[g].item, s.item)) {
        groups[g].steps.push(i);
        prog.targets[i] = groups[g].el;
        return;
      }
    }
    // Same sounding notes as the white key: no second chip. Next, Play and
    // the current-chord marker use that white key.
    if (sameAsScaleChip(s, prog.model && prog.model.key)) {
      var note = null;
      for (var n0 = 0; noteEls && n0 < noteEls.length; n0++) {
        if (noteEls[n0]._tc && noteEls[n0]._tc.hc === s.hc) note = noteEls[n0];
      }
      if (note && note._tc) claimed.push({ row: note._tc.row, hc: note._tc.hc });
      groups.push({ el: note, item: s.item, steps: [i] });
      prog.targets[i] = note;
      return;
    }
    var tgt = null;
    for (var c = 0; c < chipEls.length && !tgt; c++) {
      if (sameSongChord(chipItem(chipEls[c]), s.item)) tgt = chipEls[c];
    }
    for (var n = 0; noteEls && n < noteEls.length && !tgt; n++) {
      if (sameSongChord(chipItem(noteEls[n]), s.item)) tgt = noteEls[n];
    }
    if (tgt && tgt.classList.contains("ss-note")) {
      if (tgt._tc) claimed.push({ row: tgt._tc.row, hc: tgt._tc.hc });
      groups.push({ el: tgt, item: s.item, steps: [i] });
      prog.targets[i] = tgt;
      return;
    }
    if (tgt) {
      // The style strip's own row is not the song band. Reseat every song
      // chord onto its side of the scale (happy above, minor below).
      var moved = { el: tgt, item: s.item, steps: [i], step: s };
      groups.push(moved);
      pending.push(moved);
      return;
    }
    var fresh = { el: null, item: s.item, steps: [i], step: s };
    groups.push(fresh);
    pending.push(fresh);
  });
  var plan = planIn || songStackPlan(prog.steps, undefined, prog.model && prog.model.key);
  lastPlan = plan;
  var placed = { cells: pending.map(function (g) {
    return plan.cells[g.step.hc + "|" + songChordKey(g.step.item)] || { row: "h", hc: g.step.hc, line: "h", stack: 0 };
  }), halves: 14 };
  pending.forEach(function (g, i) {
    var cell = placed.cells[i];
    if (g.el) {
      var have = g.el;
      seatChip(el, have, cell);
      g.steps.forEach(function (si) { prog.targets[si] = have; });
      return;
    }
    var s = g.step;
    var face = songChipFace(s);
    var b = document.createElement("button");
    b.type = "button";
    b.className = "ss-chip tmp " + face.mood + (face.borrowed ? " borrowed" : "");
    var lab = stripLabel(s.item), rn = prettyAcc(s.item.rootName);
    b.innerHTML = "<span class=\"nm\"><span class=\"r\"></span><span class=\"q\"></span></span><span class=\"rn\"></span>";
    b.querySelector(".r").textContent = rn;
    b.querySelector(".q").textContent = lab.slice(rn.length);
    b.querySelector(".rn").textContent = s.rn;
    if (lab.length - rn.length >= 5) b.classList.add("long");
    b.setAttribute("aria-label", lab + (state.simple ? "" : ", " + s.roman) + " (song chord)");
    b._tc = { item: s.item, hc: s.hc, row: s.row, homeRow: s.row, homeHc: s.hc };
    wireStripTap(b, s.item);
    seatChip(el, b, cell);
    g.el = b;
    g.steps.forEach(function (si) { prog.targets[si] = b; });
    prog.tmp++;
  });
  if (placed.halves > 14) {
    el.style.setProperty("--song-halves", String(placed.halves));
    el.classList.remove("song-notes");
  } else {
    el.style.removeProperty("--song-halves");
    // No extra columns: the half-columns stay flexible so the white scale row
    // keeps the gutter it had before song placement.
    var root = document.documentElement;
    var portrait = (root.classList.contains("lay-phone-port") || root.classList.contains("lay-pad-port")) && !root.classList.contains("kv");
    if (portrait) el.classList.add("song-notes");
    else el.classList.remove("song-notes");
  }
  return { groups: groups, occ: claimed.concat(placed.cells) };
}

export function layoutSongGrid(el) {
  if (!el || !el.querySelectorAll || kidsOn()) return;
  var chips = el.querySelectorAll(".ss-chip");
  if (!chips || typeof chips.length !== "number") return;
  clearGrid(el);
  chips = el.querySelectorAll(".ss-chip");
  var want = songGridOn({ kids: false, kv: false, style: state.style, song: upSelected() });
  if (!want || !prog.model) { el.style.removeProperty("--song-halves"); return; }
  var song = songChordList(prog.steps);
  var list = Array.prototype.slice.call(chips);
  list.forEach(function (c) {
    // Scale chips are not in this list. They stay visible on the middle row.
    if (c.classList.contains("ss-note")) return;
    var matched = null;
    for (var si = 0; si < prog.steps.length; si++) {
      if (sameSongChord(prog.steps[si].item, chipItem(c))) { matched = prog.steps[si]; break; }
    }
    if (matched && !sameAsScaleChip(matched, prog.model && prog.model.key)) {
      c.classList.add("ss-song");
      paintSongMood(c);
      c.classList.toggle("borrowed", songChipFace(matched).borrowed);
    } else { c.classList.add("ss-off"); c.setAttribute("aria-hidden", "true"); }
  });
  if (JAM_IN_SONG && state.jam) {
    var ranked = jamRank(prog.model.key, song).map(function (c) { return voiceExtra(c, prog.model.key.mode); });
    var occupied = list.map(function (c) { return { row: c._tc && c._tc.row, hc: c._tc && c._tc.hc, item: chipItem(c) }; });
    takeJam(ranked, occupied, 6).forEach(function (extra) {
      var chip = findChip(list, extra);
      // The circle owns the top cell of the B column, including a half-column chip that
      // overlaps it (Bb between A and B, or B7 on B). Ranking is unchanged and no other
      // extra moves; that one chord is not drawn, and nothing is pulled in to replace it.
      if (jamToggleSlot(extra.row, extra.hc) && !(chip && chip.classList.contains("ss-song"))) return;
      if (chip && !chip.classList.contains("ss-song")) {
        chip.classList.remove("ss-off");
        chip.classList.add("ss-jam");
        chip.removeAttribute("aria-hidden");
        return;
      }
      if (chip) return;
      if (cellTaken(list, extra.row, extra.hc)) return;
      var made = addChip(el, extra);
      list.push(made);
    });
  }
  if (prog.badges) prog.badges.forEach(function (b) {
    if (!b.el || !b.target) return;
    var hide = b.target.classList.contains("ss-off");
    b.el.style.visibility = hide ? "hidden" : "";
    if (hide) b.el.setAttribute("aria-hidden", "true");
  });
  if (JAM_IN_SONG) paintToggle(el, !!state.jam);
}
