// Now box: chord symbol and its fitting.
import { modeKey, syncKeySel } from "../keys.js?v=2026.12.03.4";
import { paintLoop } from "../loop.js?v=2026.12.03.4";
import { VOICINGS, state, scheduleSave, shared } from "../state.js?v=2026.12.03.4";
import { accSym } from "../theory/spelling.js?v=2026.12.03.4";
import { kbUpdate } from "./keyboard.js?v=2026.12.03.4";
import { paintKeyChip, fitKeyRow, keyLabel } from "./keychip.js?v=2026.12.03.4";
import { computeSpec, paintPads } from "./pads.js?v=2026.12.03.4";
import { typeHeld, extStillHeld } from "./palette.js?v=2026.12.03.4";
import { paintSuggestions } from "./strip.js?v=2026.12.03.4";
import { paintGuitar } from "./guitar.js?v=2026.12.03.4";

// Shrink the Now symbol only when a long name (e.g. F#6sus4(add9)) would
// overflow its card; short ones like Cmaj7 keep the full display size.
export function fitNowSymbol() {
  fitKeyRow();
  var sym = document.getElementById("symbol");
  var card = sym && sym.parentNode;
  if (!card) return;
  function sizeOf(el, px) { el.style.setProperty("font-size", px + "px", "important"); }
  sym.style.removeProperty("font-size");
  sym.style.whiteSpace = "nowrap";
  var cs = getComputedStyle(card);
  var avail = card.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  var tones = document.getElementById("tones");
  if (tones) tones.style.removeProperty("font-size");
  var w = Math.max(sym.scrollWidth, sym.getBoundingClientRect().width);
  var base = parseFloat(getComputedStyle(sym).fontSize) || 48;
  if (avail > 0 && w > avail + 0.5) sizeOf(sym, Math.max(11, Math.floor(base * (avail / w) * 0.96)));
  // v64: HEIGHT too, measured on the TEXT (not line boxes): every line in the card (NOW label, name,
  // notes, key row) must sit at least 1.25 px inside the card's border. Start from the full CSS size
  // and shrink only as far as needed; the name never goes below the Simple key note's size unless
  // the note row and the padding have already given way.
  card.style.paddingTop = card.style.paddingBottom = ""; card.style.rowGap = ""; if (tones) tones.style.lineHeight = "";
  function gap() {
    // Read the card again. A rect taken before the spacing change stays stale and the
    // name then shrinks to the floor even after the lines already fit.
    var cr = card.getBoundingClientRect(), bTop = card.clientTop, m = 1e9;
    for (var c = 0; c < card.children.length; c++) {
      var ch = card.children[c];
      if (ch.offsetParent === null || getComputedStyle(ch).display === "none") continue;
      var q;
      if (ch.id === "keyRow") { if (!ch.children.length && ch.offsetHeight === 0) continue; q = ch.getBoundingClientRect(); }
      else { var rg = document.createRange(); rg.selectNodeContents(ch); q = rg.getBoundingClientRect(); }
      if (!q.height) continue;
      m = Math.min(m, q.top - (cr.top + bTop), (cr.bottom - bTop) - q.bottom);
    }
    return m;
  }
  var NEED = 1.25;
  // v112.5 (#5): the line boxes must fit too (no text box past the card edge), not only the ink.
  function ok() { return gap() >= NEED && card.scrollHeight <= card.clientHeight; }
  if (!(card.clientHeight > 0) || ok()) return;
  // A line that merely kisses the card edge must not shrink the chord down to the floor.
  if (card.scrollHeight <= card.clientHeight + 1 && gap() > -1) return;
  // 0) tighter spacing first (no size change): no gap between the lines, note row line-height 1
  card.style.rowGap = "0px"; if (tones) tones.style.lineHeight = "1";
  if (ok()) return;
  var kn = document.querySelector(".kk-name");
  var floor = state.simple && kn && kn.offsetParent ? Math.max(14, parseFloat(getComputedStyle(kn).fontSize) || 14) : 20;
  // 1) the note row, down to 11px. It is the line that hits the card edge; the chord size comes from CSS.
  var fsT = tones ? parseFloat(getComputedStyle(tones).fontSize) : 0;
  for (var k = 0; k < 20 && !ok() && fsT > 11; k++) { fsT = Math.max(11, fsT - 0.5); sizeOf(tones, fsT); }
  if (ok()) return;
  // 2) the padding
  card.style.paddingTop = card.style.paddingBottom = "2px";
  if (ok()) return;
  // 3) the name, but not below the floor (20px on Expert, so a short card cannot leave a 12px chord)
  var fsS = parseFloat(getComputedStyle(sym).fontSize);
  for (k = 0; k < 80 && !ok() && fsS > floor; k++) { fsS = Math.max(floor, fsS - 0.5); sizeOf(sym, fsS); }
}

export function updateSymbol() {
  kbUpdate();   // v83: key change / walk: keep the window on the root (or the tonic before any chord)
  var spec = computeSpec();
  document.getElementById("symbol").textContent = accSym(spec.symbol);
  document.getElementById("tones").textContent = spec.names.map(accSym).join(" ");
  fitNowSymbol();
  document.getElementById("vname").textContent = state.voicing;
  var slider = document.getElementById("voicing");
  slider.setAttribute("aria-valuetext", state.voicing);
  var ticks = document.querySelectorAll(".vticks span");
  for (var i = 0; i < ticks.length; i++) ticks[i].classList.toggle("on", VOICINGS[i] === state.voicing);
  document.body.classList.toggle("is-key", state.keyMode);
  var keyBtn = document.getElementById("keyMode");
  keyBtn.classList.toggle("on", state.keyMode);
  keyBtn.setAttribute("aria-pressed", state.keyMode ? "true" : "false");
  var types = document.querySelectorAll("#types button");
  for (var t = 0; t < types.length; t++) {
    var typeBtn = types[t];
    var onType = typeHeld(typeBtn.dataset.type) || (shared.suggestPreview && shared.suggestPreview.type === typeBtn.dataset.type);
    typeBtn.classList.toggle("on", onType);
    typeBtn.setAttribute("aria-pressed", onType ? "true" : "false");
  }
  var exts = document.querySelectorAll("#exts button");
  var previewExt = shared.suggestPreview && shared.suggestPreview.extensions;
  // Momentary like type pads: light only while finger-held or during Next preview.
  // (applySuggestion writes state.extensions for sounding/quality, but must not
  // leave min7/maj7/etc. lit after the preview ends.)
  var litMin7 = extStillHeld("min7") || !!(previewExt && previewExt.min7);
  var litMaj7 = extStillHeld("maj7") || !!(previewExt && previewExt.maj7);
  var has7 = !!(litMin7 || litMaj7);
  for (var x = 0; x < exts.length; x++) {
    var extBtn = exts[x];
    var extName = extBtn.dataset.ext;
    var onExt = extStillHeld(extName) || !!(previewExt && previewExt[extName]);
    var dormant = (extName === "six" && has7) || (extName === "min7" && litMaj7);
    extBtn.classList.toggle("on", onExt);
    extBtn.classList.toggle("dormant", dormant && !onExt);
    extBtn.setAttribute("aria-pressed", onExt ? "true" : "false");
  }
  var engines = document.querySelectorAll("#engines button");
  for (var n = 0; n < engines.length; n++) {
    engines[n].classList.toggle("on", engines[n].dataset.sound === state.sound);
    engines[n].setAttribute("aria-pressed", engines[n].dataset.sound === state.sound ? "true" : "false");
  }
  var bass = document.getElementById("bass");
  bass.classList.toggle("on", state.bass);
  bass.setAttribute("aria-pressed", state.bass ? "true" : "false");
  document.getElementById("keyMajor").classList.toggle("on", state.keyScale === "major");
  document.getElementById("keyMinor").classList.toggle("on", state.keyScale === "minor");
  syncKeySel();
  document.getElementById("keyReadout").textContent = state.keyMode
    ? "Key of " + keyLabel(modeKey())
    : "Chromatic";
  paintKeyChip(spec);
  paintSuggestions(spec);
  paintPads();
  paintLoop();
  paintGuitar(spec);
  scheduleSave(200);
}

// Boot step (runs once, in the original v112.3 order, from main.js)
export function boot() {
  var wait = 0;
  function again() {
    if (wait) clearTimeout(wait);
    wait = setTimeout(function () { wait = 0; fitNowSymbol(); }, 60);
  }
  window.addEventListener("resize", again);
  window.addEventListener("orientationchange", again);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", again);
}
