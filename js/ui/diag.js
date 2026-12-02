// ?diag=1 only. A corner readout for a real iPad screenshot. It does not size anything.
// Prints the browser's raw viewport next to the values the layout actually uses.
import { songRowsThatFit } from "../songs/jam.js?v=2026.12.02.8";

export function boot() {
  if (!/[?&]diag=1(&|$)/.test(location.search)) return;
  var box = document.createElement("pre");
  box.id = "tcDiag";
  box.setAttribute("aria-hidden", "true");
  box.style.cssText = "position:fixed;z-index:400;left:calc(6px + env(safe-area-inset-left));bottom:calc(6px + env(safe-area-inset-bottom));top:auto;margin:0;max-width:min(240px,46vw);padding:6px 8px;border-radius:8px;background:rgba(20,14,8,.82);color:#fff;font:12px/1.35 ui-monospace,Menlo,Consolas,monospace;white-space:pre;pointer-events:none;";
  document.body.appendChild(box);
  function paint() {
    var de = document.documentElement;
    var cs = getComputedStyle(de);
    var vv = window.visualViewport;
    var lay = ["lay-phone-port", "lay-phone-land", "lay-pad-port", "lay-pad-land"].filter(function (c) { return de.classList.contains(c); })[0] || "—";
    var sz = ["sz-compact", "sz-medium", "sz-regular"].filter(function (c) { return de.classList.contains(c); })[0] || "—";
    var grid = document.getElementById("suggest");
    var gap = 0, fit = "—", min = "—", max = "—", n = 0;
    if (grid) {
      gap = parseFloat(getComputedStyle(grid).rowGap) || 0;
      fit = String(songRowsThatFit(grid.clientHeight, 44, gap));
      var hs = [];
      var chips = grid.querySelectorAll(".ss-chip");
      for (var i = 0; i < chips.length; i++) {
        var s = getComputedStyle(chips[i]);
        if (s.display === "none" || s.visibility === "hidden") continue;
        var h = chips[i].getBoundingClientRect().height;
        if (h > 1) hs.push(h);
      }
      n = hs.length;
      if (n) {
        min = Math.min.apply(null, hs).toFixed(1);
        max = Math.max.apply(null, hs).toFixed(1);
      }
    }
    box.textContent = [
      "inner " + window.innerWidth + "×" + window.innerHeight,
      "visualViewport " + (vv ? Math.round(vv.height) : "—"),
      "--tc-ih " + (cs.getPropertyValue("--tc-ih").trim() || "—"),
      "zoom " + window.tcZoom,
      sz + " " + lay,
      "rows fit " + fit,
      "chips " + n + "  " + min + "–" + max
    ].join("\n");
  }
  paint();
  window.addEventListener("resize", paint);
  window.addEventListener("orientationchange", paint);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", paint);
  setInterval(paint, 500);
}
