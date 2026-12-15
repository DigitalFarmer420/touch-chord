#!/usr/bin/env node
// Flow layout. Required on every pull request (the smoke job in pr-checks.yml and deploy-web.yml).
//
//   node tests/ci/flow-layout.spec.mjs
//   AUDIT=1 node tests/ci/flow-layout.spec.mjs     # print every hit and exit 0; writes tests/ci/out/flow-audit.json
//
// Matrix: Kids, Simple, Expert; Song and Progressions; Piano and Guitar; with lyrics (Anh Đã Ổn Hơn, Eb)
// and without; a long song (All I Ask) and a 6-row chord grid; menus and sheets open.
// Viewports: 360x640, 384x700, 412x760, 412x915, 780x360, 820x1180, 1180x820, plus 390x844 and 360x780.
// Simple also gets a row-height and overflow check at 780x310, 780x320, 844x390, 915x412,
// 768x1024, 834x1194, 1024x768, 1194x834, 1280x800 and 1440x900. WebKit covers the iPad sizes.
// WebKit (iPad Safari's layout engine, not iPadOS itself): 820x1180, 1180x820, 768x1024, 834x1194,
// Simple and Expert, the 11-chord D-major song. Equal chip heights within 1px, and no page overflow.
// Expert at 1024x768 and 1024x666 (toolbar shown): Now chord at least 20px, notes at least 11px.
//
// A hit fails the run unless it is listed in flow-layout.known.json. A known id that nothing hits
// also fails, so a fix has to drop its line.

import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, webkit } from 'playwright-core';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = join(ROOT, 'tests/ci/out');
const KNOWN_PATH = join(dirname(fileURLToPath(import.meta.url)), 'flow-layout.known.json');
const AUDIT = process.env.AUDIT === '1';
const VPS = [[360, 640], [384, 700], [412, 760], [412, 915], [780, 360], [820, 1180], [1180, 820], [390, 844], [360, 780]];
const ANH = readFileSync(join(ROOT, 'tests/fixtures/upload/anh-v13.json'), 'utf8');
const LONG = readFileSync(join(ROOT, 'tests/fixtures/songs/all-i-ask.json'), 'utf8');
const DENSE_CHORDS = ['C7', 'E/D', 'F', 'G#', 'Gm', 'B7', 'C#7', 'D7', 'F#m7', 'G#/D#', 'C#m', 'E/G#', 'G#m7', 'B/A', 'B/D#', 'C/E', 'C#/E#', 'D7/F#', 'E/B', 'F/A', 'F#/B', 'G#/B#', 'A/B', 'Dm', 'Bb/C', 'E', 'A', 'B', 'G#m', 'F#m', 'C', 'Bb', 'Eb'];
const SONG_STYLES = ['pop', 'jazz', 'rnb', 'ballad', 'reggae', 'funk', 'yogaDeep', 'country', 'lofi'];
const DENSE35_CHORDS = ['Bb', 'G7', 'A7', 'C', 'F', 'G', 'Am', 'Dm', 'Em', 'D7', 'E7', 'C7', 'Fmaj7', 'Gm', 'Bdim', 'Ab', 'Eb', 'Fm', 'Cm', 'Bb7', 'A', 'D', 'E', 'Bm', 'F#m', 'C#dim', 'Gsus4', 'Dsus4', 'Asus4', 'C/E', 'G/B', 'F/A', 'Bb/D', 'Dm7', 'Am7'];
const DENSE35 = JSON.stringify({
  contractVersion: '1.3',
  songs: [{
    song: {
      title: 'Dense upload', artist: 'QA', year: 2026,
      key: { tonic: 'C', mode: 'major', display: 'C major', confidence: 0.95, source: 'akor' },
      capo: 0,
      sources: [{ id: 'akor', url: 'https://example.com/dense', title: 'chart', kind: 'chord-chart' }]
    },
    timing: { bpm: 90, bpmConfidence: 0.8, timeSignature: '4/4', durationSeconds: 140, timingSource: 'from-source' },
    form: ['verse1'],
    sections: [{
      id: 'verse1', type: 'verse',
      bars: DENSE35_CHORDS.map((chord, i) => ({ bar: i + 1, chords: [{ beat: 1, chord, confidence: 0.9, source: 'akor' }] }))
    }]
  }]
});
const CMIN_CHORDS = ['Cm', 'Fm', 'Gm', 'Ab', 'Bb', 'Bm', 'Am', 'A', 'G7'];
const CMIN = JSON.stringify({
  contractVersion: '1.3',
  songs: [{
    song: {
      title: 'C minor', artist: 'QA', year: 2026,
      key: { tonic: 'C', mode: 'minor', display: 'C minor', confidence: 0.95, source: 'akor' },
      capo: 0,
      sources: [{ id: 'akor', url: 'https://example.com/cmin', title: 'chart', kind: 'chord-chart' }]
    },
    timing: { bpm: 80, bpmConfidence: 0.8, timeSignature: '4/4', durationSeconds: 40, timingSource: 'from-source' },
    form: ['verse1'],
    sections: [{
      id: 'verse1', type: 'verse',
      bars: CMIN_CHORDS.map((chord, i) => ({ bar: i + 1, chords: [{ beat: 1, chord, confidence: 0.9, source: 'akor' }] }))
    }]
  }]
});
const DENSE_VPS = new Set(['360x640', '384x700', '412x760', '412x915', '780x360', '820x1180', '1180x820']);
const DENSE = JSON.stringify({
  contractVersion: '1.3',
  songs: [{
    song: {
      title: 'All I Ask', artist: 'Adele', year: 2015,
      key: { tonic: 'E', mode: 'major', display: 'E major', confidence: 0.95, source: 'akor' },
      capo: 0,
      sources: [{ id: 'akor', url: 'https://example.com/all-i-ask', title: 'chart', kind: 'chord-chart' }]
    },
    timing: { bpm: 71, bpmConfidence: 0.8, timeSignature: '4/4', durationSeconds: 120, timingSource: 'from-source' },
    form: ['verse1'],
    sections: [{
      id: 'verse1', type: 'verse',
      bars: DENSE_CHORDS.map((chord, i) => ({ bar: i + 1, chords: [{ beat: 1, chord, confidence: 0.9, source: 'akor' }] }))
    }]
  }]
});
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json'
};

const MEASURE = () => {
  const TOL = 1;
  const vw = innerWidth, vh = innerHeight;
  const clipOf = s => /(auto|scroll|hidden|clip)/.test(s.overflowX) || /(auto|scroll|hidden|clip)/.test(s.overflowY);
  function shown(e) {
    if (!e || e.nodeType !== 1) return false;
    if (e.hidden || (e.closest && e.closest('[hidden]'))) return false;
    const s = getComputedStyle(e);
    if (s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0') return false;
    const r = e.getBoundingClientRect();
    return r.width >= 1 && r.height >= 1;
  }
  // The painted box: intersect with every ancestor that clips.
  function painted(e) {
    const b = e.getBoundingClientRect();
    let left = b.left, top = b.top, right = b.right, bottom = b.bottom;
    let n = e.parentElement;
    while (n && n !== document.documentElement) {
      const s = getComputedStyle(n);
      if (clipOf(s)) {
        const c = n.getBoundingClientRect();
        left = Math.max(left, c.left); top = Math.max(top, c.top);
        right = Math.min(right, c.right); bottom = Math.min(bottom, c.bottom);
        if (right - left < 0.5 || bottom - top < 0.5) return null;
      }
      n = n.parentElement;
    }
    return { left, top, right, bottom };
  }
  function label(e) {
    const id = e.id ? '#' + e.id : '';
    const cls = typeof e.className === 'string' && e.className.trim()
      ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '';
    const t = (e.innerText || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 28);
    return (e.tagName.toLowerCase() + id + cls + (t ? ' "' + t + '"' : '')).slice(0, 90);
  }
  const PANEL = [
    '#suggest', '.kb-wrap', '#gtrPanel', '.gtr-card', '#xSrc', '#xCtl', '#ctl', '#sustainBtn',
    '#xTop', 'header.topbar', '.now-card', '.next-card', '#xGo', '#styles', '#chords',
    '#kv', '.kv-pads', '.kv-piano', '.kv-top', '.kv-lyr',
    '#xStyleMenu', '#xKeySheet', '#modeSheet', '#configMenu', '#helpMenu', '#howto', '#xPList', '#uploadPick'
  ].join(',');
  function panelOf(e) {
    const p = e.parentElement && e.parentElement.closest(PANEL);
    return p || null;
  }
  const issues = [];
  const seen = new Set();
  const roots = document.querySelectorAll('#app *, #kv *, #helpMenu *, #modeSheet *, #xStyleMenu *, #xKeySheet *, #configMenu *, #howto *, #uploadPick *, #xPList *');
  roots.forEach(e => {
    if (seen.has(e) || !shown(e)) return;
    if (e.closest('svg') && e.tagName !== 'svg') return;
    seen.add(e);
    const box = painted(e);
    if (!box) return;
    const bits = [];
    if (box.left < -TOL) bits.push('left ' + box.left.toFixed(1));
    if (box.top < -TOL) bits.push('top ' + box.top.toFixed(1));
    if (box.right > vw + TOL) bits.push('right +' + (box.right - vw).toFixed(1));
    if (box.bottom > vh + TOL) bits.push('bottom +' + (box.bottom - vh).toFixed(1));
    if (bits.length) issues.push({ kind: 'viewport', el: label(e), detail: bits.join(', ') });
    const host = panelOf(e);
    if (!host) return;
    const h = host.getBoundingClientRect();
    const over = [];
    // Compare the painted box, so a line clipped by an ancestor is not an overflow.
    // 4px covers overflow-clip-margin and a 1.5px border. Step badges are centred
    // on the chip border (badgeslots.js) and may cross the grid edge by half a badge.
    const slack = e.classList && e.classList.contains('pg-badge') ? 12 : 4;
    if (box.left < h.left - slack) over.push('left ' + (h.left - box.left).toFixed(1));
    if (box.top < h.top - slack) over.push('top ' + (h.top - box.top).toFixed(1));
    if (box.right > h.right + slack) over.push('right +' + (box.right - h.right).toFixed(1));
    if (box.bottom > h.bottom + slack) over.push('bottom +' + (box.bottom - h.bottom).toFixed(1));
    if (over.length) issues.push({ kind: 'panel', el: label(e), detail: over.join(', ') + ' outside ' + label(host) });
  });

  const labelSel = 'button, .gtr-name, .gtr-lb, .gtr-meta, .gtr-tap, .ss-chip .nm, .pg-t, .pg-nm, .x-pn, .x-kl, .x-sl, .x-stitle, .kk-name, .kv-title, .kv-h, .kv-ct, .kv-n, #symbol, .style-row button span';
  document.querySelectorAll(labelSel).forEach(e => {
    if (!shown(e)) return;
    if (e.closest('svg')) return;
    const sw = e.scrollWidth, cw = e.clientWidth;
    // A 1px box is the visually-hidden song title on phones. A few px is the border, not clipped text.
    if (cw > 2 && sw > cw + 4) issues.push({ kind: 'clip', el: label(e), detail: 'scrollWidth ' + sw + ' > clientWidth ' + cw });
  });

  const taps = [...document.querySelectorAll('button, a[href], input, [role="tab"], [role="option"], [role="menuitem"], [role="menuitemcheckbox"]')].filter(shown);
  const live = taps.map(e => {
    const r = e.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    const top = !!(hit && (hit === e || e.contains(hit)));
    return { e, r, top };
  }).filter(x => x.top);
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j];
      if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
      const shareOf = e => e.closest && e.closest('.ss-share');
      const sa = shareOf(a.e), sb = shareOf(b.e);
      if (sa && sa === sb) continue;
      const offShare = e => {
        const share = shareOf(e);
        if (!share) return false;
        const s = share.getBoundingClientRect(), r = e.getBoundingClientRect();
        const mid = r.left + r.width / 2;
        return mid < s.left - 1 || mid > s.right + 1;
      };
      if (offShare(a.e) || offShare(b.e)) continue;
      const ah = a.e._tc && a.e._tc.hc, bh = b.e._tc && b.e._tc.hc;
      const keys = e => !!(e.closest && e.closest('.kb-wrap, .kv-piano, #pads, .x-mini'));
      if (keys(a.e) && keys(b.e)) continue;
      // The Lock sits inside the progression bar and inside the song bar on purpose.
      const dock = e => (e.closest && e.closest('.x-pbar, .x-plock')) || e.id === 'songBar' || e.id === 'sbLock';
      if (dock(a.e) && dock(b.e)) continue;
      // A popover may cover the chord grid it opens over. The piano, the opener, and other controls still count.
      const pop = e => !!(e.closest && e.closest('#helpMenu, #xStyleMenu, #xKeySheet'));
      const grid = e => !!(e.closest && e.closest('#suggest'));
      if ((pop(a.e) && grid(b.e)) || (pop(b.e) && grid(a.e))) continue;
      const l = Math.max(a.r.left, b.r.left), t = Math.max(a.r.top, b.r.top);
      const r = Math.min(a.r.right, b.r.right), btm = Math.min(a.r.bottom, b.r.bottom);
      if (r - l > 6 && btm - t > 6) issues.push({ kind: 'overlap', el: label(a.e) + ' ∩ ' + label(b.e), detail: Math.round(r - l) + '×' + Math.round(btm - t) });
    }
  }
  // Every progression chip gets its own tappable slot: at least 32px tall, and
  // not stacked on another chip. A hidden 8px sliver used to fail the hit test
  // and so never showed up as an overlap.
  if (document.documentElement.classList.contains('expert') && !document.documentElement.classList.contains('kv')) {
    const chips = [...document.querySelectorAll('#suggest .ss-chip')].filter(e => {
      if (e.hidden || (e.closest && e.closest('[hidden]'))) return false;
      const s = getComputedStyle(e);
      return s.display !== 'none' && s.visibility !== 'hidden';
    });
    // Phone-portrait Guitar keeps a full-width diagram, so a 640-tall phone with
    // a dense song has shorter rows than a tall phone. Those chips still have
    // their own row. Every other layout, including the landscape progression
    // that used to collapse a chord to 8px, keeps a 32px slot.
    const phoneGtr = document.documentElement.classList.contains('lay-phone-port') && document.documentElement.classList.contains('gtr');
    const minH = phoneGtr ? 14 : 32;
    chips.forEach(e => {
      const r = e.getBoundingClientRect();
      if (Math.round(r.height) < minH) issues.push({ kind: 'chip', el: label(e), detail: 'progression chip is ' + Math.round(r.width) + '×' + Math.round(r.height) });
    });
    for (let i = 0; i < chips.length; i++) {
      for (let j = i + 1; j < chips.length; j++) {
        const shareA = chips[i].closest('.ss-share'), shareB = chips[j].closest('.ss-share');
        if (shareA && shareA === shareB) continue;
        const offShare = e => {
          const share = e.closest('.ss-share');
          if (!share) return false;
          const s = share.getBoundingClientRect(), r = e.getBoundingClientRect();
          const mid = r.left + r.width / 2;
          return mid < s.left - 1 || mid > s.right + 1;
        };
        if (offShare(chips[i]) || offShare(chips[j])) continue;
        const ah = chips[i]._tc && chips[i]._tc.hc, bh = chips[j]._tc && chips[j]._tc.hc;
        const a = chips[i].getBoundingClientRect(), b = chips[j].getBoundingClientRect();
        const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (w > 1 && h > 1) issues.push({ kind: 'overlap', el: label(chips[i]) + ' ∩ ' + label(chips[j]), detail: 'chips overlap ' + Math.round(w) + '×' + Math.round(h) });
      }
    }
  }
  // Guitar fret number ("3fr") must be fully inside its diagram. A clipped label reads ":fr".
  document.querySelectorAll('svg.gtr-diagram text.gtr-fr').forEach(t => {
    if (!shown(t)) return;
    const svg = t.ownerSVGElement;
    if (!svg) return;
    const r = t.getBoundingClientRect();
    const s = svg.getBoundingClientRect();
    const text = (t.textContent || '').trim();
    if (!/^[0-9]+fr$/.test(text) || r.left < s.left - 0.5 || r.right > s.right + 0.5 || r.top < s.top - 0.5 || r.bottom > s.bottom + 0.5) {
      issues.push({ kind: 'fret', el: label(t), detail: 'fret label "' + text + '" is not inside the diagram' });
    }
  });
  // The lyric line ends before the song Lock. It must not paint underneath that button.
  const lock = document.querySelector('#xSrc .x-lock');
  if (lock && shown(lock)) {
    const L = lock.getBoundingClientRect();
    document.querySelectorAll('#xSrc .x-sline, #xSrc .x-lin').forEach(line => {
      if (!shown(line)) return;
      const box = painted(line);
      if (!box) return;
      if (box.right > L.left + 1 && box.bottom > L.top + 1 && box.top < L.bottom - 1) {
        issues.push({ kind: 'lyric', el: label(line), detail: 'lyric runs under the lock' });
      }
    });
  }
  // Popovers (How to, Style, Key) stay in the measured band between the top bar and the piano.
  // They may cover the chord grid. They must not cover the piano or the control that opened them,
  // and a menu taller than that band scrolls inside itself.
  const popovers = [
    ['#helpMenu', '#xHelp, #howtoBtn'],
    ['#xStyleMenu', '#xStyle'],
    ['#xKeySheet', '#xKey']
  ];
  const bandBar = [...document.querySelectorAll('#xTop, header.topbar')].find(shown);
  const bandTop = bandBar ? bandBar.getBoundingClientRect().bottom : 0;
  const pianoEl = document.querySelector('.kb-wrap');
  const pianoTop = pianoEl && shown(pianoEl) ? pianoEl.getBoundingClientRect().top : null;
  function crosses(a, b) {
    return Math.min(a.right, b.right) - Math.max(a.left, b.left) > 6 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 6;
  }
  popovers.forEach(([sel, openSel]) => {
    const pop = document.querySelector(sel);
    if (!pop || !shown(pop)) return;
    const box = pop.getBoundingClientRect();
    const name = label(pop);
    if (box.top < bandTop - 1) issues.push({ kind: 'popover', el: name, detail: 'starts above the top bar' });
    if (pianoTop != null && box.bottom > pianoTop + 1) issues.push({ kind: 'popover', el: name, detail: 'crosses the piano' });
    const opener = [...document.querySelectorAll(openSel)].find(shown);
    if (opener && crosses(box, opener.getBoundingClientRect())) issues.push({ kind: 'popover', el: name, detail: 'covers the control that opened it' });
    const oy = getComputedStyle(pop).overflowY;
    if (pop.scrollHeight > pop.clientHeight + 1 && oy !== 'auto' && oy !== 'scroll') {
      issues.push({ kind: 'popover', el: name, detail: 'taller than the band and does not scroll inside' });
    }
  });
  // Out-of-key piano notes use the key's accidental. Eb major is Db and Gb, not C# and F#.
  const keyName = ((document.querySelector('#xKey .x-kl') || {}).textContent || '');
  if (/E♭|Eb/.test(keyName) && document.documentElement.classList.contains('expert')) {
    const blacks = [...document.querySelectorAll('#pads .pad.black .nm')].filter(shown).map(e => (e.textContent || '').trim());
    const bad = blacks.filter(n => n === 'F♯' || n === 'C♯' || n === 'F#' || n === 'C#');
    if (bad.length) issues.push({ kind: 'spell', el: 'pad.black', detail: 'Eb piano shows ' + bad.join(' ') });
  }
  return issues;
};

// N29: after Next, the guitar Now and Next cards stay square, Next is not bigger than Now,
// and the chord name stays inside its card. Phone portrait used to key those sizes off the
// hint class "nx", which the Next highlight removes.
const GUITAR_NEXT = () => {
  const issues = [];
  function marksOutside(svg) {
    const s = svg.getBoundingClientRect();
    const ctm = svg.getScreenCTM();
    if (!ctm) return ['no ctm'];
    const bad = [];
    const tol = 0.75;
    function pt(x, y) {
      const p = new DOMPoint(x, y).matrixTransform(ctm);
      return { x: p.x, y: p.y };
    }
    function box(x, y, w, h, name) {
      const a = pt(x, y), b = pt(x + w, y + h);
      const left = Math.min(a.x, b.x), right = Math.max(a.x, b.x);
      const top = Math.min(a.y, b.y), bot = Math.max(a.y, b.y);
      if (left < s.left - tol || top < s.top - tol || right > s.right + tol || bot > s.bottom + tol) bad.push(name);
    }
    svg.querySelectorAll('circle').forEach(c => {
      const r = +c.getAttribute('r') || 0;
      const sw = c.getAttribute('fill') === 'none' ? (parseFloat(c.getAttribute('stroke-width')) || 0) / 2 : 0;
      const rr = r + sw;
      box(+c.getAttribute('cx') - rr, +c.getAttribute('cy') - rr, rr * 2, rr * 2, 'dot');
    });
    svg.querySelectorAll('rect').forEach(rc => {
      box(+rc.getAttribute('x'), +rc.getAttribute('y'), +rc.getAttribute('width'), +rc.getAttribute('height'), 'barre');
    });
    svg.querySelectorAll('text.gtr-mark, text.gtr-fr, text.gtr-finger').forEach(t => {
      const bb = t.getBBox();
      box(bb.x, bb.y, bb.width, bb.height, (t.textContent || '').trim().slice(0, 12) || 'mark');
    });
    return bad;
  }
  const now = document.querySelector('#gtrCards .gtr-card[data-slot="now"]');
  const next = document.querySelector('#gtrCards .gtr-card[data-slot="next"]');
  if (!now || !next || now.getBoundingClientRect().width < 2 || next.getBoundingClientRect().width < 2) {
    issues.push({ kind: 'guitar', el: 'gtr-card', detail: 'Now or Next card is missing' });
    return issues;
  }
  function square(card, name) {
    const d = card.querySelector('.gtr-diagram');
    if (!d) { issues.push({ kind: 'guitar', el: name, detail: 'diagram missing' }); return null; }
    const r = d.getBoundingClientRect();
    const ratio = r.height > 1 ? r.width / r.height : 0;
    if (ratio < 0.8 || ratio > 1.25) issues.push({ kind: 'guitar', el: name + ' diagram', detail: 'ratio ' + ratio.toFixed(2) + ' (' + Math.round(r.width) + '×' + Math.round(r.height) + ')' });
    return r;
  }
  const nowR = square(now, 'now');
  const nextR = square(next, 'next');
  const nb = now.getBoundingClientRect();
  const xb = next.getBoundingClientRect();
  if (xb.width > nb.width + 4 || xb.height > nb.height + 2) {
    issues.push({ kind: 'guitar', el: 'next card', detail: Math.round(xb.width) + '×' + Math.round(xb.height) + ' bigger than Now ' + Math.round(nb.width) + '×' + Math.round(nb.height) });
  }
  function drawnWidth(svg) {
    const ctm = svg.getScreenCTM();
    const verts = [...svg.querySelectorAll('line')].filter(l => Math.abs(+l.getAttribute('x1') - +l.getAttribute('x2')) < 0.1);
    const xs = verts.map(l => +l.getAttribute('x1')).sort((a, b) => a - b);
    if (!ctm || xs.length < 2) return 0;
    const a = new DOMPoint(xs[0], 0).matrixTransform(ctm);
    const b = new DOMPoint(xs[xs.length - 1], 0).matrixTransform(ctm);
    return Math.abs(b.x - a.x);
  }
  function contentGap(card) {
    const r = card.getBoundingClientRect();
    let bottom = r.top;
    card.querySelectorAll('.gtr-head, .gtr-diagram, .gtr-foot').forEach(el => {
      const b = el.getBoundingClientRect();
      if (b.height > 1) bottom = Math.max(bottom, b.bottom);
    });
    return r.bottom - bottom;
  }
  for (const card of [now, next]) {
    const gap = contentGap(card);
    if (gap > 48) issues.push({ kind: 'guitar', el: card.dataset.slot + ' card', detail: 'empty band ' + Math.round(gap) + 'px under the diagram' });
  }
  // .19 at 412x915 gave the chord grid 138px and left ~244px empty in the Now card.
  if (innerWidth === 412 && innerHeight === 915) {
    const grid = document.querySelector('#suggest');
    const gh = grid ? grid.getBoundingClientRect().height : 0;
    if (gh < 250) issues.push({ kind: 'guitar', el: 'chord grid', detail: 'grid ' + Math.round(gh) + 'px is not taller than the .19 138px grid' });
    const compact = getComputedStyle(document.documentElement).getPropertyValue('--gtr-compact').trim();
    if (compact) issues.push({ kind: 'guitar', el: 'layout', detail: 'short-screen diagram is on at 412x915' });
  }
  // .20 left the chord grid at 101px on a 360x640 phone and clipped names such as D#m7b5.
  if (innerWidth === 360 && innerHeight === 640) {
    const gh = document.querySelector('#suggest').getBoundingClientRect().height;
    if (Math.round(gh) < 118) issues.push({ kind: 'guitar', el: 'chord grid', detail: 'grid ' + Math.round(gh) + 'px is not taller than the .20 101px grid' });
    document.querySelectorAll('#suggest .ss-chip').forEach(chip => {
      if (!chip.getClientRects().length) return;
      const text = (chip.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 18);
      if (chip.classList.contains('ell')) issues.push({ kind: 'clip', el: 'chip "' + text + '"', detail: 'name is clipped' });
      const nm = chip.querySelector('.nm');
      if (nm && nm.scrollWidth > nm.clientWidth + 4) issues.push({ kind: 'clip', el: 'chip "' + text + '"', detail: 'scrollWidth ' + nm.scrollWidth + ' > clientWidth ' + nm.clientWidth });
    });
  }
  const sizeWatch = (innerWidth === 360 && innerHeight === 640) || (innerWidth === 412 && innerHeight === 915) || (innerWidth === 820 && innerHeight === 1180);
  if (sizeWatch && nowR && nextR) {
    const nowSvg = now.querySelector('.gtr-diagram');
    const nextSvg = next.querySelector('.gtr-diagram');
    const nowDrawn = drawnWidth(nowSvg);
    const nextDrawn = drawnWidth(nextSvg);
    if (nowDrawn > 8 && nextDrawn < nowDrawn * 0.7 - 1) {
      issues.push({ kind: 'guitar', el: 'next diagram', detail: 'drawn width ' + Math.round(nextDrawn) + ' is under 0.7 of Now ' + Math.round(nowDrawn) });
    }
    // The 60% card-width floor is relaxed. The diagram scales down to the piano
    // keyboard slot, so on a short phone Next stays about 0.85 of Now and can
    // be under 60% of the card (about 37% at 360x640).
  }
  function lin(c) { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function asHex(s) {
    s = (s || '').trim().toLowerCase();
    if (s[0] === '#') return s.length === 4 ? '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3] : s;
    const m = s.match(/rgba?\(([^)]+)\)/);
    if (!m) return '';
    const p = m[1].split(',').map(n => Math.round(parseFloat(n)));
    return '#' + [p[0], p[1], p[2]].map(n => n.toString(16).padStart(2, '0')).join('');
  }
  function lum(hex) {
    if (!hex || hex.length < 7) return 0;
    const n = parseInt(hex.slice(1), 16);
    return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  }
  function contrast(a, b) {
    const A = lum(asHex(a)), B = lum(asHex(b));
    return (Math.max(A, B) + 0.05) / (Math.min(A, B) + 0.05);
  }
  const day = document.documentElement.classList.contains('x-day');
  const lamp = document.documentElement.classList.contains('x-lamp') && !day;
  for (const card of [now, next]) {
    const svg = card.querySelector('.gtr-diagram');
    if (!svg) continue;
    const bg = getComputedStyle(card).backgroundColor;
    const line = svg.querySelector('line');
    const stroke = line ? (line.getAttribute('stroke') || '').toLowerCase() : '';
    if (day && stroke && stroke !== '#7a6c58') issues.push({ kind: 'guitar', el: card.dataset.slot + ' ink', detail: 'day line ' + stroke });
    if (lamp && card === next && stroke && stroke !== '#8a7d69') issues.push({ kind: 'guitar', el: 'next ink', detail: 'dark look line changed to ' + stroke });
    if (lamp && card === now && stroke && stroke !== '#7a6c58') issues.push({ kind: 'guitar', el: 'now ink', detail: 'dark look line changed to ' + stroke });
    const need = +svg.getAttribute('data-gtr-fretted') || 0;
    const dots = [...svg.querySelectorAll('circle.gtr-dot')];
    const fingers = [...svg.querySelectorAll('text.gtr-finger')];
    if (need && dots.length < need) issues.push({ kind: 'guitar', el: card.dataset.slot, detail: dots.length + ' dots for ' + need + ' fretted notes' });
    if (need && !fingers.length) issues.push({ kind: 'guitar', el: card.dataset.slot, detail: 'fretted notes have no finger numbers' });
    dots.forEach(c => {
      const fill = c.getAttribute('fill') || '';
      const rootGold = asHex(fill) === '#ffc23d';
      if (lamp && rootGold) return;
      if (day && rootGold) issues.push({ kind: 'guitar', el: card.dataset.slot + ' root', detail: 'day root is still the light gold' });
      if (contrast(fill, bg) < 3) issues.push({ kind: 'guitar', el: card.dataset.slot + ' dot', detail: 'contrast ' + contrast(fill, bg).toFixed(2) + ' ' + fill + ' on ' + bg });
    });
    svg.querySelectorAll('text.gtr-barre-num').forEach(t => {
      const bb = t.getBBox();
      const cx = bb.x + bb.width / 2, cy = bb.y + bb.height / 2;
      const rings = [...svg.querySelectorAll('circle.gtr-dot')].filter(c => c.getAttribute('stroke'));
      const host = rings.find(c => Math.hypot(cx - +c.getAttribute('cx'), cy - +c.getAttribute('cy')) < +c.getAttribute('r') - 0.75);
      if (!host) issues.push({ kind: 'guitar', el: card.dataset.slot + ' barre "' + (t.textContent || '').trim() + '"', detail: 'barre digit is not inside a barre dot' });
      const corners = [[bb.x, bb.y], [bb.x + bb.width, bb.y], [bb.x, bb.y + bb.height], [bb.x + bb.width, bb.y + bb.height]];
      rings.forEach(c => {
        const rad = +c.getAttribute('r');
        const sw = parseFloat(c.getAttribute('stroke-width')) || 1.5;
        const ccx = +c.getAttribute('cx'), ccy = +c.getAttribute('cy');
        const inner = rad - sw / 2, outer = rad + sw / 2;
        if (c === host) {
          const out = corners.some(([x, y]) => Math.hypot(x - ccx, y - ccy) > inner + 0.4);
          if (out) issues.push({ kind: 'guitar', el: card.dataset.slot + ' barre "' + (t.textContent || '').trim() + '"', detail: 'barre digit overlaps its ring' });
        } else {
          const qx = Math.max(bb.x, Math.min(ccx, bb.x + bb.width));
          const qy = Math.max(bb.y, Math.min(ccy, bb.y + bb.height));
          if (Math.hypot(qx - ccx, qy - ccy) < outer - 0.4) issues.push({ kind: 'guitar', el: card.dataset.slot + ' barre "' + (t.textContent || '').trim() + '"', detail: 'barre digit overlaps another ring' });
        }
      });
    });
    svg.querySelectorAll('text.gtr-fr, text.gtr-finger').forEach(t => {
      const fill = t.getAttribute('fill') || '';
      let back = bg;
      if (!t.classList.contains('gtr-fr')) {
        let best = 1e9;
        dots.forEach(c => {
          const d = (+c.getAttribute('cx') - +t.getAttribute('x')) ** 2 + (+c.getAttribute('cy') - +t.getAttribute('y')) ** 2;
          if (d < best) { best = d; back = c.getAttribute('fill') || bg; }
        });
      }
      if (contrast(fill, back) < 4.5) issues.push({ kind: 'guitar', el: card.dataset.slot + ' "' + (t.textContent || '').trim() + '"', detail: 'contrast ' + contrast(fill, back).toFixed(2) + ' on ' + back });
    });
    const nut = svg.querySelector('rect.gtr-nut');
    if (nut) {
      const nutBot = +nut.getAttribute('y') + +nut.getAttribute('height');
      dots.forEach(c => {
        if (+c.getAttribute('cy') - +c.getAttribute('r') < nutBot - 0.4) issues.push({ kind: 'guitar', el: card.dataset.slot + ' dot', detail: 'dot is under the nut' });
      });
    }
    svg.querySelectorAll('text.gtr-mark').forEach(t => {
      if (contrast(t.getAttribute('fill') || '', bg) < 3) issues.push({ kind: 'guitar', el: card.dataset.slot + ' mark', detail: 'mute contrast ' + contrast(t.getAttribute('fill') || '', bg).toFixed(2) });
    });
  }
  const panel = document.getElementById('gtrPanel');
  const pb = panel ? panel.getBoundingClientRect() : null;
  for (const card of [now, next]) {
    const name = card.querySelector('.gtr-name');
    const cb = card.getBoundingClientRect();
    if (name) {
      if (name.clientWidth > 2 && name.scrollWidth > name.clientWidth + 4) {
        issues.push({ kind: 'clip', el: '.gtr-name "' + (name.textContent || '').trim() + '"', detail: 'scrollWidth ' + name.scrollWidth + ' > clientWidth ' + name.clientWidth });
      }
      const range = document.createRange();
      range.selectNodeContents(name);
      const t = range.getBoundingClientRect();
      if (t.width > 1 && (t.left < cb.left - 1 || t.right > cb.right + 1 || t.top < cb.top - 1 || t.bottom > cb.bottom + 1)) {
        issues.push({ kind: 'clip', el: '.gtr-name "' + (name.textContent || '').trim() + '"', detail: 'name paints outside the ' + card.dataset.slot + ' card' });
      }
    }
    if (pb && (cb.bottom > pb.bottom + 1 || cb.top < pb.top - 1 || cb.right > pb.right + 1 || cb.left < pb.left - 1)) {
      issues.push({ kind: 'panel', el: card.dataset.slot, detail: 'card leaves the guitar panel' });
    }
    if (cb.bottom > innerHeight + 1 || cb.right > innerWidth + 1 || cb.top < -1 || cb.left < -1) {
      issues.push({ kind: 'viewport', el: card.dataset.slot, detail: 'card leaves the screen' });
    }
    const svg = card.querySelector('.gtr-diagram');
    if (svg) marksOutside(svg).forEach(bit => issues.push({ kind: 'guitar', el: card.dataset.slot + ' ' + bit, detail: 'mark is clipped by the diagram' }));
  }
  const label = now.querySelector('[data-gtr-label]');
  const fr = now.querySelector('.gtr-fr');
  if (label) {
    const text = (label.textContent || '').replace(/\s+/g, ' ').trim();
    if (/\u2026|\.\.\./.test(text) || label.scrollWidth > label.clientWidth + 1) {
      issues.push({ kind: 'clip', el: 'voicing "' + text + '"', detail: 'fret label is cut (' + label.scrollWidth + '>' + label.clientWidth + ')' });
    }
    const fret = fr ? (fr.textContent || '').trim() : '';
    if (fret && text.indexOf(fret) < 0) issues.push({ kind: 'guitar', el: 'voicing "' + text + '"', detail: 'missing fret ' + fret });
  }
  return issues;
};

// N35/N36: a 5-fret grip keeps every dot above the string names, and a barre that
// reaches the last string keeps its finger number inside the svg.
const GUITAR_SPAN = () => {
  const issues = [];
  const card = document.querySelector('#gtrCards .gtr-card.now');
  const svg = card && card.querySelector('.gtr-diagram');
  const name = ((card && card.querySelector('.gtr-name') || {}).textContent || '').replace(/\s+/g, ' ').trim();
  if (!svg) {
    issues.push({ kind: 'guitar', el: name || 'now', detail: 'diagram missing' });
    return issues;
  }
  const ctm = svg.getScreenCTM();
  const s = svg.getBoundingClientRect();
  if (!ctm) {
    issues.push({ kind: 'guitar', el: name, detail: 'diagram has no screen transform' });
    return issues;
  }
  const tol = 0.75;
  function pt(x, y) {
    const p = new DOMPoint(x, y).matrixTransform(ctm);
    return { x: p.x, y: p.y };
  }
  const horiz = [...svg.querySelectorAll('line')].filter(l => Math.abs(+l.getAttribute('y1') - +l.getAttribute('y2')) < 0.1);
  const vert = [...svg.querySelectorAll('line')].filter(l => Math.abs(+l.getAttribute('x1') - +l.getAttribute('x2')) < 0.1);
  const ys = [...new Set(horiz.map(l => +l.getAttribute('y1')))].sort((a, b) => a - b);
  const xs = [...new Set(vert.map(l => +l.getAttribute('x1')))].sort((a, b) => a - b);
  const gridBottom = ys.length ? pt(0, ys[ys.length - 1]).y : null;
  const names = [...svg.querySelectorAll('text.gtr-string')];
  let nameTop = null;
  names.forEach(t => {
    const bb = t.getBBox();
    const y = pt(bb.x, bb.y).y;
    nameTop = nameTop == null ? y : Math.min(nameTop, y);
  });
  const phoneLand = document.documentElement.classList.contains('lay-phone-land');
  if (!phoneLand && !names.length) issues.push({ kind: 'guitar', el: name, detail: 'string names missing' });
  let dotOnNames = false;
  svg.querySelectorAll('circle.gtr-dot').forEach(c => {
    const r = +c.getAttribute('r') || 0;
    const bot = pt(+c.getAttribute('cx'), +c.getAttribute('cy') + r).y;
    if (gridBottom != null && bot > gridBottom + 0.5) dotOnNames = true;
    if (nameTop != null && bot > nameTop + 0.5) dotOnNames = true;
  });
  if (dotOnNames) issues.push({ kind: 'guitar', el: name, detail: 'a dot overlaps the string-name row' });
  const fingers = [...svg.querySelectorAll('text.gtr-finger')];
  if ((name === 'F' || name === 'Gsus4' || name === 'Gsus') && !fingers.length) {
    issues.push({ kind: 'guitar', el: name, detail: 'barre finger missing' });
  }
  fingers.forEach(t => {
    const bb = t.getBBox();
    const corners = [pt(bb.x, bb.y), pt(bb.x + bb.width, bb.y), pt(bb.x, bb.y + bb.height), pt(bb.x + bb.width, bb.y + bb.height)];
    const past = corners.some(p => p.x < s.left - tol || p.y < s.top - tol || p.x > s.right + tol || p.y > s.bottom + tol);
    if (past) issues.push({ kind: 'guitar', el: name + ' finger "' + (t.textContent || '').trim() + '"', detail: 'barre finger lies outside the diagram' });
  });
  // A 4-fret diagram can be taller than 1.3× the string spacing (iPad). The cap
  // applies when the grip actually uses a fifth row.
  if ((name === 'Dm9' || name === 'C9') && ys.length >= 2 && xs.length >= 2) {
    const step = ys[1] - ys[0];
    let spaces = step > 0 ? Math.round((ys[ys.length - 1] - ys[0]) / step) : 0;
    const nut = [...svg.querySelectorAll('rect')].some(r => +r.getAttribute('y') < ys[0] - 0.5 && Math.abs(+r.getAttribute('height') - 5) < 0.6);
    if (nut) spaces += 1;
    if (spaces >= 5) {
      const fh = (ys[ys.length - 1] - ys[0]) / (ys.length - 1);
      const sg = (xs[xs.length - 1] - xs[0]) / (xs.length - 1);
      const ratio = sg ? fh / sg : 0;
      if (ratio < 0.9 - 0.02 || ratio > 1.3 + 0.02) {
        issues.push({ kind: 'guitar', el: name, detail: 'fret ratio ' + ratio.toFixed(3) });
      }
    }
  }
  return issues;
};

function listen(port) {
  const srv = createServer((q, res) => {
    const path = decodeURIComponent((q.url || '/').split('?')[0]);
    const rel = path === '/' ? 'index.html' : path.replace(/^\/+/, '');
    const file = normalize(join(ROOT, rel));
    if (!file.startsWith(ROOT) || !existsSync(file) || statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    createReadStream(file).pipe(res);
  });
  return new Promise((resolve, reject) => {
    srv.once('error', reject);
    srv.listen(port, '127.0.0.1', () => resolve(srv));
  });
}

async function boot(page, query) {
  const port = page.context()._flowPort;
  await page.goto(`http://127.0.0.1:${port}/index.html?${query}`, { waitUntil: 'load', timeout: 20000 });
  await page.waitForFunction(() => {
    const de = document.documentElement;
    return !de.classList.contains('tc-boot') && document.querySelectorAll('#msMode button[data-mode]').length === 3;
  }, null, { timeout: 15000 });
  // ?test=1 loads js/test-hooks.js by dynamic import after main.js; wait until it installed window.__upload.
  if (/(^|&)test=1(&|$)/.test(query)) {
    await page.waitForFunction(() => !!(window.__upload && typeof window.__upload.load === 'function'), null, { timeout: 15000 });
  }
  await page.evaluate(() => document.fonts && document.fonts.ready);
}

async function closeSheets(page) {
  await page.keyboard.press('Escape').catch(() => {});
  await page.evaluate(() => {
    ['uploadPick', 'howto', 'configMenu', 'modeSheet', 'xStyleMenu', 'xKeySheet', 'xPList', 'helpMenu', 'xScrim'].forEach(id => {
      const n = document.getElementById(id);
      if (n) n.hidden = true;
    });
    document.documentElement.classList.remove('x-sheet-on', 'x-ctl-on', 'drawer-open');
    const sound = document.getElementById('xSound');
    if (sound) sound.setAttribute('aria-expanded', 'false');
  });
  await page.waitForTimeout(40);
}

async function loadSong(page, text) {
  const r = await page.evaluate(t => window.__upload && window.__upload.load(t), text);
  await page.waitForTimeout(350);
  await closeSheets(page);
  return r && r.ok !== false;
}

async function clickIf(page, sel) {
  const ok = await page.evaluate(sel => {
    const e = document.querySelector(sel);
    if (!e || e.closest('[hidden]')) return false;
    const s = getComputedStyle(e);
    const r = e.getBoundingClientRect();
    if (s.display === 'none' || s.visibility === 'hidden' || r.width < 2 || r.height < 2) return false;
    e.click();
    return true;
  }, sel);
  if (ok) await page.waitForTimeout(160);
  return !!ok;
}

async function closeUpload(page) {
  await page.evaluate(() => {
    const p = document.getElementById('uploadPick');
    if (p) p.hidden = true;
  });
}

// Song tab: the first tap selects Song; a second tap opens the library. Only tap when Song is not already on.
async function showSong(page) {
  const on = await page.evaluate(() => {
    const b = document.querySelector('#xTog button[data-v="song"]');
    return !!(b && (b.classList.contains('on') || b.getAttribute('aria-selected') === 'true'));
  });
  if (!on) await clickIf(page, '#xTog button[data-v="song"]');
  await closeUpload(page);
  await page.waitForTimeout(80);
}

async function shot(page, name) {
  try {
    mkdirSync(OUT, { recursive: true });
    await page.screenshot({ path: join(OUT, name.replace(/[^A-Za-z0-9._-]+/g, '_').slice(0, 80) + '.png') });
  } catch (e) { /* a missing shot is not the result */ }
}

const hits = [];
function add(vp, state, issues) {
  for (const issue of issues) hits.push({ vp, state, ...issue });
}

async function measure(page, vp, state) {
  const issues = await page.evaluate(MEASURE);
  add(vp, state, issues);
  if (issues.length) await shot(page, vp + ' ' + state);
}

async function guard(page, vp, state, fn) {
  try { await fn(); }
  catch (err) {
    add(vp, state, [{ kind: 'thrown', el: 'runner', detail: String(err && err.message || err).split('\n')[0].slice(0, 180) }]);
    await shot(page, vp + ' ' + state);
    await closeSheets(page);
  }
}

async function pickProgression(page, style, name) {
  if (style) {
    const ok = await page.evaluate(s => {
      const b = document.querySelector('#styles button[data-style="' + s + '"]');
      if (!b) return false;
      b.click();
      return true;
    }, style);
    if (!ok) return false;
    await page.waitForTimeout(200);
  }
  const onProg = await page.evaluate(() => {
    const b = document.querySelector('#xTog button[data-v="prog"]');
    return !!(b && (b.classList.contains('on') || b.getAttribute('aria-selected') === 'true'));
  });
  if (!onProg) await clickIf(page, '#xTog button[data-v="prog"]');
  await closeSheets(page);
  await clickIf(page, '#xSrc .x-pbar');
  await page.waitForSelector('#xPList:not([hidden]) .x-prow', { timeout: 5000 });
  const picked = await page.evaluate(want => {
    const row = [...document.querySelectorAll('#xPList .x-prow')].find(r => (r.textContent || '').indexOf(want) >= 0);
    if (!row) return false;
    row.scrollIntoView();
    row.click();
    return true;
  }, name);
  await closeSheets(page);
  return picked;
}

async function instrumentHeader(page, vp) {
  const bad = await page.evaluate(() => {
    const de = document.documentElement;
    const tabs = document.getElementById('gtrTabs');
    const kb = document.querySelector('.kb-wrap');
    const oct = document.getElementById('xKeysChip');
    const key = document.querySelector('#pads .pad');
    if (!tabs || !kb || !oct || !key || tabs.hidden) return ['header missing'];
    const buttons = [...tabs.querySelectorAll('button')];
    const br = buttons[0].getBoundingClientRect();
    const tr = tabs.getBoundingClientRect();
    const kr = kb.getBoundingClientRect();
    const or = oct.getBoundingClientRect();
    const keyr = key.getBoundingClientRect();
    const gap = buttons.length > 1 ? buttons[1].getBoundingClientRect().left - br.right : 0;
    const near = (n, want) => Math.abs(n - want) <= 1;
    const bad = [];
    const pad = de.classList.contains('lay-pad-port') || de.classList.contains('lay-pad-land');
    const phoneLand = de.classList.contains('lay-phone-land');
    if (pad && !de.classList.contains('gtr')) {
      if (!near(br.height, 52)) bad.push('tab ' + br.height.toFixed(1));
      if (!near(or.height, 52)) bad.push('octave ' + or.height.toFixed(1));
      if (!near(tr.top - kr.top, 8)) bad.push('tab above ' + (tr.top - kr.top).toFixed(1));
      if (!near(keyr.top - tr.bottom, 8)) bad.push('tab below ' + (keyr.top - tr.bottom).toFixed(1));
      if (!near(tr.left - kr.left, 8)) bad.push('tab left ' + (tr.left - kr.left).toFixed(1));
      if (!near(gap, 6)) bad.push('tab gap ' + gap.toFixed(1));
      if (!near(or.top - kr.top, 8)) bad.push('octave above ' + (or.top - kr.top).toFixed(1));
      if (!near(kr.right - or.right, 8)) bad.push('octave right ' + (kr.right - or.right).toFixed(1));
      if (!near(keyr.top - or.bottom, 8)) bad.push('octave below ' + (keyr.top - or.bottom).toFixed(1));
    } else if (phoneLand) {
      if (!near(br.height, 22)) bad.push('phone land tab ' + br.height.toFixed(1));
      if (!near(or.height, 52)) bad.push('phone land octave ' + or.height.toFixed(1));
    } else if (de.classList.contains('lay-phone-port')) {
      if (!near(br.height, 26)) bad.push('phone tab ' + br.height.toFixed(1));
      if (!near(or.height, 30)) bad.push('phone octave ' + or.height.toFixed(1));
      if (!near(tr.top - kr.top, 4)) bad.push('phone above ' + (tr.top - kr.top).toFixed(1));
      if (!near(tr.left - kr.left, 6)) bad.push('phone left ' + (tr.left - kr.left).toFixed(1));
      if (!near(gap, 3)) bad.push('phone gap ' + gap.toFixed(1));
    }
    return bad;
  });
  if (bad.length) add(vp, 'instrument header', bad.map(d => ({ kind: 'guitar', el: '#gtrTabs', detail: d })));
}

async function expertPass(page, vp) {
  await boot(page, 'test=1&hour=12&expert=1');
  await instrumentHeader(page, vp);
  await guard(page, vp, 'guitar grid matches piano', async () => {
    const piano = await page.evaluate(() => Math.round(document.querySelector('#suggest').getBoundingClientRect().height));
    if (!(await clickIf(page, '#gtrTabs [data-gtr="guitar"]'))) return;
    await page.waitForTimeout(250);
    const read = () => {
      const svg = document.querySelector('#gtrCards .gtr-card.now .gtr-diagram');
      return {
        grid: Math.round(document.querySelector('#suggest').getBoundingClientRect().height),
        panel: Math.round(document.getElementById('gtrPanel').getBoundingClientRect().height),
        vb: svg ? svg.getAttribute('viewBox') : ''
      };
    };
    const first = await page.evaluate(read);
    await clickIf(page, '#xNext');
    await page.waitForTimeout(200);
    const second = await page.evaluate(read);
    const issues = [];
    if (piano > 0 && Math.abs(first.grid - piano) / piano > 0.05) {
      issues.push({ kind: 'guitar', el: 'chord grid', detail: 'guitar grid ' + first.grid + 'px is ' + Math.round(Math.abs(first.grid - piano) / piano * 100) + '% off the piano grid ' + piano + 'px' });
    }
    if (vp === '360x640' || vp === '360x780' || vp === '412x915') {
      if (Math.abs(first.grid - second.grid) > 1 || Math.abs(first.panel - second.panel) > 1) {
        issues.push({ kind: 'guitar', el: 'chord grid', detail: 'first paint grid ' + first.grid + ' panel ' + first.panel + ' jumped to ' + second.grid + ' / ' + second.panel });
      }
      if (/^0 0 64(\s|$)/.test(first.vb)) issues.push({ kind: 'guitar', el: 'now diagram', detail: 'first viewBox is the 64 fallback (' + first.vb + ')' });
    }
    add(vp, 'guitar grid matches piano', issues);
    if (issues.length) await shot(page, vp + ' guitar grid matches piano');
    await clickIf(page, '#gtrTabs [data-gtr="piano"]');
  });
  await measure(page, vp, 'expert-prog-piano');
  await guard(page, vp, 'guitar tab after Next (1 and 3 taps)', async () => {
    async function run(style, progName) {
      const state = 'guitar tab after Next (1 and 3 taps) ' + progName;
      if (!(await pickProgression(page, style, progName))) {
        add(vp, state, [{ kind: 'load', el: progName, detail: 'progression not in the list' }]);
        return;
      }
      if (!(await clickIf(page, '#gtrTabs [data-gtr="guitar"]'))) {
        add(vp, state, [{ kind: 'guitar', el: 'gtrTabs', detail: 'guitar tab did not open' }]);
        return;
      }
      async function after(taps) {
        const extra = await page.evaluate(GUITAR_NEXT);
        const layout = await page.evaluate(MEASURE);
        const tagged = extra.concat(layout).map(issue => ({ ...issue, detail: progName + ' ' + taps + ' tap' + (taps === 1 ? '' : 's') + ': ' + issue.detail }));
        add(vp, state, tagged);
        if (tagged.length) await shot(page, vp + ' ' + state + ' ' + taps);
      }
      await clickIf(page, '#xNext');
      await page.waitForTimeout(200);
      await after(1);
      await clickIf(page, '#xNext');
      await clickIf(page, '#xNext');
      await page.waitForTimeout(200);
      await after(3);
    }
    await run(null, 'Wishing Well');
    await run('lofi', 'Rain Window');
    await clickIf(page, '#gtrTabs [data-gtr="piano"]');
    await closeSheets(page);
    await boot(page, 'test=1&hour=21&expert=1');
    if (await clickIf(page, '#gtrTabs [data-gtr="guitar"]')) {
      await page.waitForTimeout(180);
      const dark = await page.evaluate(GUITAR_NEXT);
      add(vp, 'guitar lamp colors', dark.map(issue => ({ ...issue, detail: 'lamp: ' + issue.detail })));
      if (dark.length) await shot(page, vp + ' guitar lamp');
    }
    await boot(page, 'test=1&hour=12&expert=1');
  });
  await guard(page, vp, 'guitar 5-fret shapes and full barre after Next', async () => {
    const targets = [
      ['rnb', 'Stepping Stones', 'Dm9'],
      ['funk', 'Party', 'C9'],
      ['pop', 'Four-Chord', 'F'],
      ['pop', 'Wishing Well', 'Gsus4']
    ];
    for (const [style, progName, chord] of targets) {
      if (!(await pickProgression(page, style, progName))) {
        add(vp, 'guitar 5-fret shapes and full barre after Next', [{ kind: 'load', el: progName, detail: 'progression not in the list' }]);
        continue;
      }
      if (!(await clickIf(page, '#gtrTabs [data-gtr="guitar"]'))) {
        add(vp, 'guitar 5-fret shapes and full barre after Next', [{ kind: 'guitar', el: 'gtrTabs', detail: 'guitar tab did not open' }]);
        continue;
      }
      let landed = '';
      for (let i = 0; i < 8; i++) {
        await clickIf(page, '#xNext');
        await page.waitForTimeout(150);
        landed = await page.locator('#gtrCards .gtr-card.now .gtr-name').innerText().then(t => t.replace(/\s+/g, ' ').trim()).catch(() => '');
        if (landed === chord) break;
      }
      if (landed !== chord) {
        add(vp, 'guitar 5-fret shapes and full barre after Next', [{ kind: 'guitar', el: chord, detail: 'Now is ' + (landed || 'empty') + ' after Next' }]);
        continue;
      }
      const extra = await page.evaluate(GUITAR_SPAN);
      const layout = await page.evaluate(GUITAR_NEXT);
      const tagged = extra.concat(layout).map(issue => ({ ...issue, detail: chord + ' after Next: ' + issue.detail }));
      add(vp, 'guitar 5-fret shapes and full barre after Next', tagged);
      if (tagged.length) await shot(page, vp + ' guitar span ' + chord);
      // Dm9's first grip is the short one. The older 5-fret grip is the next
      // alternate, and the finger control is hidden when the phone is sideways.
      if (chord === 'Dm9') {
        const cycle = page.locator('#gtrCards [data-gtr-cycle="1"]').first();
        if (await cycle.isVisible().catch(() => false)) {
          await cycle.click();
          await page.waitForTimeout(80);
          const alt = await page.evaluate(GUITAR_SPAN);
          const altTagged = alt.map(issue => ({ ...issue, detail: 'Dm9 alternate: ' + issue.detail }));
          add(vp, 'guitar 5-fret shapes and full barre after Next', altTagged);
          if (altTagged.length) await shot(page, vp + ' guitar span Dm9 alt');
        }
      }
    }
    await clickIf(page, '#gtrTabs [data-gtr="piano"]');
    await closeSheets(page);
    await boot(page, 'test=1&hour=12&expert=1');
  });
  await guard(page, vp, 'expert-upload', async () => {
    await clickIf(page, '#xTog button[data-v="song"]');
    await measure(page, vp, 'expert-upload-empty');
    await closeUpload(page);
  });
  await guard(page, vp, 'expert-anh-song-piano', async () => {
    if (!(await loadSong(page, ANH))) add(vp, 'expert-anh', [{ kind: 'load', el: 'anh-v13', detail: 'upload failed' }]);
    await showSong(page);
    await measure(page, vp, 'expert-anh-song-piano');
  });
  await guard(page, vp, 'expert-anh-guitar', async () => {
    if (await clickIf(page, '#gtrTabs [data-gtr="guitar"]')) await measure(page, vp, 'expert-anh-guitar');
    await clickIf(page, '#gtrTabs [data-gtr="piano"]');
  });
  await guard(page, vp, 'expert-anh-prog', async () => {
    await clickIf(page, '#xTog button[data-v="prog"]');
    await closeSheets(page);
    await measure(page, vp, 'expert-anh-prog');
  });
  await guard(page, vp, 'expert-long-song', async () => {
    if (!(await loadSong(page, LONG))) {
      add(vp, 'expert-long', [{ kind: 'load', el: 'all-i-ask', detail: 'upload failed' }]);
      return;
    }
    await showSong(page);
    await measure(page, vp, 'expert-long-song');
  });
  await guard(page, vp, 'expert-style-menu', async () => {
    if (await clickIf(page, '#xStyle')) { await measure(page, vp, 'expert-style-menu'); await closeSheets(page); }
  });
  await guard(page, vp, 'expert-key-sheet', async () => {
    if (await clickIf(page, '#xKey')) { await measure(page, vp, 'expert-key-sheet'); await closeSheets(page); }
  });
  await guard(page, vp, 'expert-sound-sheet', async () => {
    if (await clickIf(page, '#xSound')) { await measure(page, vp, 'expert-sound-sheet'); await closeSheets(page); }
  });
  await guard(page, vp, 'expert-help-menu', async () => {
    if (await clickIf(page, '#xHelp')) { await measure(page, vp, 'expert-help-menu'); await closeSheets(page); }
  });
  await guard(page, vp, 'expert-mode-sheet', async () => {
    if (await clickIf(page, '#xModeChip')) { await measure(page, vp, 'expert-mode-sheet'); await closeSheets(page); }
  });
  await guard(page, vp, 'now note row', async () => {
    const issues = await page.evaluate(async () => {
      const styles = [...document.querySelectorAll('#styles button[data-style]')].map(b => b.dataset.style).filter(s => s && s !== 'kids');
      const bad = [];
      for (const s of styles) {
        const btn = document.querySelector('#styles button[data-style="' + s + '"]');
        if (btn) btn.click();
        const chips = [...document.querySelectorAll('#suggest .ss-chip')];
        let bestChip = null, bestN = -1;
        for (const c of chips) {
          c.click();
          const n = (document.getElementById('tones').textContent || '').trim().split(/\s+/).filter(Boolean).length;
          if (n > bestN) { bestN = n; bestChip = c; }
        }
        if (!bestChip) continue;
        bestChip.click();
        const card = document.querySelector('.now-card');
        const tones = document.getElementById('tones');
        const text = (tones.textContent || '').trim();
        const symbol = document.getElementById('symbol').textContent || '';
        const rg = document.createRange();
        rg.selectNodeContents(tones);
        const ink = rg.getBoundingClientRect();
        const cr = card.getBoundingClientRect();
        const fs = parseFloat(getComputedStyle(tones).fontSize) || 0;
        if (ink.width < 1) continue;
        if (ink.right > cr.right + 1 || ink.left < cr.left - 1 || ink.bottom > cr.bottom + 1 || ink.top < cr.top - 1) {
          bad.push(s + ' ' + symbol + ' "' + text + '" spills the Now card');
        }
        if (fs < 11) bad.push(s + ' note row is ' + fs.toFixed(1) + 'px');
        const root = symbol.match(/^[A-G][#b♯♭]?/);
        if (root && text.indexOf(root[0]) < 0) bad.push(s + ' ' + symbol + ' dropped the root from "' + text + '"');
      }
      return bad;
    });
    const tagged = issues.map(detail => ({ kind: 'clip', el: 'now note row', detail }));
    add(vp, 'now note row', tagged);
    if (tagged.length) await shot(page, vp + ' now note row');
  });
}

async function simplePass(page, vp) {
  await boot(page, 'test=1&hour=12');
  const mode = await page.evaluate(() => document.documentElement.classList.contains('simple') && !document.documentElement.classList.contains('expert') ? 'simple' : 'other');
  if (mode !== 'simple') {
    await page.evaluate(() => {
      const chips = [...document.querySelectorAll('.mode-chip')].filter(e => e.getClientRects().length);
      if (chips[0]) chips[0].click();
    });
    await page.waitForSelector('#modeSheet:not([hidden])', { timeout: 5000 });
    await page.locator('#msMode button[data-mode="simple"]').click();
    await page.waitForFunction(() => {
      const de = document.documentElement;
      return de.classList.contains('simple') && !de.classList.contains('expert');
    }, null, { timeout: 5000 });
    await page.waitForTimeout(150);
  }
  await measure(page, vp, 'simple-prog');
  await guard(page, vp, 'simple-anh-song', async () => {
    if (!(await loadSong(page, ANH))) return;
    await showSong(page);
    await measure(page, vp, 'simple-anh-song');
    await clickIf(page, '#xTog button[data-v="prog"]');
    await closeSheets(page);
    await measure(page, vp, 'simple-anh-prog');
  });
  if (await clickIf(page, '#howtoBtn, #xHelp')) {
    await measure(page, vp, 'simple-help-menu');
    await closeSheets(page);
  }
  if (await clickIf(page, '.mode-chip')) {
    await measure(page, vp, 'simple-mode-sheet');
    await closeSheets(page);
  }
  await simpleRows(page, vp);
}

// Simple flow layout. The pill, the mode chip and ? share a height. Next and Play share a height.
// Style pills share a height with each other. The page does not scroll, and a control outside the
// chord grid does not leave the screen. Inner Song | Progressions segments stay inset in the pill.
async function simpleRows(page, vp) {
  const issues = await page.evaluate(() => {
    const shown = e => {
      if (!e || e.hidden || (e.closest && e.closest('[hidden]'))) return false;
      const s = getComputedStyle(e);
      if (s.display === 'none' || s.visibility === 'hidden') return false;
      const r = e.getBoundingClientRect();
      return r.width >= 1 && r.height >= 1;
    };
    const height = e => e.getBoundingClientRect().height;
    const spread = (name, els) => {
      const hs = els.filter(shown).map(height);
      if (hs.length < 2) return null;
      const min = Math.min.apply(null, hs), max = Math.max.apply(null, hs);
      if (max - min > 1) return { kind: 'row', el: name, detail: name + ' ' + min.toFixed(1) + '–' + max.toFixed(1) };
      return null;
    };
    const bad = [];
    const top = spread('top row', ['#xTog', '#modeChip', '#howtoBtn'].map(s => document.querySelector(s)));
    if (top) bad.push(top);
    const go = spread('Next / Play', ['#prog .pg-step', '#prog .pg-song'].map(s => document.querySelector(s)));
    if (go) bad.push(go);
    const pills = spread('style pills', [...document.querySelectorAll('#styles button')]);
    if (pills) bad.push(pills);
    const de = document.documentElement;
    if (de.scrollWidth > de.clientWidth + 1 || de.scrollHeight > de.clientHeight + 1) {
      bad.push({ kind: 'viewport', el: 'html', detail: 'page scrolls ' + (de.scrollWidth - de.clientWidth) + '×' + (de.scrollHeight - de.clientHeight) });
    }
    return bad;
  });
  const layout = await page.evaluate(MEASURE);
  for (const issue of layout) {
    const grid = (issue.el && (issue.el.indexOf('#suggest') >= 0 || issue.el.indexOf('ss-chip') >= 0))
      || (issue.detail && issue.detail.indexOf('#suggest') >= 0);
    if (grid && issue.kind !== 'viewport') continue;
    issues.push(issue);
  }
  add(vp, 'simple-rows', issues);
  if (issues.length) await shot(page, vp + ' simple-rows');
}

async function simpleCover(page, vp) {
  await boot(page, 'test=1&hour=12');
  const mode = await page.evaluate(() => document.documentElement.classList.contains('simple') && !document.documentElement.classList.contains('expert') ? 'simple' : 'other');
  if (mode !== 'simple') {
    await page.evaluate(() => {
      const chips = [...document.querySelectorAll('.mode-chip')].filter(e => e.getClientRects().length);
      if (chips[0]) chips[0].click();
    });
    await page.waitForSelector('#modeSheet:not([hidden])', { timeout: 5000 });
    await page.locator('#msMode button[data-mode="simple"]').click();
    await page.waitForFunction(() => document.documentElement.classList.contains('simple') && !document.documentElement.classList.contains('expert'));
    await page.waitForTimeout(150);
  }
  await simpleRows(page, vp);
}

async function kidsPass(page, vp) {
  await boot(page, 'test=1&hour=12&kv=1');
  await page.waitForSelector('#kv .kv-go', { timeout: 8000 });
  await measure(page, vp, 'kids-hello');
  await page.locator('#kv .kv-go').click();
  await page.waitForSelector('#kv .kv-card', { timeout: 8000 });
  await measure(page, vp, 'kids-songs');
  await page.locator('#kv .kv-card').first().click();
  await page.waitForSelector('.kv-pad, .kv-playbtn', { timeout: 8000 });
  await page.waitForTimeout(200);
  await measure(page, vp, 'kids-play');
  if (await clickIf(page, '#kv .mode-chip, #kv .kv-chip button')) {
    await measure(page, vp, 'kids-mode-sheet');
    await closeSheets(page);
  }
}

async function padFlow(page, vp) {
  await boot(page, 'test=1&hour=21&expert=1');
  const song = await page.evaluate(async () => {
    const r = await fetch('tests/fixtures/upload/anh-v13.json');
    return r.ok ? r.text() : '';
  });
  if (!song) {
    add(vp, 'pad-flow', [{ kind: 'load', el: 'upload', detail: 'Anh fixture missing' }]);
    return;
  }
  await page.evaluate(t => {
    const b = document.querySelector('#styles button[data-style="lofi"]');
    if (b) b.click();
    if (window.__setKey) window.__setKey(3, 'major');
    if (window.__upload) window.__upload.load(t);
  }, song);
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    const up = document.getElementById('uploadPick');
    if (up) up.hidden = true;
    const songBtn = document.querySelector('#xTog button[data-v="song"]');
    const on = songBtn && (songBtn.classList.contains('on') || songBtn.getAttribute('aria-selected') === 'true');
    if (songBtn && !on) songBtn.click();
  });
  await page.waitForTimeout(200);
  const check = async (guitar) => {
    if (guitar) await page.evaluate(() => document.querySelector('#gtrTabs [data-gtr="guitar"]')?.click());
    else await page.evaluate(() => document.querySelector('#gtrTabs [data-gtr="piano"]')?.click());
    await page.waitForTimeout(200);
    return page.evaluate(guitar => {
      const box = sel => {
        const n = document.querySelector(sel);
        if (!n) return null;
        const r = n.getBoundingClientRect();
        return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height };
      };
      const land = document.documentElement.classList.contains('lay-pad-land');
      const grid = box('.next-card'), sus = box('#sustainBtn'), ctl = box('#xCtl');
      const src = box('#xSrc'), kb = box('.kb-wrap'), gtr = box('.gtr-panel');
      const lines = [...document.querySelectorAll('#xSrc .x-stitle, #xSrc .x-lrow, #xSrc .x-lcap')];
      const lr = lines.length ? Math.max(...lines.map(e => e.getBoundingClientRect().bottom)) : null;
      const chips = [...document.querySelectorAll('#suggest .ss-chip, #suggest .ss-note')].filter(e => {
        const s = getComputedStyle(e);
        return s.display !== 'none' && e.getBoundingClientRect().height > 1;
      }).map(e => e.getBoundingClientRect().height);
      const bad = [];
      if (!grid || !sus || !src || !kb) bad.push('missing layout boxes');
      else {
        const gap = parseFloat(getComputedStyle(document.getElementById('app')).rowGap) || 0;
        if (land) {
          if (Math.abs(sus.t - grid.t) > 2) bad.push('sustain top ' + Math.round(sus.t) + ' grid ' + Math.round(grid.t));
          if (ctl && Math.abs(ctl.b - grid.b) > 2) bad.push('controls bottom ' + Math.round(ctl.b) + ' grid ' + Math.round(grid.b));
          if (Math.abs(grid.l - sus.r - gap) > 3) bad.push('rail gap ' + Math.round(grid.l - sus.r));
          if (Math.abs(src.l - grid.l) > 2) bad.push('song bar is not on the grid');
        } else {
          if (Math.abs(grid.l - sus.l) > 2) bad.push('sustain is not under the grid');
          if (Math.abs(sus.t - grid.b - gap) > 3) bad.push('control row gap ' + Math.round(sus.t - grid.b));
        }
        if (grid.b > kb.t + 1) bad.push('grid covers the instrument');
        if (Math.abs(grid.r - kb.r) > 2) bad.push('grid and instrument widths differ');
        if (lr != null && lr > src.b + 4) bad.push('lyric sits ' + Math.round(lr - src.b) + 'px outside the song card');
        if (guitar && gtr) {
          if (gtr.t < kb.t - 1 || gtr.b > kb.b + 1 || gtr.r > kb.r + 1) bad.push('guitar dock is outside the instrument row');
          if (kb.r - gtr.r > 16) bad.push('guitar dock leaves ' + Math.round(kb.r - gtr.r) + 'px');
        }
      }
      if (chips.length) {
        const lo = Math.min(...chips), hi = Math.max(...chips);
        if (hi - lo > 2) bad.push('chip heights ' + Math.round(lo) + ' to ' + Math.round(hi));
        if (lo + 0.5 < 44) bad.push('chip ' + Math.round(lo) + 'px');
      }
      return bad;
    }, guitar);
  };
  const bad = [];
  for (const guitar of [false, true]) {
    const hit = await check(guitar);
    hit.forEach(d => bad.push((guitar ? 'guitar ' : 'piano ') + d));
  }
  if (bad.length) add(vp, 'pad-flow', bad.map(d => ({ kind: 'chip', el: '#app', detail: d })));
}

async function ipadGrid(browser, port) {
  const vp = '768x1024';
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 768, height: 1024 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  ctx._flowPort = port;
  await ctx.addInitScript(() => { try { localStorage.clear(); localStorage.setItem('touchChord.tour.v1', 'done'); } catch (e) {} });
  const page = await ctx.newPage();
  page.context()._flowPort = port;
  try {
    await boot(page, 'test=1&hour=12&expert=1');
    await instrumentHeader(page, vp);
    if (await clickIf(page, '#gtrTabs [data-gtr="guitar"]')) {
      await page.waitForTimeout(250);
      const gh = await page.evaluate(() => Math.round(document.querySelector('#suggest').getBoundingClientRect().height));
      const issues = [];
      if (gh < 337) issues.push({ kind: 'guitar', el: 'chord grid', detail: '768x1024 grid ' + gh + 'px is under the .19 337px grid' });
      add(vp, 'guitar ipad grid', issues);
      if (issues.length) await shot(page, vp + ' guitar ipad grid');
    }
  } catch (err) {
    add(vp, 'guitar ipad grid', [{ kind: 'thrown', el: 'runner', detail: String(err && err.message || err).split('\n')[0].slice(0, 180) }]);
  }
  await ctx.close();
  console.log(vp + '  ' + hits.filter(x => x.vp === vp).length + ' hits');
}

async function songStress(page, vp) {
  await boot(page, 'test=1&hour=21&expert=1');
  for (const style of SONG_STYLES) {
    await page.evaluate(s => {
      const b = document.querySelector('#styles button[data-style="' + s + '"]');
      if (b) b.click();
    }, style);
    if (!(await loadSong(page, DENSE))) {
      add(vp, 'song-stress', [{ kind: 'load', el: style, detail: 'upload failed' }]);
      continue;
    }
    await showSong(page);
    for (const panel of ['piano', 'guitar']) {
      await clickIf(page, '#gtrTabs [data-gtr="' + panel + '"]');
      const bad = await page.evaluate(checkMood => {
        const shown = e => {
          const s = getComputedStyle(e);
          if (s.display === 'none' || s.visibility === 'hidden') return false;
          const r = e.getBoundingClientRect();
          return r.width >= 1 && r.height >= 1;
        };
        const buttons = [...document.querySelectorAll('#suggest .ss-chip, #suggest .ss-note')].filter(shown);
        const bad = [];
        buttons.forEach(e => {
          if (e.classList.contains('ss-off')) bad.push('visible unplayed ' + (e.innerText || '').replace(/\s+/g, ' ').trim());
          if (e.classList.contains('ss-chip') && !e.classList.contains('ss-song')) bad.push('chip is not a song chord');
        });
        const distinct = new Set((window.__upload.steps() || []).map(s => s.sym)).size;
        if (buttons.length < distinct) bad.push(buttons.length + ' buttons for ' + distinct + ' chords');
        let overlap = 0;
        const rects = buttons.map(e => e.getBoundingClientRect());
        for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
          const shareA = buttons[i].closest('.ss-share'), shareB = buttons[j].closest('.ss-share');
          if (shareA && shareA === shareB) continue;
          const offShare = e => {
            const share = e.closest('.ss-share');
            if (!share) return false;
            const s = share.getBoundingClientRect(), r = e.getBoundingClientRect();
            const mid = r.left + r.width / 2;
            return mid < s.left - 1 || mid > s.right + 1;
          };
          if (offShare(buttons[i]) || offShare(buttons[j])) continue;
          const ah = buttons[i]._tc && buttons[i]._tc.hc, bh = buttons[j]._tc && buttons[j]._tc.hc;
          const w = Math.min(rects[i].right, rects[j].right) - Math.max(rects[i].left, rects[j].left);
          const h = Math.min(rects[i].bottom, rects[j].bottom) - Math.max(rects[i].top, rects[j].top);
          if (w > 1 && h > 1) overlap++;
        }
        if (overlap) bad.push(overlap + ' overlaps');
        buttons.filter(e => e.classList.contains('ss-chip')).forEach(e => {
          const r = e.getBoundingClientRect();
          const shared = e.closest('.ss-share');
          if (r.height + 0.5 < 44) bad.push((e.innerText || '').replace(/\s+/g, ' ').trim() + ' ' + Math.round(r.width) + '×' + Math.round(r.height));
          else if (!shared && r.width + 0.5 < 44) bad.push((e.innerText || '').replace(/\s+/g, ' ').trim() + ' ' + Math.round(r.width) + '×' + Math.round(r.height));
        });
        if (checkMood) {
          const minor = buttons.find(e => e.classList.contains('minor') && e.classList.contains('borrowed'));
          const major = buttons.find(e => e.classList.contains('major') && !e.classList.contains('borrowed'));
          if (!minor) bad.push('no borrowed minor');
          else {
            const s = getComputedStyle(minor);
            if (s.backgroundColor !== 'rgb(163, 180, 242)') bad.push('minor fill ' + s.backgroundColor);
            if (s.borderTopStyle !== 'dashed' || s.borderTopColor !== 'rgb(242, 164, 138)') bad.push('minor outline ' + s.borderTopStyle + ' ' + s.borderTopColor);
          }
          if (!major) bad.push('no in-key major');
          else if (getComputedStyle(major).backgroundColor !== 'rgb(126, 217, 191)') bad.push('major fill ' + getComputedStyle(major).backgroundColor);
        }
        return bad.slice(0, 8);
      }, style === 'rnb' && panel === 'guitar');
      if (bad.length) add(vp, 'song-stress ' + style + ' ' + panel, bad.map(d => ({ kind: 'song', el: '#suggest', detail: d })));
    }
  }
}

async function denseUpload(page, vp) {
  await boot(page, 'test=1&hour=21&expert=1');
  await page.evaluate(() => {
    const b = document.querySelector('#styles button[data-style="pop"]');
    if (b) b.click();
  });
  if (!(await loadSong(page, DENSE35))) {
    add(vp, 'dense-upload', [{ kind: 'load', el: 'upload', detail: '35-chord upload failed' }]);
    return;
  }
  await page.evaluate(() => { if (window.__setKey) window.__setKey(0, 'major'); });
  await page.waitForTimeout(250);
  await showSong(page);
  const bad = await page.evaluate(() => {
    const g = document.getElementById('suggest');
    const shown = e => {
      const s = getComputedStyle(e);
      if (s.display === 'none' || s.visibility === 'hidden') return false;
      const r = e.getBoundingClientRect();
      return r.width >= 1 && r.height >= 1;
    };
    const chips = [...g.querySelectorAll('.ss-chip')].filter(shown);
    const bad = [];
    if (chips.length < 20) bad.push(chips.length + ' song chips');
    const rects = chips.map(e => e.getBoundingClientRect());
    let overlap = 0;
    for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
      const shareA = chips[i].closest('.ss-share'), shareB = chips[j].closest('.ss-share');
      if (shareA && shareA === shareB) continue;
      const offShare = e => {
        const share = e.closest('.ss-share');
        if (!share) return false;
        const s = share.getBoundingClientRect(), r = e.getBoundingClientRect();
        const mid = r.left + r.width / 2;
        return mid < s.left - 1 || mid > s.right + 1;
      };
      if (offShare(chips[i]) || offShare(chips[j])) continue;
      const ah = chips[i]._tc && chips[i]._tc.hc, bh = chips[j]._tc && chips[j]._tc.hc;
      const w = Math.min(rects[i].right, rects[j].right) - Math.max(rects[i].left, rects[j].left);
      const h = Math.min(rects[i].bottom, rects[j].bottom) - Math.max(rects[i].top, rects[j].top);
      if (w > 1 && h > 1) overlap++;
    }
    if (overlap) bad.push(overlap + ' chip overlaps');
    const land = document.documentElement.classList.contains('lay-phone-land');
    if (!land) {
      const short = chips.filter(e => {
        const r = e.getBoundingClientRect();
        if (r.height + 0.5 < 44) return true;
        return !e.closest('.ss-share') && r.width + 0.5 < 44;
      });
      if (short.length) bad.push(short.length + ' chips under 44px');
      const box = g.getBoundingClientRect();
      const clipped = chips.filter(e => e.getBoundingClientRect().bottom > box.bottom + 1).length;
      if (clipped) bad.push(clipped + ' chips below the grid');
      if (g.scrollHeight > g.clientHeight + 1) bad.push('grid scrolls vertically ' + g.scrollHeight + '/' + g.clientHeight);
    }
    return bad;
  });
  bad.push(...await columnBad(page));
  if (bad.length) add(vp, 'dense-upload', bad.map(d => ({ kind: 'song', el: '#suggest', detail: d })));
}

async function columnAlign(page, vp) {
  await boot(page, 'test=1&hour=21&expert=1');
  await page.evaluate(() => {
    const b = document.querySelector('#styles button[data-style="rnb"]');
    if (b) b.click();
    if (window.__setKey) window.__setKey(2, 'major');
  });
  await page.waitForTimeout(300);
  const read = () => page.evaluate(() => {
    const g = document.getElementById('suggest');
    const notes = [...g.querySelectorAll('.ss-note')].map(e => {
      const r = e.getBoundingClientRect();
      return { name: e.querySelector('.nn').textContent, pc: e._tc.item.rootPc, mid: r.left + r.width / 2, left: r.left, right: r.right, w: r.width };
    }).sort((a, b) => a.pc - b.pc);
    const pcs = notes.map(n => n.pc);
    function column(pc) {
      const at = pcs.indexOf(pc);
      if (at >= 0) return 1 + 2 * at;
      let below = 0;
      pcs.forEach(x => { if (x < pc) below++; });
      return 2 * below;
    }
    function offColumn(hc, box) {
      if (hc <= 0) return box.right > notes[0].left + 1;
      if (hc >= 14) return box.left < notes[notes.length - 1].right - 1;
      if (hc % 2 === 1) return Math.abs((box.left + box.width / 2) - notes[(hc - 1) / 2].mid) > notes[0].w * 0.35;
      const i = hc / 2;
      return box.left < notes[i - 1].right - 1 || box.right > notes[i].left + 1;
    }
    const bad = [];
    [...g.querySelectorAll('.ss-chip')].forEach(e => {
      if (getComputedStyle(e).display === 'none') return;
      const r = e.getBoundingClientRect();
      if (r.height < 1) return;
      const pc = e._tc && e._tc.item && e._tc.item.rootPc;
      const name = ((e.querySelector('.r') && e.querySelector('.r').textContent) || '') + ((e.querySelector('.q') && e.querySelector('.q').textContent) || '');
      const item = e.closest('.ss-share') || e;
      if (offColumn(column(pc), item.getBoundingClientRect())) bad.push(name + ' is off its root column');
      if (r.height + 0.5 < 44) bad.push(name + ' is ' + Math.round(r.height) + 'px');
    });
    return bad;
  });
  const bad = await read();
  if (vp === '412x915') {
    await toSimple(page);
    await page.evaluate(() => {
      const b = document.querySelector('#styles button[data-style="rnb"]');
      if (b) b.click();
      if (window.__setKey) window.__setKey(2, 'major');
    });
    await page.waitForTimeout(300);
    bad.push(...(await read()).map(d => 'simple ' + d));
  }
  if (bad.length) add(vp, 'columns', bad.map(d => ({ kind: 'chip', el: '#suggest', detail: d })));
}

async function columnBad(page) {
  return page.evaluate(() => {
    const g = document.getElementById('suggest');
    const notes = [...g.querySelectorAll('.ss-note')].map(e => {
      const r = e.getBoundingClientRect();
      return { pc: e._tc.item.rootPc, mid: r.left + r.width / 2, left: r.left, right: r.right, w: r.width };
    }).sort((a, b) => a.pc - b.pc);
    if (notes.length < 7) return ['scale row missing'];
    const pcs = notes.map(n => n.pc);
    function column(pc) {
      const at = pcs.indexOf(pc);
      if (at >= 0) return 1 + 2 * at;
      let below = 0;
      pcs.forEach(x => { if (x < pc) below++; });
      return 2 * below;
    }
    function offColumn(hc, box) {
      if (hc <= 0) return box.right > notes[0].left + 1;
      if (hc >= 14) return box.left < notes[notes.length - 1].right - 1;
      if (hc % 2 === 1) return Math.abs((box.left + box.width / 2) - notes[(hc - 1) / 2].mid) > notes[0].w * 0.35;
      const i = hc / 2;
      return box.left < notes[i - 1].right - 1 || box.right > notes[i].left + 1;
    }
    const bad = [];
    [...g.querySelectorAll('.ss-chip')].forEach(e => {
      if (getComputedStyle(e).display === 'none' || e.classList.contains('ss-off')) return;
      const r = e.getBoundingClientRect();
      if (r.height < 1 || r.width < 1) return;
      const pc = e._tc && e._tc.item && e._tc.item.rootPc;
      const name = ((e.querySelector('.r') && e.querySelector('.r').textContent) || '') + ((e.querySelector('.q') && e.querySelector('.q').textContent) || '');
      const want = column(pc);
      const song = g.classList.contains('song-on');
      // A loaded song may spill a chord into the next column. The root column check stays for progressions.
      if (!song && e._tc.hc !== want) bad.push(name + ' hc ' + e._tc.hc + ' want ' + want);
      const item = e.closest('.ss-share') || e;
      if ((!song || e._tc.hc === want) && offColumn(want, item.getBoundingClientRect())) bad.push(name + ' is off its root column');
      if (r.height + 0.5 < 20) bad.push(name + ' is ' + Math.round(r.height) + 'px');
    });
    return bad;
  });
}

async function columnKeys(page, vp) {
  await boot(page, 'test=1&hour=21&expert=1');
  await page.evaluate(() => {
    const b = document.querySelector('#styles button[data-style="rnb"]');
    if (b) b.click();
  });
  await page.waitForTimeout(200);
  const bad = [];
  for (const mode of ['major', 'minor']) {
    for (let pc = 0; pc < 12; pc++) {
      await page.evaluate(arg => { if (window.__setKey) window.__setKey(arg.pc, arg.mode); }, { pc: pc, mode: mode });
      await page.waitForTimeout(120);
      const hit = await columnBad(page);
      hit.forEach(d => bad.push(mode + ' ' + pc + ' ' + d));
    }
  }
  if (bad.length) add(vp, 'columns', bad.map(d => ({ kind: 'chip', el: '#suggest', detail: d })));
}

async function allIAskCols(page, vp) {
  await boot(page, 'test=1&hour=21&expert=1');
  await page.evaluate(() => { const b = document.querySelector('#styles button[data-style="rnb"]'); if (b) b.click(); });
  if (!(await loadSong(page, LONG))) {
    add(vp, 'columns', [{ kind: 'song', el: 'upload', detail: 'All I Ask did not load' }]);
    return;
  }
  await page.evaluate(() => { if (window.__setKey) window.__setKey(4, 'major'); });
  await page.waitForTimeout(250);
  await showSong(page);
  const bad = await columnBad(page);
  if (bad.length) add(vp, 'columns', bad.map(d => ({ kind: 'chip', el: '#suggest', detail: 'All I Ask ' + d })));
}

async function octaveGrid(page, vp) {
  await boot(page, 'test=1&hour=21&expert=1');
  await page.evaluate(() => {
    const b = document.querySelector('#styles button[data-style="pop"]');
    if (b) b.click();
    if (window.__setKey) window.__setKey(0, 'major');
  });
  await page.waitForTimeout(250);
  const read = () => page.evaluate(() => {
    const g = document.getElementById('suggest');
    const shown = e => {
      const s = getComputedStyle(e);
      if (s.display === 'none' || s.visibility === 'hidden' || e.classList.contains('ss-off')) return false;
      const r = e.getBoundingClientRect();
      return r.width >= 1 && r.height >= 1;
    };
    const notes = [...g.querySelectorAll('.ss-note')].filter(shown);
    const chips = [...g.querySelectorAll('.ss-chip')].filter(shown);
    const heights = [...getComputedStyle(g).gridTemplateRows.matchAll(/([\d.]+)px/g)].map(m => parseFloat(m[1]));
    const box = g.getBoundingClientRect();
    let y = box.top;
    const bands = heights.map(h => { const b = { top: y, bot: y + h }; y += h; return b; });
    const noteBand = bands.findIndex(b => notes.some(n => {
      const r = n.getBoundingClientRect();
      const mid = r.top + r.height / 2;
      return mid >= b.top - 1 && mid < b.bot + 1;
    }));
    const hs = chips.map(e => e.getBoundingClientRect().height);
    const bad = [];
    if (heights.length > 5) bad.push(heights.length + ' rows');
    if (heights.length === 5 && noteBand !== 2) bad.push('scale row is band ' + noteBand);
    if (hs.length) {
      const lo = Math.min(...hs), hi = Math.max(...hs);
      if (hi - lo > 2) bad.push('chip heights ' + Math.round(lo) + ' to ' + Math.round(hi));
    }
    const pcs = notes.map(n => n._tc.item.rootPc).sort((a, b) => a - b);
    function column(pc) {
      const at = pcs.indexOf(pc);
      if (at >= 0) return 1 + 2 * at;
      let below = 0;
      pcs.forEach(x => { if (x < pc) below++; });
      return 2 * below;
    }
    const placed = chips.map(e => {
      const item = e.closest('.ss-share') || e;
      const r = item.getBoundingClientRect();
      return { x: r.left + r.width / 2, pc: e._tc && e._tc.item && e._tc.item.rootPc, hc: e._tc && e._tc.hc, name: ((e.querySelector('.r') && e.querySelector('.r').textContent) || '') + ((e.querySelector('.q') && e.querySelector('.q').textContent) || '') };
    }).sort((a, b) => a.x - b.x || a.pc - b.pc);
    for (let i = 1; i < placed.length; i++) {
      if (placed[i].pc < placed[i - 1].pc) bad.push(placed[i].name + ' is left of a lower root');
    }
    const songOn = g.classList.contains('song-on');
    placed.forEach(p => { if (!songOn && p.hc !== column(p.pc)) bad.push(p.name + ' hc ' + p.hc); });
    const noteMids = notes.map(n => {
      const r = n.getBoundingClientRect();
      return { pc: n._tc.item.rootPc, mid: r.left + r.width / 2 };
    }).sort((a, b) => a.pc - b.pc);
    placed.forEach(p => {
      if (p.pc < noteMids[0].pc && p.x > noteMids[0].mid + 2) bad.push(p.name + ' is not at the left end');
      if (p.pc > noteMids[noteMids.length - 1].pc && p.x < noteMids[noteMids.length - 1].mid - 2) bad.push(p.name + ' is not at the right end');
    });
    return { bad, shares: g.querySelectorAll('.ss-share').length, rows: heights.length };
  });
  const pop = await read();
  const bad = pop.bad.slice();
  if (pop.rows === 5 && pop.shares) bad.push('C major shares a cell inside 5 rows');
  await page.evaluate(() => { if (window.__setKey) window.__setKey(2, 'major'); });
  await page.waitForTimeout(200);
  const dmaj = await read();
  dmaj.bad.forEach(d => bad.push('D major ' + d));
  if (!(await loadSong(page, LONG))) bad.push('All I Ask did not load');
  else {
    await page.evaluate(() => { if (window.__setKey) window.__setKey(4, 'major'); });
    await page.waitForTimeout(250);
    await showSong(page);
    const song = await read();
    song.bad.forEach(d => bad.push('All I Ask ' + d));
    if (song.rows > 5) bad.push('All I Ask has ' + song.rows + ' rows');
  }
  if (bad.length) add(vp, 'octave', bad.map(d => ({ kind: 'chip', el: '#suggest', detail: d })));
}

async function n58Prog(page, vp) {
  await boot(page, 'test=1&hour=21&expert=1');
  await page.waitForSelector('#suggest .ss-chip');
  // A key or style pick rebuilds the strip and hides the first-entry bug.
  await page.locator('#xTog button[data-v="prog"]').click();
  await page.waitForTimeout(200);
  const picked = await page.evaluate(() => {
    const hit = [...document.querySelectorAll('#xPList button, #xPList [data-i]')].find(e => /Four-Chord/.test(e.textContent || ''));
    if (!hit) return false;
    hit.click();
    return true;
  });
  if (!picked) add(vp, 'n58', [{ kind: 'chip', el: '#xPList', detail: 'Four-Chord was not in the list' }]);
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    const bar = document.querySelector('#xSrc .x-pbar');
    if (bar && bar.getAttribute('aria-expanded') === 'true') bar.click();
    const list = document.getElementById('xPList');
    if (list) list.hidden = true;
  });
  await page.waitForTimeout(200);
  const bad = await page.evaluate(() => {
    const g = document.getElementById('suggest');
    const box = g.getBoundingClientRect();
    const piano = document.querySelector('.kb-wrap');
    const pr = piano ? piano.getBoundingClientRect() : null;
    const heights = [...getComputedStyle(g).gridTemplateRows.matchAll(/([\d.]+)px/g)].map(m => parseFloat(m[1]));
    let y = box.top;
    const bands = heights.map(h => { const b = { top: y, bot: y + h, mid: y + h / 2 }; y += h; return b; });
    const chips = [...g.querySelectorAll('.ss-chip')].filter(e => getComputedStyle(e).display !== 'none').map(e => e.getBoundingClientRect());
    const notes = [...g.querySelectorAll('.ss-note')].map(e => e.getBoundingClientRect());
    const badges = [...g.querySelectorAll('.pg-badge')].map(e => ({ n: e.textContent, r: e.getBoundingClientRect() }));
    const bad = [];
    if (document.getElementById('xSrc') && !document.getElementById('xSrc').classList.contains('x-mode-prog')) bad.push('not progressions');
    bands.forEach((b, i) => {
      const hit = r => r.top + r.height / 2 >= b.top - 1 && r.top + r.height / 2 < b.bot + 1;
      if (!notes.some(hit) && !chips.some(hit)) bad.push('empty track ' + i);
    });
    chips.forEach(r => { if (r.height + 0.5 < 44) bad.push('chip ' + Math.round(r.height) + 'px'); });
    badges.forEach(b => {
      if (b.r.top < box.top - 0.5 || b.r.bottom > box.bottom + 0.5 || b.r.left < box.left - 0.5 || b.r.right > box.right + 0.5) bad.push('badge ' + b.n + ' clipped');
    });
    if (!badges.length) bad.push('no step badges');
    if (pr && box.bottom > pr.top + 1) bad.push('grid covers the piano');
    const ys = chips.map(r => Math.round(r.top));
    if (new Set(ys).size < 2) bad.push('every chord is on one row');
    return bad;
  });
  if (bad.length) add(vp, 'n58', bad.map(d => ({ kind: 'chip', el: '#suggest', detail: d })));
}

async function dooWopLand(page, vp) {
  await boot(page, 'test=1&hour=21&expert=1');
  await page.evaluate(() => {
    if (window.__setKey) window.__setKey(0, 'major');
    const b = document.querySelector('#styles button[data-style="rnb"]');
    if (b) b.click();
  });
  await page.waitForTimeout(200);
  await page.evaluate(() => {
    const list = (window.__prog && window.__prog.list) || [];
    const i = list.findIndex(p => /DooWop/.test(p.name) && !(p.up));
    if (i >= 0 && window.__progApi) window.__progApi.set(i);
    const bar = document.querySelector('#xSrc .x-pbar');
    if (bar && bar.getAttribute('aria-expanded') === 'true') bar.click();
  });
  await page.waitForTimeout(250);
  const bad = await page.evaluate(() => {
    const g = document.getElementById('suggest');
    const box = g.getBoundingClientRect();
    const shown = e => {
      const s = getComputedStyle(e);
      if (s.display === 'none' || s.visibility === 'hidden') return false;
      const r = e.getBoundingClientRect();
      return r.width >= 1 && r.height >= 1;
    };
    const chips = [...g.querySelectorAll('.ss-chip')].filter(shown);
    const bad = [];
    if (!chips.length) bad.push('no chips');
    const rects = chips.map(e => e.getBoundingClientRect());
    rects.forEach((r, i) => {
      const name = (chips[i].innerText || '').replace(/\s+/g, ' ').trim();
      if (r.height + 0.5 < 44) bad.push(name + ' is ' + Math.round(r.height) + 'px tall');
      if (r.top < box.top - 1 || r.bottom > box.bottom + 1) bad.push(name + ' is clipped vertically');
    });
    let overlap = 0;
    for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
      const shareA = chips[i].closest('.ss-share'), shareB = chips[j].closest('.ss-share');
      if (shareA && shareA === shareB) continue;
      const offShare = e => {
        const share = e.closest('.ss-share');
        if (!share) return false;
        const s = share.getBoundingClientRect(), r = e.getBoundingClientRect();
        const mid = r.left + r.width / 2;
        return mid < s.left - 1 || mid > s.right + 1;
      };
      if (offShare(chips[i]) || offShare(chips[j])) continue;
      const ah = chips[i]._tc && chips[i]._tc.hc, bh = chips[j]._tc && chips[j]._tc.hc;
      const w = Math.min(rects[i].right, rects[j].right) - Math.max(rects[i].left, rects[j].left);
      const h = Math.min(rects[i].bottom, rects[j].bottom) - Math.max(rects[i].top, rects[j].top);
      if (w > 1 && h > 1) overlap++;
    }
    if (overlap) bad.push(overlap + ' chip overlaps');
    if (g.scrollHeight > g.clientHeight + 1) bad.push('grid scrolls vertically');
    return bad;
  });
  if (bad.length) add(vp, 'doowop-land', bad.map(d => ({ kind: 'chip', el: '#suggest', detail: d })));
}

async function paintedOverlaps(page) {
  return page.evaluate(() => {
    const g = document.getElementById('suggest');
    function painted(e) {
      let r = e.getBoundingClientRect();
      let n = e.parentElement;
      while (n && n !== document.body) {
        const s = getComputedStyle(n);
        if (/(auto|scroll|hidden)/.test(s.overflowX) || /(auto|scroll|hidden)/.test(s.overflowY)) {
          const b = n.getBoundingClientRect();
          const left = Math.max(r.left, b.left), top = Math.max(r.top, b.top);
          const right = Math.min(r.right, b.right), bottom = Math.min(r.bottom, b.bottom);
          r = { left: left, top: top, right: right, bottom: bottom, width: right - left, height: bottom - top };
        }
        n = n.parentElement;
      }
      return r;
    }
    const shown = e => {
      const s = getComputedStyle(e);
      if (s.display === 'none' || s.visibility === 'hidden') return false;
      const r = painted(e);
      return r.width >= 1 && r.height >= 1;
    };
    const chips = [...g.querySelectorAll('.ss-chip')].filter(shown);
    const names = chips.map(e => ((e.querySelector('.r') && e.querySelector('.r').textContent) || '') + ((e.querySelector('.q') && e.querySelector('.q').textContent) || ''));
    const rects = chips.map(painted);
    const hit = [];
    for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
      const w = Math.min(rects[i].right, rects[j].right) - Math.max(rects[i].left, rects[j].left);
      const h = Math.min(rects[i].bottom, rects[j].bottom) - Math.max(rects[i].top, rects[j].top);
      if (w > 1 && h > 1) hit.push(names[i] + ' covers ' + names[j]);
    }
    const badges = [...g.querySelectorAll('.pg-badge')].filter(shown).map(painted);
    for (let i = 0; i < badges.length; i++) for (let j = i + 1; j < badges.length; j++) {
      const w = Math.min(badges[i].right, badges[j].right) - Math.max(badges[i].left, badges[j].left);
      const h = Math.min(badges[i].bottom, badges[j].bottom) - Math.max(badges[i].top, badges[j].top);
      if (w > 1 && h > 1) hit.push('badge overlap');
    }
    return hit.slice(0, 8);
  });
}

async function gapOverlap(page, vp) {
  await boot(page, 'test=1&hour=21&expert=1');
  await page.evaluate(() => {
    const b = document.querySelector('#styles button[data-style="rnb"]');
    if (b) b.click();
  });
  const bad = [];
  if (!(await loadSong(page, CMIN))) bad.push('C minor did not load');
  else {
    await page.evaluate(() => { if (window.__setKey) window.__setKey(0, 'minor'); });
    await page.waitForTimeout(250);
    await showSong(page);
    (await paintedOverlaps(page)).forEach(d => bad.push('C minor ' + d));
  }
  if (!(await loadSong(page, LONG))) bad.push('All I Ask did not load');
  else {
    await page.evaluate(() => { if (window.__setKey) window.__setKey(4, 'major'); });
    await page.waitForTimeout(250);
    await showSong(page);
    (await paintedOverlaps(page)).forEach(d => bad.push('All I Ask ' + d));
  }
  await page.evaluate(() => {
    const b = document.querySelector('#styles button[data-style="jazz"]');
    if (b) b.click();
    if (window.__setKey) window.__setKey(0, 'major');
  });
  await page.waitForTimeout(200);
  const picked = await page.evaluate(() => {
    const list = (window.__prog && window.__prog.list) || [];
    const i = list.findIndex(p => p.name === 'Jazz Bossa' && !p.up);
    if (i >= 0 && window.__progApi) { window.__progApi.set(i); return true; }
    return false;
  });
  if (!picked) bad.push('Jazz Bossa was not in the list');
  else {
    await page.locator('#xTog button[data-v="prog"]').click();
    await page.waitForTimeout(300);
    (await paintedOverlaps(page)).forEach(d => bad.push('Jazz Bossa ' + d));
  }
  if (vp === '780x320') {
    if (!(await loadSong(page, DENSE35))) bad.push('35-chord upload did not load');
    else {
      await page.evaluate(() => { if (window.__setKey) window.__setKey(0, 'major'); });
      await page.waitForTimeout(250);
      await showSong(page);
      const box = await page.evaluate(() => {
        const shares = [...document.querySelectorAll('#suggest .ss-share')];
        const share = shares.find(s => s.scrollWidth > s.clientWidth + 8);
        if (!share) return null;
        share.scrollLeft = 0;
        const r = share.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, before: share.scrollLeft, wide: share.scrollWidth - share.clientWidth };
      });
      if (!box) {
        const shares = await page.evaluate(() => document.querySelectorAll('#suggest .ss-share').length);
        if (shares) bad.push('song shared a cell');
      }
      else {
        const client = await page.context().newCDPSession(page);
        await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x, y: box.y, id: 1 }] });
        for (let step = 1; step <= 5; step++) {
          await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: box.x - step * 16, y: box.y, id: 1 }] });
        }
        await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await page.waitForTimeout(120);
        const after = await page.evaluate(() => {
          const share = [...document.querySelectorAll('#suggest .ss-share')].find(s => s.scrollWidth > s.clientWidth + 8);
          return share ? share.scrollLeft : 0;
        });
        if (after < 8) bad.push('touch drag did not scroll the shared cell (' + after + ')');
      }
    }
  }
  if (vp === '768x1024') {
    await toSimple(page);
    if (!(await loadSong(page, DENSE35))) bad.push('simple upload did not load');
    else {
      await page.evaluate(() => { if (window.__setKey) window.__setKey(0, 'major'); });
      await page.waitForTimeout(250);
      await showSong(page);
      const squat = await page.evaluate(() => {
        const chips = [...document.querySelectorAll('#suggest .ss-chip')].filter(e => {
          const s = getComputedStyle(e);
          if (s.display === 'none') return false;
          const r = e.getBoundingClientRect();
          return r.width >= 1 && r.height >= 1;
        });
        const hs = chips.map(e => e.getBoundingClientRect().height);
        const min = Math.min.apply(null, hs);
        const max = Math.max.apply(null, hs);
        return { min: min, max: max, n: chips.length };
      });
      if (squat.n < 20) bad.push('simple shows ' + squat.n + ' chips');
      if (squat.min < 44 || squat.min < squat.max * 0.7) bad.push('simple chip ' + Math.round(squat.min) + 'px next to ' + Math.round(squat.max) + 'px');
    }
  }
  if (bad.length) add(vp, 'gap-overlap', bad.map(d => ({ kind: 'chip', el: '#suggest', detail: d })));
}

function chipInView() {
  const g = document.getElementById('suggest');
  const chip = [...g.querySelectorAll('.nxdot')].find(e => e.classList.contains('ss-chip') || e.classList.contains('ss-note')) || g.querySelector('.pg-on') || g.querySelector('.ss-chip.nx, .ss-note.nx');
  if (!chip) return 'no highlighted chord';
  const gr = g.getBoundingClientRect();
  const r = chip.getBoundingClientRect();
  const vis = Math.min(r.right, gr.right) - Math.max(r.left, gr.left);
  const name = (chip.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 16);
  if (vis < Math.min(r.width, 24) - 1) return name + ' is off screen';
  return '';
}

function dotFullyIn() {
  const g = document.getElementById('suggest');
  const chip = [...g.querySelectorAll('.nxdot')].find(e => e.classList.contains('ss-chip') || e.classList.contains('ss-note'));
  if (!chip) return 'no next dot';
  const gr = g.getBoundingClientRect();
  const r = chip.getBoundingClientRect();
  const name = (chip.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 18);
  if (r.left < gr.left - 1 || r.right > gr.right + 1) return name + ' is not fully in the grid';
  const share = chip.closest('.ss-share');
  if (share) {
    const s = share.getBoundingClientRect();
    if (r.left < s.left - 1 || r.right > s.right + 1) return name + ' is hidden in its cell';
  }
  return '';
}

async function n71(page, vp) {
  const bad = [];
  if (vp === '360x780') {
    for (const mode of ['expert', 'simple']) {
      await boot(page, mode === 'expert' ? 'test=1&hour=21&expert=1' : 'test=1&hour=21');
      if (mode === 'simple') await toSimple(page);
      await page.evaluate(() => { const b = document.querySelector('#styles button[data-style="rnb"]'); if (b) b.click(); });
      if (!(await loadSong(page, LONG))) { bad.push(mode + ' All I Ask did not load'); continue; }
      await page.evaluate(() => { if (window.__setKey) window.__setKey(4, 'major'); });
      await page.waitForTimeout(200);
      await showSong(page);
      await page.waitForTimeout(150);
      const n = await page.evaluate(() => (window.__prog && window.__prog.steps ? window.__prog.steps.length : 0));
      for (let i = 0; i < n; i++) {
        const off = await page.evaluate(dotFullyIn);
        if (off) bad.push(mode + ' step ' + i + ' ' + off);
        await page.evaluate(() => { if (window.__progApi) window.__progApi.next(); });
        await page.waitForTimeout(90);
      }
      if (mode === 'simple') {
        if (!(await loadSong(page, DENSE35))) bad.push('35-chord upload did not load');
        else {
          await page.evaluate(() => { if (window.__setKey) window.__setKey(0, 'major'); });
          await page.waitForTimeout(200);
          await showSong(page);
          await page.waitForTimeout(150);
          const off = await page.evaluate(dotFullyIn);
          if (off) bad.push('35-chord ' + off);
        }
      }
    }
  }
  if (vp === '780x320') {
    await boot(page, 'test=1&hour=21');
    await toSimple(page);
    await page.evaluate(() => {
      const b = document.querySelector('#styles button[data-style="reggae"]');
      if (b) b.click();
      if (window.__setKey) window.__setKey(0, 'major');
      const list = (window.__prog && window.__prog.list) || [];
      const i = list.findIndex(p => p.name === 'Reggae Island Skank' && !p.up);
      if (i >= 0 && window.__progApi) window.__progApi.set(i);
      const t = document.querySelector('#xTog button[data-v="prog"]');
      if (t && t.getAttribute('aria-selected') !== 'true') t.click();
      const listEl = document.getElementById('xPList');
      if (listEl) listEl.hidden = true;
    });
    await page.waitForTimeout(350);
    const hits = await page.evaluate(() => {
      const shown = e => getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 1;
      const bs = [...document.querySelectorAll('#suggest .pg-badge')].filter(shown);
      const rs = bs.map(e => e.getBoundingClientRect());
      const hit = [];
      for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
        const w = Math.min(rs[i].right, rs[j].right) - Math.max(rs[i].left, rs[j].left);
        const h = Math.min(rs[i].bottom, rs[j].bottom) - Math.max(rs[i].top, rs[j].top);
        if (w > 1 && h > 1) hit.push(bs[i].textContent + ' covers ' + bs[j].textContent);
      }
      return hit;
    });
    hits.forEach(d => bad.push('badge ' + d));
    await boot(page, 'test=1&hour=21&expert=1');
    await page.evaluate(() => {
      const b = document.querySelector('#styles button[data-style="jazz"]');
      if (b) b.click();
      if (window.__setKey) window.__setKey(0, 'minor');
      const list = (window.__prog && window.__prog.list) || [];
      const i = list.findIndex(p => p.name === 'Jazz Andalusian' && !p.up);
      if (i >= 0 && window.__progApi) window.__progApi.set(i);
      const t = document.querySelector('#xTog button[data-v="prog"]');
      if (t && t.getAttribute('aria-selected') !== 'true') t.click();
      const listEl = document.getElementById('xPList');
      if (listEl) listEl.hidden = true;
    });
    await page.waitForTimeout(300);
    for (let i = 0; i < 4; i++) {
      await page.evaluate(() => { if (window.__progApi) window.__progApi.next(); });
      await page.waitForTimeout(90);
    }
    const badge4 = await page.evaluate(() => {
      const b = [...document.querySelectorAll('#suggest .pg-badge')].find(e => e.textContent === '4');
      if (!b) return 'badge 4 is missing';
      const s = getComputedStyle(b);
      if (s.visibility === 'hidden' || s.display === 'none') return 'badge 4 is hidden';
      const r = b.getBoundingClientRect();
      const g = document.getElementById('suggest').getBoundingClientRect();
      if (r.width < 1 || r.left < g.left - 1 || r.right > g.right + 1) return 'badge 4 is off screen';
      return '';
    });
    if (badge4) bad.push(badge4);
  }
  if (vp === '768x1024') {
    await boot(page, 'test=1&hour=21');
    await toSimple(page);
    if (!(await loadSong(page, LONG))) bad.push('tablet song did not load');
    else {
      await page.evaluate(() => { if (window.__setKey) window.__setKey(5, 'major'); });
      await page.waitForTimeout(250);
      await showSong(page);
      const cover = await page.evaluate(() => {
        const lock = document.getElementById('sbLock');
        if (!lock || lock.hidden || getComputedStyle(lock).display === 'none') return '';
        const lr = lock.getBoundingClientRect();
        const hit = [...document.querySelectorAll('#suggest .ss-chip, #suggest .ss-note')].filter(e => {
          if (getComputedStyle(e).display === 'none') return false;
          const r = e.getBoundingClientRect();
          const w = Math.min(lr.right, r.right) - Math.max(lr.left, r.left);
          const h = Math.min(lr.bottom, r.bottom) - Math.max(lr.top, r.top);
          return w > 1 && h > 1;
        });
        return hit.length ? hit.length + ' chips under the Lock' : '';
      });
      if (cover) bad.push(cover);
    }
  }
  if (bad.length) add(vp, 'next-dot', bad.map(d => ({ kind: 'chip', el: '#suggest', detail: d })));
}

function songJson(title, tonic, mode, chords) {
  return JSON.stringify({
    contractVersion: '1.3',
    songs: [{
      song: {
        title: title, artist: 'QA', year: 2026,
        key: { tonic: tonic, mode: mode, display: tonic + ' ' + mode, confidence: 0.95, source: 'akor' },
        capo: 0,
        sources: [{ id: 'akor', url: 'https://example.com/' + title, title: 'chart', kind: 'chord-chart' }]
      },
      timing: { bpm: 90, bpmConfidence: 0.8, timeSignature: '4/4', durationSeconds: 40, timingSource: 'from-source' },
      form: ['verse1'],
      sections: [{
        id: 'verse1', type: 'verse',
        bars: chords.map((chord, i) => ({ bar: i + 1, chords: [{ beat: 1, chord: chord, confidence: 0.9, source: 'akor' }] }))
      }]
    }]
  });
}
const DMAJ_CHORDS = ['C', 'Dm7', 'E7', 'F', 'Gmaj7', 'Am7', 'Cm', 'Dm', 'Em7', 'Fm', 'Am'];
const DMAJ_SONG = songJson('toidaidot', 'D', 'major', DMAJ_CHORDS);
// A plain triad of the key is the white key, so these chords add a tone and stay in the grid.
const FIT_SONG = songJson('Neighbours', 'C', 'major', ['Fmaj7', 'G7', 'Am7']);
const NORMAL_SONG = songJson('Four', 'C', 'major', ['Cmaj7', 'F', 'G7', 'Am7']);

async function rootStack(page) {
  return page.evaluate(() => {
    const g = document.getElementById('suggest');
    const vis = e => getComputedStyle(e).display !== 'none' && !e.classList.contains('ss-off') && e.getBoundingClientRect().height > 1;
    const chips = [...g.querySelectorAll('.ss-chip')].filter(vis);
    const notes = [...g.querySelectorAll('.ss-note')].filter(vis);
    const rows = new Set();
    [...chips, ...notes].forEach(e => rows.add(Math.round(e.getBoundingClientRect().top)));
    const by = {};
    chips.forEach(e => {
      const pc = e._tc && e._tc.item && e._tc.item.rootPc;
      const top = Math.round(e.getBoundingClientRect().top);
      (by[pc] = by[pc] || { hc: new Set(), tops: [] });
      by[pc].hc.add(e._tc.hc);
      by[pc].tops.push(top);
    });
    const order = [...rows].sort((a, b) => a - b);
    const midTop = notes.length ? Math.round(notes[0].getBoundingClientRect().top) : null;
    const mid = midTop == null ? -1 : order.indexOf(midTop);
    let gap = '', split = '';
    Object.keys(by).forEach(pc => {
      // A root may spill into the next column. That is the layout, not a split bug.
      const idx = [...new Set(by[pc].tops.map(t => order.indexOf(t)))];
      const note = notes.find(n => n._tc && by[pc].hc.has(n._tc.hc));
      if (note) idx.push(order.indexOf(Math.round(note.getBoundingClientRect().top)));
      else if (mid >= 0 && idx.some(i => i < mid) && idx.some(i => i > mid)) idx.push(mid);
      idx.sort((a, b) => a - b);
      for (let i = 1; i < idx.length; i++) if (idx[i] !== idx[i - 1] + 1) gap += pc + ' ';
    });
    return { shares: g.querySelectorAll('.ss-share').length, rows: order.length, gap: gap.trim(), split: split.trim(), missing: chips.length < 11 };
  });
}

async function pairOrder(page) {
  return page.evaluate(() => {
    const chips = [...document.querySelectorAll('#suggest .ss-chip')].filter(e => getComputedStyle(e).display !== 'none' && !e.classList.contains('ss-off'));
    const rows = [...new Set(chips.map(e => Math.round(e.getBoundingClientRect().top)))].sort((a, b) => a - b);
    function isHappy(item) {
      if (!item) return true;
      const t = item.type, ext = item.extensions || {};
      if (t === 'minor' || t === 'dim' || t === 'sus2' || t === 'sus4' || ext.sus2 || ext.flat9 || ext.sharp9 || ext.flat5 || ext.sharp5) return false;
      return true;
    }
    const by = {};
    chips.forEach(e => {
      const item = e._tc && e._tc.item;
      if (!item) return;
      const share = e.closest('.ss-share');
      const stack = share ? [...share.children].indexOf(e) : 0;
      const rec = { happy: isHappy(item), row: rows.indexOf(Math.round(e.getBoundingClientRect().top)), stack };
      (by[item.rootPc] = by[item.rootPc] || []).push(rec);
    });
    const bad = [];
    Object.keys(by).forEach(pc => {
      by[pc].filter(x => x.happy).forEach(h => by[pc].filter(x => !x.happy).forEach(m => {
        if (h.row > m.row) bad.push({ bad: 'root ' + pc + ' major is below its minor' });
        else if (h.row === m.row && h.stack > m.stack) bad.push({ bad: 'root ' + pc + ' major follows its minor in a shared cell' });
      }));
    });
    return bad;
  });
}

async function chipBox(page) {
  return page.evaluate(() => {
    const vis = e => {
      if (e.classList.contains('ss-off')) return false;
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden') return false;
      const r = e.getBoundingClientRect();
      return r.width >= 1 && r.height >= 1;
    };
    const nodes = [...document.querySelectorAll('#suggest .ss-chip, #suggest .ss-note')].filter(vis);
    if (!nodes.length) return null;
    const g = document.getElementById('suggest');
    const hs = nodes.map(e => e.getBoundingClientRect().height);
    const rows = new Set(nodes.map(e => Math.round(e.getBoundingClientRect().top))).size;
    function minor(item) {
      if (!item) return false;
      const t = item.type, e = item.extensions || {};
      if (t === 'minor' || t === 'dim' || t === 'sus2' || t === 'sus4' || e.sus2) return true;
      if (e.flat9 || e.sharp9 || e.flat5 || e.sharp5) return true;
      return false;
    }
    const tops = { happy: [], minor: [] };
    nodes.forEach(e => {
      if (!e.classList.contains('ss-chip') || !e._tc || !e._tc.item) return;
      tops[minor(e._tc.item) ? 'minor' : 'happy'].push(e.getBoundingClientRect().top);
    });
    const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
    const gr = g ? g.getBoundingClientRect() : null;
    const over = gr ? nodes.filter(e => {
      const r = e.getBoundingClientRect();
      return r.top < gr.top - 1 || r.bottom > gr.bottom + 1;
    }).length : 0;
    return { min: Math.min(...hs), max: Math.max(...hs), mid: hs.reduce((a, b) => a + b, 0) / hs.length, happyTop: avg(tops.happy), minorTop: avg(tops.minor), gridH: g ? g.clientHeight : 0, rows: rows, over: over };
  });
}

async function chordNames(page) {
  return page.evaluate(() => {
    const names = [...document.querySelectorAll('#suggest .ss-chip')].filter(e => {
      if (e.classList.contains('ss-off')) return false;
      return getComputedStyle(e).display !== 'none';
    }).map(e => ((e.querySelector('.r') && e.querySelector('.r').textContent) || '') + ((e.querySelector('.q') && e.querySelector('.q').textContent) || ''));
    return [...new Set(names.map(s => s.replace(/\s+/g, '')))].sort();
  });
}

async function simpleChordParity(browser, port) {
  const sizes = [[360, 640], [384, 700], [412, 760], [412, 915], [780, 360], [820, 1180], [1180, 820], [780, 310], [780, 320], [844, 390], [915, 412], [1280, 800], [1440, 900]];
  const songs = [
    { name: 'D major', text: DMAJ_SONG, pc: 2, mode: 'major', style: 'lofi' },
    { name: 'All I Ask', text: LONG, pc: 4, mode: 'major', style: 'rnb' }
  ];
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 780, height: 360 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  ctx._flowPort = port;
  await ctx.addInitScript(() => { try { localStorage.clear(); localStorage.setItem('touchChord.tour.v1', 'done'); } catch (e) {} });
  const page = await ctx.newPage();
  page.context()._flowPort = port;
  const bad = [];
  const flowH = {};
  try {
    for (const [w, h] of sizes) {
      await page.setViewportSize({ width: w, height: h });
      const vp = w + 'x' + h;
      for (const song of songs) {
        const got = {};
        for (const mode of ['expert', 'simple']) {
          await boot(page, mode === 'expert' ? 'test=1&hour=21&expert=1' : 'test=1&hour=21');
          if (mode === 'simple') await toSimple(page);
          await page.evaluate(style => { const b = document.querySelector('#styles button[data-style="' + style + '"]'); if (b) b.click(); }, song.style);
          if (!(await loadSong(page, song.text))) { bad.push(vp + ' ' + song.name + ' did not load'); continue; }
          await page.evaluate(k => { if (window.__setKey) window.__setKey(k.pc, k.mode); }, song);
          await page.waitForTimeout(180);
          await showSong(page);
          got[mode] = await chordNames(page);
          const box = await chipBox(page);
          if (!box) bad.push(vp + ' ' + mode + ' ' + song.name + ' no chips');
          else if (box.max - box.min > 1.05) bad.push(vp + ' ' + mode + ' ' + song.name + ' height ' + box.min.toFixed(1) + '..' + box.max.toFixed(1));
          if (box && box.over) bad.push(vp + ' ' + mode + ' ' + song.name + ' ' + box.over + ' chips outside the grid');
          if (song.name === 'D major' && box) flowH[vp + mode] = box.mid;
          if (song.name === 'D major' && (vp === '780x360' || vp === '360x640' || vp === '780x310' || vp === '780x320') && box) {
            const order = await pairOrder(page);
            order.forEach(p => {
              if (p.bad) bad.push(vp + ' ' + mode + ' ' + p.bad);
            });
          }
          if (song.name === 'D major' && ['360x640', '780x360', '820x1180', '1180x820'].indexOf(vp) >= 0) {
            const stack = await rootStack(page);
            if (vp !== '780x360' && stack.shares) bad.push(vp + ' ' + mode + ' shared cell ' + stack.shares);
            if (stack.rows < 3 || stack.rows > 5) bad.push(vp + ' ' + mode + ' rows ' + stack.rows);
            if (stack.gap) bad.push(vp + ' ' + mode + ' gap ' + stack.gap);
            if (stack.missing) bad.push(vp + ' ' + mode + ' missing own cell');
          }
        }
        if (got.expert && got.simple && got.expert.join('|') !== got.simple.join('|')) {
          bad.push(vp + ' ' + song.name + ' simple ' + got.simple.join(',') + ' expert ' + got.expert.join(','));
        }
      }
    }
    for (const mode of ['simple', 'expert']) {
      const short = flowH['780x310' + mode], tall = flowH['820x1180' + mode];
      if (short && tall && Math.abs(short - tall) < 4) bad.push(mode + ' chip height did not change between 780x310 and 820x1180');
    }
    await page.setViewportSize({ width: 780, height: 360 });
    for (const mode of ['expert', 'simple']) {
      await boot(page, mode === 'expert' ? 'test=1&hour=21&expert=1' : 'test=1&hour=21');
      if (mode === 'simple') await toSimple(page);
      await page.evaluate(() => { const b = document.querySelector('#styles button[data-style="pop"]'); if (b) b.click(); });
      if (!(await loadSong(page, NORMAL_SONG))) { bad.push(mode + ' normal song did not load'); continue; }
      await page.evaluate(() => { if (window.__setKey) window.__setKey(0, 'major'); });
      await page.waitForTimeout(180);
      await showSong(page);
      const box = await chipBox(page);
      if (!box || box.happyTop == null || box.minorTop == null) bad.push(mode + ' normal song missing a band');
      else if (!(box.happyTop + 8 < box.minorTop)) bad.push(mode + ' majors not above minors');
    }
    await page.setViewportSize({ width: 780, height: 360 });
    for (const mode of ['expert', 'simple']) {
      await boot(page, mode === 'expert' ? 'test=1&hour=21&expert=1' : 'test=1&hour=21');
      if (mode === 'simple') await toSimple(page);
      await page.evaluate(() => { const b = document.querySelector('#styles button[data-style="pop"]'); if (b) b.click(); });
      if (!(await loadSong(page, FIT_SONG))) { bad.push(mode + ' fit song did not load'); continue; }
      await page.evaluate(() => { if (window.__setKey) window.__setKey(0, 'major'); });
      await page.waitForTimeout(180);
      await showSong(page);
      const pack = await page.evaluate(() => {
        const g = document.getElementById('suggest');
        if (g.scrollWidth > g.clientWidth + 4) return 'scrolls ' + g.scrollWidth + '/' + g.clientWidth;
        const chips = [...g.querySelectorAll('.ss-chip')].filter(e => getComputedStyle(e).display !== 'none' && !e.classList.contains('ss-off'));
        const rows = {};
        chips.forEach(e => {
          const r = e.getBoundingClientRect();
          const key = Math.round(r.top);
          let bucket = key;
          Object.keys(rows).forEach(k => { if (Math.abs(+k - key) < 8) bucket = +k; });
          if (!rows[bucket]) rows[bucket] = [];
          rows[bucket].push(r);
        });
        const wide = [];
        Object.keys(rows).forEach(k => {
          const rs = rows[k].sort((a, b) => a.left - b.left);
          const chipW = Math.max(...rs.map(r => r.width));
          for (let i = 1; i < rs.length; i++) {
            const gap = rs[i].left - rs[i - 1].right;
            if (gap > chipW + 8) wide.push(Math.round(gap) + 'px');
          }
        });
        return wide.length ? 'gap ' + wide.join(',') : '';
      });
      if (pack) bad.push(mode + ' fit ' + pack);
    }
  } catch (err) {
    bad.push(String(err && err.message || err).split('\n')[0].slice(0, 180));
  }
  await ctx.close();
  if (bad.length) bad.forEach(d => add('chord-set', 'simple-expert', [{ kind: 'chip', el: '#suggest', detail: d }]));
  console.log('chord-set  ' + bad.length + ' hits');
}

async function n77(page, vp) {
  if (vp !== '360x780') return;
  const bad = [];
  for (const mode of ['expert', 'simple']) {
    await boot(page, mode === 'expert' ? 'test=1&hour=21&expert=1' : 'test=1&hour=21');
    if (mode === 'simple') await toSimple(page);
    await page.evaluate(() => { const b = document.querySelector('#styles button[data-style="rnb"]'); if (b) b.click(); });
    if (!(await loadSong(page, LONG))) { bad.push(mode + ' All I Ask did not load'); continue; }
    await page.evaluate(() => { if (window.__setKey) window.__setKey(4, 'major'); });
    await page.waitForTimeout(200);
    await showSong(page);
    await page.evaluate(() => { if (window.__progApi) window.__progApi.next(); });
    await page.waitForTimeout(80);
    await page.evaluate(() => { if (window.__progApi) window.__progApi.next(); });
    await page.waitForTimeout(80);
    const armed = await page.evaluate(() => {
      const g = document.getElementById('suggest');
      if (g.scrollWidth <= g.clientWidth + 8) return { skip: true };
      if (!g.querySelector('.pg-on')) return { skip: false, lit: false };
      g.scrollLeft = 0;
      g.dispatchEvent(new Event('scroll'));
      return { skip: false, lit: true };
    });
    if (armed.skip) continue;
    if (!armed.lit) { bad.push(mode + ' playing highlight was already gone'); continue; }
    await page.waitForFunction(() => !document.querySelector('#suggest .pg-on'), { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(400);
    const left = await page.evaluate(() => document.getElementById('suggest').scrollLeft);
    if (left > 8) bad.push(mode + ' snapped back to ' + Math.round(left) + ' after the highlight cleared');
  }
  if (bad.length) add(vp, 'highlight-pan', bad.map(d => ({ kind: 'chip', el: '#suggest', detail: d })));
}

async function n75(page, vp) {
  const bad = [];
  if (vp === '360x780') {
    for (const mode of ['expert', 'simple']) {
      await boot(page, mode === 'expert' ? 'test=1&hour=21&expert=1' : 'test=1&hour=21');
      if (mode === 'simple') await toSimple(page);
      await page.evaluate(() => { const b = document.querySelector('#styles button[data-style="rnb"]'); if (b) b.click(); });
      if (!(await loadSong(page, LONG))) { bad.push(mode + ' All I Ask did not load'); continue; }
      await page.evaluate(() => { if (window.__setKey) window.__setKey(4, 'major'); });
      await page.waitForTimeout(200);
      await showSong(page);
      await page.evaluate(() => { if (window.__progApi) window.__progApi.next(); });
      await page.waitForTimeout(80);
      await page.evaluate(() => { if (window.__progApi) window.__progApi.next(); });
      await page.waitForTimeout(150);
      const stayed = await page.evaluate(() => {
        const g = document.getElementById('suggest');
        if (g.scrollWidth <= g.clientWidth + 8) return { skip: true };
        g.scrollLeft = 0;
        g.dispatchEvent(new Event('scroll'));
        return { skip: false };
      });
      if (!stayed.skip) {
        await page.waitForTimeout(250);
        const left = await page.evaluate(() => document.getElementById('suggest').scrollLeft);
        if (left > 8) bad.push(mode + ' grid snapped back to ' + Math.round(left));
        const played = await page.evaluate(() => {
          const g = document.getElementById('suggest');
          const chip = [...g.querySelectorAll('.ss-chip, .ss-note')].find(e => {
            if (getComputedStyle(e).display === 'none') return false;
            const r = e.getBoundingClientRect();
            const gr = g.getBoundingClientRect();
            return r.width > 8 && r.left >= gr.left - 1 && r.right <= gr.left + gr.width * 0.45;
          });
          if (!chip) return '';
          const before = document.getElementById('symbol').textContent;
          const r = chip.getBoundingClientRect();
          chip.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 9, clientX: r.left + 4, clientY: r.top + 4, button: 0 }));
          chip.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 9, clientX: r.left + 4, clientY: r.top + 4, button: 0 }));
          return before + '→' + document.getElementById('symbol').textContent;
        });
        if (played && played.split('→')[0] === played.split('→')[1]) bad.push(mode + ' far chord did not play (' + played + ')');
      }
    }
  }
  if (vp === '780x320') {
    await boot(page, 'test=1&hour=21&expert=1');
    if (!(await loadSong(page, DENSE35))) bad.push('share song did not load');
    else {
      await page.evaluate(() => { if (window.__setKey) window.__setKey(0, 'major'); });
      await page.waitForTimeout(200);
      await showSong(page);
      await page.waitForTimeout(200);
      const held = await page.evaluate(() => {
        const shares = [...document.querySelectorAll('#suggest .ss-share')].filter(s => s.scrollWidth > s.clientWidth + 8 && s.querySelector('.nxdot, .ss-chip'));
        const share = shares.find(s => s.querySelector('.nxdot')) || shares[0];
        if (!share) return null;
        share.dataset.panStay = '1';
        share.scrollLeft = share.scrollWidth;
        share.dispatchEvent(new Event('scroll'));
        return share.scrollLeft;
      });
      if (held == null) {
        const shares = await page.evaluate(() => document.querySelectorAll('#suggest .ss-share').length);
        if (shares) bad.push('song shared a cell');
      }
      else {
        await page.waitForTimeout(250);
        const after = await page.evaluate(() => {
          const share = document.querySelector('#suggest .ss-share[data-pan-stay="1"]');
          const end = share.scrollWidth - share.clientWidth;
          const chip = [...share.querySelectorAll('.ss-chip')].filter(e => getComputedStyle(e).display !== 'none').pop();
          const before = document.getElementById('symbol').textContent;
          if (chip) {
            const r = chip.getBoundingClientRect();
            chip.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 11, clientX: r.left + r.width / 2, clientY: r.top + 4, button: 0 }));
            chip.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 11, clientX: r.left + r.width / 2, clientY: r.top + 4, button: 0 }));
          }
          return { left: share.scrollLeft, end: end, before: before, after: document.getElementById('symbol').textContent, name: chip ? (chip.innerText || '').replace(/\s+/g, ' ').trim() : '' };
        });
        if (after.end - after.left > 8) bad.push('share snapped back to ' + Math.round(after.left) + ' of ' + Math.round(after.end));
        if (after.before === after.after) bad.push('revealed chord did not play (' + after.name + ')');
      }
    }
  }
  if (vp === '768x1024' || vp === '820x1180' || vp === '1180x820') {
    await boot(page, 'test=1&hour=21');
    await toSimple(page);
    if (!(await loadSong(page, LONG))) bad.push('lock song did not load');
    else {
      await page.evaluate(() => { if (window.__setKey) window.__setKey(5, 'major'); });
      await page.waitForTimeout(250);
      await showSong(page);
      await page.waitForTimeout(200);
      const lock = await page.evaluate(() => {
        const lk = document.getElementById('sbLock');
        if (!lk || lk.hidden || getComputedStyle(lk).display === 'none') return 'Lock is hidden';
        const br = lk.getBoundingClientRect();
        if (br.height < 44) return 'Lock is ' + Math.round(br.height) + 'px';
        const icon = lk.querySelector('svg');
        if (!icon) return 'Lock has no padlock';
        const ir = icon.getBoundingClientRect();
        if (ir.height < 8) return 'padlock is ' + Math.round(ir.height) + 'px';
        if (ir.top < br.top - 1 || ir.bottom > br.bottom + 1 || ir.left < br.left - 1 || ir.right > br.right + 1) return 'padlock is clipped';
        const hit = [...document.querySelectorAll('#suggest .ss-chip, #suggest .ss-note')].filter(e => {
          if (getComputedStyle(e).display === 'none') return false;
          const r = e.getBoundingClientRect();
          const w = Math.min(br.right, r.right) - Math.max(br.left, r.left);
          const h = Math.min(br.bottom, r.bottom) - Math.max(br.top, r.top);
          return w > 1 && h > 1;
        });
        return hit.length ? hit.length + ' chips under the Lock' : '';
      });
      if (lock) bad.push(lock);
    }
  }
  if (bad.length) add(vp, 'pan-stay', bad.map(d => ({ kind: 'chip', el: '#suggest', detail: d })));
}

async function n65to70(page, vp) {
  const bad = [];
  if (vp === '360x780') {
    await boot(page, 'test=1&hour=21&expert=1');
    await page.evaluate(() => { const b = document.querySelector('#styles button[data-style="rnb"]'); if (b) b.click(); });
    if (!(await loadSong(page, LONG))) bad.push('All I Ask did not load');
    else {
      await page.evaluate(() => { if (window.__setKey) window.__setKey(4, 'major'); });
      await page.waitForTimeout(250);
      await showSong(page);
      const n = await page.evaluate(() => (window.__prog && window.__prog.steps ? window.__prog.steps.length : 0));
      for (let i = 0; i < n; i++) {
        const off = await page.evaluate(chipInView);
        if (off) bad.push('step ' + i + ' ' + off);
        await page.evaluate(() => { if (window.__progApi) window.__progApi.next(); });
        await page.waitForTimeout(60);
      }
      const panned = await page.evaluate(() => {
        const g = document.getElementById('suggest');
        const note = g.querySelector('.ss-note');
        const room = g.scrollWidth - g.clientWidth;
        if (!note || room < 8) return { skip: true };
        const before = g.scrollLeft;
        // A leftward drag increases scrollLeft. If the grid is already at the
        // end, drag the other way so the check still sees the pan.
        const dir = (room - before) >= 8 ? -48 : 48;
        const r = note.getBoundingClientRect();
        note.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 3, clientX: r.left + 30, clientY: r.top + 8, button: 0 }));
        note.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 3, clientX: r.left + 30 + dir, clientY: r.top + 8, button: 0 }));
        note.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 3, clientX: r.left + 30 + dir, clientY: r.top + 8, button: 0 }));
        return { skip: false, delta: Math.abs(g.scrollLeft - before) };
      });
      if (!panned.skip && panned.delta < 8) bad.push('grid drag did not pan (' + panned.delta + ')');
    }
  }
  if (vp === '780x320' || vp === '780x360') {
    await boot(page, 'test=1&hour=21');
    await toSimple(page);
    await page.evaluate(() => { const b = document.querySelector('#styles button[data-style="rnb"]'); if (b) b.click(); });
    if (!(await loadSong(page, LONG))) bad.push('simple All I Ask did not load');
    else {
      await page.evaluate(() => { if (window.__setKey) window.__setKey(4, 'major'); });
      await page.waitForTimeout(250);
      await showSong(page);
      const squat = await page.evaluate(() => {
        const chips = [...document.querySelectorAll('#suggest .ss-chip')].filter(e => getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 1);
        const narrow = chips.filter(e => e.getBoundingClientRect().width + 0.5 < 44);
        const tiny = chips.filter(e => {
          const floor = e.classList.contains('tension') || e.classList.contains('dim') ? 13 : 15;
          return parseFloat(getComputedStyle(e).fontSize) + 0.2 < floor;
        });
        return { narrow: narrow.length, tiny: tiny.length, fw: chips.length ? Math.round(parseFloat(getComputedStyle(chips[0]).fontSize) * 10) / 10 : 0, w: chips.length ? Math.round(Math.min.apply(null, chips.map(e => e.getBoundingClientRect().width))) : 0 };
      });
      if (squat.narrow) bad.push(squat.narrow + ' simple chips under 44px (min ' + squat.w + ')');
      if (squat.tiny) bad.push(squat.tiny + ' simple labels under 15px (' + squat.fw + ')');
    }
  }
  if (vp === '780x320') {
    await boot(page, 'test=1&hour=21&expert=1');
    await page.evaluate(() => {
      const b = document.querySelector('#styles button[data-style="jazz"]');
      if (b) b.click();
      if (window.__setKey) window.__setKey(0, 'minor');
      const list = (window.__prog && window.__prog.list) || [];
      const i = list.findIndex(p => p.name === 'Jazz Andalusian' && !p.up);
      if (i >= 0 && window.__progApi) window.__progApi.set(i);
      const t = document.querySelector('#xTog button[data-v="prog"]');
      if (t && t.getAttribute('aria-selected') !== 'true') t.click();
      const listEl = document.getElementById('xPList');
      if (listEl) listEl.hidden = true;
    });
    await page.waitForTimeout(300);
    const badges = await page.evaluate(() => {
      const shown = e => getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 1;
      const bs = [...document.querySelectorAll('#suggest .pg-badge')].filter(shown);
      const hit = [];
      const rs = bs.map(e => e.getBoundingClientRect());
      for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
        const w = Math.min(rs[i].right, rs[j].right) - Math.max(rs[i].left, rs[j].left);
        const h = Math.min(rs[i].bottom, rs[j].bottom) - Math.max(rs[i].top, rs[j].top);
        if (w > 1 && h > 1) hit.push(bs[i].textContent + ' covers ' + bs[j].textContent);
      }
      return hit;
    });
    badges.forEach(d => bad.push('badge ' + d));
    if (!(await loadSong(page, DENSE35))) bad.push('share upload did not load');
    else {
      await page.evaluate(() => { if (window.__setKey) window.__setKey(0, 'major'); });
      await page.waitForTimeout(250);
      await showSong(page);
      const cues = await page.evaluate(() => {
        const share = [...document.querySelectorAll('#suggest .ss-share')].find(s => s.scrollWidth > s.clientWidth + 8);
        if (!share) return { missing: true };
        share.scrollLeft = 0;
        share.dispatchEvent(new Event('scroll'));
        const start = { l: share.classList.contains('ss-cue-l'), r: share.classList.contains('ss-cue-r') };
        share.scrollLeft = share.scrollWidth;
        share.dispatchEvent(new Event('scroll'));
        const end = { l: share.classList.contains('ss-cue-l'), r: share.classList.contains('ss-cue-r') };
        return { start: start, end: end };
      });
      if (cues.missing) {
        const shares = await page.evaluate(() => document.querySelectorAll('#suggest .ss-share').length);
        if (shares) bad.push('song shared a cell');
      }
      else {
        if (!cues.start.r || cues.start.l) bad.push('cue at start ' + JSON.stringify(cues.start));
        if (!cues.end.l || cues.end.r) bad.push('cue at end ' + JSON.stringify(cues.end));
      }
    }
    {
      const held = await page.evaluate(async () => {
        const chips = [...document.querySelectorAll('#suggest .ss-share .ss-chip')].filter(e => {
          if (getComputedStyle(e).display === 'none') return false;
          const share = e.closest('.ss-share');
          return share && share.scrollWidth > share.clientWidth + 8;
        });
        const g = chips[0];
        if (!g) return { missing: true };
        const other = [...document.querySelectorAll('#suggest .ss-chip')].find(e => e !== g && getComputedStyle(e).display !== 'none' && !e.closest('.ss-share'));
        if (other) {
          const o = other.getBoundingClientRect();
          other.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 4, clientX: o.left + 4, clientY: o.top + 4, button: 0 }));
          other.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 4, clientX: o.left + 4, clientY: o.top + 4, button: 0 }));
        }
        const before = document.getElementById('symbol').textContent;
        const r = g.getBoundingClientRect();
        g.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 5, clientX: r.left + 6, clientY: r.top + 6, button: 0 }));
        await new Promise(res => setTimeout(res, 160));
        const heldSym = document.getElementById('symbol').textContent;
        g.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 5, clientX: r.left + 6, clientY: r.top + 6, button: 0 }));
        const share = g.closest('.ss-share');
        share.scrollLeft = 0;
        const left0 = share.scrollLeft;
        const atDrag = document.getElementById('symbol').textContent;
        g.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 6, clientX: r.left + 6, clientY: r.top + 6, button: 0 }));
        g.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 6, clientX: r.left - 36, clientY: r.top + 6, button: 0 }));
        const dragged = document.getElementById('symbol').textContent;
        g.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 6, clientX: r.left - 36, clientY: r.top + 6, button: 0 }));
        return { before: before, heldSym: heldSym, atDrag: atDrag, dragged: dragged, pan: share.scrollLeft - left0 };
      });
      if (held.missing) {
        const shares = await page.evaluate(() => document.querySelectorAll('#suggest .ss-share').length);
        if (shares) bad.push('song shared a cell');
      }
      else {
        if (held.heldSym === held.before) bad.push('hold did not sound (' + held.heldSym + ')');
        if (held.dragged !== held.atDrag) bad.push('drag played ' + held.dragged);
        if (held.pan < 8) bad.push('share drag did not pan (' + held.pan + ')');
      }
    }
  }
  if (vp === '820x1180' || vp === '1180x820') {
    await boot(page, 'test=1&hour=21');
    await toSimple(page);
    if (!(await loadSong(page, DENSE35))) bad.push('tablet upload did not load');
    else {
      await page.evaluate(() => { if (window.__setKey) window.__setKey(0, 'major'); });
      await page.waitForTimeout(250);
      await showSong(page);
      const h = await page.evaluate(() => {
        const shown = e => getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 1;
        const share = [...document.querySelectorAll('#suggest .ss-share .ss-chip')].filter(shown);
        const solo = [...document.querySelectorAll('#suggest .ss-chip')].filter(e => shown(e) && !e.closest('.ss-share'));
        if (!share.length) return { missing: false, none: true };
        if (!solo.length) return { missing: true };
        const sh = share[0].getBoundingClientRect().height;
        const nh = solo[0].getBoundingClientRect().height;
        return { sh: Math.round(sh * 10) / 10, nh: Math.round(nh * 10) / 10 };
      });
      if (h.missing) bad.push('no shared and single chips');
      else if (h.none) { /* a song spills instead of sharing a cell */ }
      else if (Math.abs(h.sh - h.nh) > 1) bad.push('shared ' + h.sh + 'px vs neighbour ' + h.nh + 'px');
    }
  }
  if (bad.length) add(vp, 'grid-pan', bad.map(d => ({ kind: 'chip', el: '#suggest', detail: d })));
}

async function toSimple(page) {
  await page.evaluate(() => document.querySelector('.mode-chip').click());
  await page.waitForFunction(() => { const s = document.getElementById('modeSheet'); return s && !s.hidden; });
  await page.evaluate(() => document.querySelector('#msMode button[data-mode="simple"]').click());
  await page.waitForFunction(() => document.documentElement.classList.contains('simple') && !document.documentElement.classList.contains('expert'));
  await page.waitForTimeout(200);
}

async function songFaceMap(page) {
  return page.evaluate(() => {
    const moodOf = e => ['major', 'minor', 'tension', 'dim', 'color'].find(c => e.classList.contains(c)) || '';
    const map = {};
    [...document.querySelectorAll('#suggest .ss-chip')].forEach(e => {
      if (getComputedStyle(e).display === 'none' || !e.classList.contains('ss-song')) return;
      const name = (e.innerText || '').replace(/\s+/g, '');
      map[name] = moodOf(e) + (e.classList.contains('borrowed') ? ' borrowed' : '');
    });
    return map;
  });
}

async function compareSongFaces(page, vp) {
  const songs = [
    [LONG, 4, 'All I Ask']
  ];
  for (const [text, pc, title] of songs) {
    const read = async simple => {
      await boot(page, 'test=1&hour=21&expert=1');
      if (simple) await toSimple(page);
      await page.evaluate(() => { const b = document.querySelector('#styles button[data-style="rnb"]'); if (b) b.click(); });
      if (!(await loadSong(page, text))) return null;
      await page.evaluate(k => { if (window.__setKey) window.__setKey(k, 'major'); }, pc);
      await page.waitForTimeout(300);
      await showSong(page);
      return songFaceMap(page);
    };
    const expert = await read(false);
    const simple = await read(true);
    const bad = [];
    if (!expert || !simple) bad.push(title + ' did not load');
    else {
      const shared = Object.keys(expert).filter(name => Object.prototype.hasOwnProperty.call(simple, name));
      if (shared.length < 4) bad.push(title + ' only ' + shared.length + ' shared chords');
      shared.forEach(name => { if (expert[name] !== simple[name]) bad.push(title + ' ' + name + ' expert ' + expert[name] + ' simple ' + simple[name]); });
      if (title === 'All I Ask') {
        ['E/B', 'A/B'].forEach(name => {
          if (expert[name] !== 'major' || simple[name] !== 'major') bad.push(title + ' ' + name + ' expert ' + expert[name] + ' simple ' + simple[name]);
        });
      }
    }
    if (bad.length) add(vp, 'song face', bad.map(d => ({ kind: 'song', el: '#suggest', detail: d })));
  }
}

// The 11-chord D-major song from the iPad Safari report (reconstructed; Vinh has not confirmed the list).
const DM11_CHORDS = ['C', 'Dm7', 'E7', 'F', 'Gmaj7', 'Am7', 'Cm', 'Dm', 'Em7', 'Fm', 'Am'];
const DM11 = JSON.stringify({
  contractVersion: '1.3',
  songs: [{
    song: {
      title: 'Grey D', artist: 'QA', year: 2026,
      key: { tonic: 'D', mode: 'major', display: 'D major', confidence: 0.95, source: 'akor' },
      capo: 0,
      sources: [{ id: 'akor', url: 'https://example.com/grey-d', title: 'chart', kind: 'chord-chart' }]
    },
    timing: { bpm: 90, bpmConfidence: 0.8, timeSignature: '4/4', durationSeconds: 80, timingSource: 'from-source' },
    form: ['verse1'],
    sections: [{
      id: 'verse1', type: 'verse',
      bars: DM11_CHORDS.map((chord, i) => ({ bar: i + 1, chords: [{ beat: 1, chord, confidence: 0.9, source: 'akor' }] }))
    }]
  }]
});

// WebKit at the iPad sizes. Playwright's WebKit is Safari's layout engine, not iPadOS Safari.
// Equal chip heights (within 1px) and nothing off the page. Chord-grid internals stay with the grid rewrite.
async function webkitIpadChips(port) {
  let wk;
  try { wk = await webkit.launch(); }
  catch (err) {
    add('webkit', 'webkit-ipad', [{ kind: 'thrown', el: 'webkit', detail: String(err && err.message || err).split('\n')[0].slice(0, 160) }]);
    return;
  }
  const sizes = [[820, 1180], [1180, 820], [768, 1024], [834, 1194]];
  try {
    for (const [w, h] of sizes) {
      const vp = 'wk-' + w + 'x' + h;
      const ctx = await wk.newContext({ serviceWorkers: 'block', viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
      ctx._flowPort = port;
      await ctx.addInitScript(() => { try { localStorage.clear(); localStorage.setItem('touchChord.tour.v1', 'done'); } catch (e) {} });
      const page = await ctx.newPage();
      page.context()._flowPort = port;
      page.on('pageerror', e => add(vp, 'webkit-ipad', [{ kind: 'pageerror', el: 'window', detail: String(e).split('\n')[0].slice(0, 160) }]));
      for (const mode of ['expert', 'simple']) {
        const state = 'webkit-ipad-' + mode;
        try {
          await boot(page, 'test=1&hour=12&expert=1');
          if (mode === 'simple') await toSimple(page);
          await page.evaluate(() => { const b = document.querySelector('#styles button[data-style="lofi"]'); if (b) b.click(); });
          if (!(await loadSong(page, DM11))) {
            add(vp, state, [{ kind: 'load', el: 'grey-d', detail: mode + ' upload failed' }]);
            continue;
          }
          await page.evaluate(() => { if (window.__setKey) window.__setKey(2, 'major'); });
          await showSong(page);
          await page.waitForTimeout(300);
          const report = await page.evaluate(() => {
            const shown = e => {
              if (!e || e.hidden || (e.closest && e.closest('[hidden]'))) return false;
              const s = getComputedStyle(e);
              if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) === 0) return false;
              const r = e.getBoundingClientRect();
              return r.width >= 1 && r.height >= 1;
            };
            const chips = [...document.querySelectorAll('#suggest .ss-chip')].filter(shown);
            const hs = chips.map(e => e.getBoundingClientRect().height);
            const min = hs.length ? Math.min(...hs) : 0;
            const max = hs.length ? Math.max(...hs) : 0;
            const de = document.documentElement;
            const app = document.getElementById('app').getBoundingClientRect();
            const bad = [];
            if (chips.length < 11) bad.push('visible chips ' + chips.length);
            if (!hs.length || max - min > 1) bad.push('chip height ' + min.toFixed(2) + '–' + max.toFixed(2));
            if (de.scrollWidth > de.clientWidth + 1 || de.scrollHeight > de.clientHeight + 1) bad.push('page scrolls ' + (de.scrollWidth - de.clientWidth) + '×' + (de.scrollHeight - de.clientHeight));
            if (app.left < -1 || app.top < -1 || app.right > innerWidth + 1 || app.bottom > innerHeight + 1) bad.push('app outside ' + [app.left, app.top, app.right, app.bottom].map(n => Math.round(n)).join(','));
            const off = chips.filter(e => {
              const r = e.getBoundingClientRect();
              return r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1;
            });
            if (off.length) bad.push(off.length + ' chips outside the viewport');
            return { bad, n: chips.length, min, max, z: window.tcZoom };
          });
          const issues = report.bad.map(d => ({ kind: 'chip', el: '#suggest', detail: mode + ': ' + d }));
          if (Math.abs((report.z || 0) - 1) > 0.001) issues.push({ kind: 'zoom', el: 'html', detail: mode + ': zoom ' + report.z });
          const uneven = await page.evaluate(() => {
            const h = sel => {
              const e = document.querySelector(sel);
              if (!e) return null;
              const s = getComputedStyle(e);
              if (s.display === 'none' || s.visibility === 'hidden') return null;
              const r = e.getBoundingClientRect();
              return r.height > 1 ? r.height : null;
            };
            const de = document.documentElement;
            const port = de.classList.contains('lay-pad-port');
            const groups = de.classList.contains('expert')
              ? [['top', ['#xKey', '#xStyle', '#xModeChip', '#xHelp']],
                 ['transport', port ? ['#xTog', '#xNext', '#xPlay'] : ['#xNext', '#xPlay']],
                 ...(port ? [['rail', ['#sustainBtn', '#xSound', '#xFull']]] : []),
                 ['instrument', ['#gtrTabs button', '#xKeysChip']]]
              : [['top', ['header.topbar .mode-chip', '#howtoBtn', '#xTog']],
                 ['transport', ['#prog .pg-step', '#prog .pg-song']]];
            const bad = [];
            groups.forEach(([name, sels]) => {
              const hs = sels.map(h).filter(v => v != null);
              if (hs.length < 2) return;
              const min = Math.min.apply(null, hs), max = Math.max.apply(null, hs);
              if (max - min > 1) bad.push(name + ' ' + min.toFixed(1) + '–' + max.toFixed(1));
            });
            return bad;
          });
          uneven.forEach(d => issues.push({ kind: 'row', el: 'controls', detail: mode + ': ' + d }));
          const layout = await page.evaluate(MEASURE);
          for (const issue of layout) {
            const grid = (issue.el && (issue.el.indexOf('#suggest') >= 0 || issue.el.indexOf('ss-chip') >= 0))
              || (issue.detail && issue.detail.indexOf('#suggest') >= 0);
            if (grid && issue.kind !== 'viewport') continue;
            issues.push({ ...issue, detail: mode + ': ' + issue.detail });
          }
          add(vp, state, issues);
          if (issues.length) await shot(page, vp + ' ' + mode);
          else console.log(vp + ' ' + mode + '  chips ' + report.n + '  ' + report.min.toFixed(1) + '–' + report.max.toFixed(1) + '  zoom ' + report.z);
        } catch (err) {
          add(vp, state, [{ kind: 'thrown', el: 'runner', detail: String(err && err.message || err).split('\n')[0].slice(0, 180) }]);
          await shot(page, vp + ' ' + mode);
        }
      }
      await ctx.close();
    }
    await nowChipFonts(wk, port, 'wk');
  } finally {
    await wk.close();
  }
}

// 1024-wide iPad landscape, full height and with the toolbar showing (666).
// The Now chord and its notes stay readable in Song and in Progressions, and the song card keeps the row gap.
async function nowChipFonts(browser, port, tag) {
  for (const [w, h] of [[1024, 768], [1024, 666]]) {
    const vp = (tag ? tag + '-' : '') + w + 'x' + h;
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    ctx._flowPort = port;
    await ctx.addInitScript(() => { try { localStorage.clear(); localStorage.setItem('touchChord.tour.v1', 'done'); } catch (e) {} });
    const page = await ctx.newPage();
    page.context()._flowPort = port;
    try {
      await boot(page, 'test=1&hour=12&expert=1');
      if (!(await loadSong(page, ANH))) add(vp, 'now-chip', [{ kind: 'song', el: 'upload', detail: 'Anh did not load' }]);
      for (const mode of ['song', 'prog']) {
        await page.evaluate(mode => {
          const b = document.querySelector('#xTog button[data-v="' + mode + '"]');
          if (b) b.click();
        }, mode);
        await page.waitForTimeout(120);
        const bad = await page.evaluate(mode => {
          const px = e => parseFloat(getComputedStyle(e).fontSize);
          const out = [];
          const sym = document.getElementById('symbol');
          const tones = document.getElementById('tones');
          const now = document.querySelector('.now-card');
          const src = document.getElementById('xSrc');
          if (!sym || !tones || !now || !src) return [mode + ' missing Now chip'];
          const chord = px(sym), notes = px(tones);
          if (chord < 20) out.push(mode + ' chord ' + chord.toFixed(1) + 'px');
          if (notes < 11) out.push(mode + ' notes ' + notes.toFixed(1) + 'px');
          const gap = src.getBoundingClientRect().left - now.getBoundingClientRect().right;
          const rowGap = parseFloat(getComputedStyle(document.getElementById('app')).columnGap) || parseFloat(getComputedStyle(document.getElementById('app')).gap) || 0;
          if (gap + 1 < rowGap) out.push(mode + ' gap ' + gap.toFixed(1) + ' < ' + rowGap.toFixed(1));
          const sus = document.getElementById('sustainBtn');
          if (sus && sus.getBoundingClientRect().left > document.documentElement.clientWidth / 2) out.push(mode + ' Sustain is not on the left');
          return out;
        }, mode);
        add(vp, 'now-chip', bad.map(d => ({ kind: 'row', el: 'now-card', detail: d })));
      }
      const n = hits.filter(x => x.vp === vp && x.state === 'now-chip').length;
      if (n) await shot(page, vp + ' now-chip');
      console.log(vp + ' now-chip  ' + n + ' hits');
    } catch (err) {
      add(vp, 'now-chip', [{ kind: 'thrown', el: 'runner', detail: String(err && err.message || err).split('\n')[0].slice(0, 180) }]);
    }
    await ctx.close();
  }
}

const known = existsSync(KNOWN_PATH) ? JSON.parse(readFileSync(KNOWN_PATH, 'utf8')) : [];

let srv;
try {
  srv = await listen(0);
} catch (err) {
  console.error(err);
  process.exit(1);
}
const port = srv.address().port;
const browser = await chromium.launch();
const t0 = Date.now();
try {
  for (const [w, h] of VPS) {
    const vp = w + 'x' + h;
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    ctx._flowPort = port;
    await ctx.addInitScript(() => { try { localStorage.clear(); localStorage.setItem('touchChord.tour.v1', 'done'); } catch (e) {} });
    const page = await ctx.newPage();
    page.context()._flowPort = port;
    page.on('pageerror', e => add(vp, 'pageerror', [{ kind: 'pageerror', el: 'window', detail: String(e).split('\n')[0].slice(0, 160) }]));
    for (const pass of [expertPass, simplePass, kidsPass]) {
      try { await pass(page, vp); }
      catch (err) {
        add(vp, pass.name, [{ kind: 'thrown', el: 'runner', detail: String(err && err.message || err).split('\n')[0].slice(0, 180) }]);
        await shot(page, vp + ' ' + pass.name);
      }
    }
    if (vp === '412x915' || vp === '360x640') {
      try { await songStress(page, vp); }
      catch (err) {
        add(vp, 'song-stress', [{ kind: 'thrown', el: 'runner', detail: String(err && err.message || err).split('\n')[0].slice(0, 180) }]);
      }
    }
    if (DENSE_VPS.has(vp)) {
      try { await denseUpload(page, vp); }
      catch (err) {
        add(vp, 'dense-upload', [{ kind: 'thrown', el: 'runner', detail: String(err && err.message || err).split('\n')[0].slice(0, 180) }]);
      }
    }
    if (vp === '360x640' || vp === '384x700' || vp === '780x360') {
      try { await columnKeys(page, vp); }
      catch (err) {
        add(vp, 'columns', [{ kind: 'thrown', el: 'runner', detail: String(err && err.message || err).split('\n')[0].slice(0, 180) }]);
      }
      try { await allIAskCols(page, vp); }
      catch (err) {
        add(vp, 'columns', [{ kind: 'thrown', el: 'runner', detail: String(err && err.message || err).split('\n')[0].slice(0, 180) }]);
      }
    }
    if (vp === '820x1180' || vp === '1180x820') {
      try { await padFlow(page, vp); }
      catch (err) {
        add(vp, 'pad-flow', [{ kind: 'thrown', el: 'runner', detail: String(err && err.message || err).split('\n')[0].slice(0, 180) }]);
      }
    }
    if (vp === '360x640' || vp === '384x700' || vp === '412x760' || vp === '412x915' || vp === '780x360' || vp === '820x1180' || vp === '1180x820') {
      try { await octaveGrid(page, vp); }
      catch (err) {
        add(vp, 'octave', [{ kind: 'thrown', el: 'runner', detail: String(err && err.message || err).split('\n')[0].slice(0, 180) }]);
      }
    }
    if (vp === '412x915' || vp === '780x360') {
      try { await gapOverlap(page, vp); }
      catch (err) {
        add(vp, 'gap-overlap', [{ kind: 'thrown', el: 'runner', detail: String(err && err.message || err).split('\n')[0].slice(0, 180) }]);
      }
      try { await columnAlign(page, vp); }
      catch (err) {
        add(vp, 'columns', [{ kind: 'thrown', el: 'runner', detail: String(err && err.message || err).split('\n')[0].slice(0, 180) }]);
      }
    }
    if (vp === '780x360') {
      try { await n58Prog(page, vp); }
      catch (err) {
        add(vp, 'n58', [{ kind: 'thrown', el: 'runner', detail: String(err && err.message || err).split('\n')[0].slice(0, 180) }]);
      }
      try { await dooWopLand(page, vp); }
      catch (err) {
        add(vp, 'doowop-land', [{ kind: 'thrown', el: 'runner', detail: String(err && err.message || err).split('\n')[0].slice(0, 180) }]);
      }
    }
    if (vp === '360x780' || vp === '780x360' || vp === '820x1180' || vp === '1180x820') {
      try { await n77(page, vp); }
      catch (err) {
        add(vp, 'highlight-pan', [{ kind: 'thrown', el: 'runner', detail: String(err && err.message || err).split('\n')[0].slice(0, 180) }]);
      }
      try { await n75(page, vp); }
      catch (err) {
        add(vp, 'pan-stay', [{ kind: 'thrown', el: 'runner', detail: String(err && err.message || err).split('\n')[0].slice(0, 180) }]);
      }
      try { await n71(page, vp); }
      catch (err) {
        add(vp, 'next-dot', [{ kind: 'thrown', el: 'runner', detail: String(err && err.message || err).split('\n')[0].slice(0, 180) }]);
      }
      try { await n65to70(page, vp); }
      catch (err) {
        add(vp, 'grid-pan', [{ kind: 'thrown', el: 'runner', detail: String(err && err.message || err).split('\n')[0].slice(0, 180) }]);
      }
    }
    if (vp === '412x915') {
      try { await compareSongFaces(page, vp); }
      catch (err) {
        add(vp, 'song face', [{ kind: 'thrown', el: 'runner', detail: String(err && err.message || err).split('\n')[0].slice(0, 180) }]);
      }
    }
    await ctx.close();
    console.log(vp + '  ' + hits.filter(x => x.vp === vp).length + ' hits');
  }
  {
    const vp = '780x310';
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 780, height: 310 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    ctx._flowPort = port;
    await ctx.addInitScript(() => { try { localStorage.clear(); localStorage.setItem('touchChord.tour.v1', 'done'); } catch (e) {} });
    const page = await ctx.newPage();
    page.context()._flowPort = port;
    try { await dooWopLand(page, vp); }
    catch (err) {
      add(vp, 'doowop-land', [{ kind: 'thrown', el: 'runner', detail: String(err && err.message || err).split('\n')[0].slice(0, 180) }]);
    }
    await ctx.close();
  }
  for (const [w, h] of [[780, 310], [780, 320], [844, 390], [915, 412]]) {
    const vp = w + 'x' + h;
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    ctx._flowPort = port;
    await ctx.addInitScript(() => { try { localStorage.clear(); localStorage.setItem('touchChord.tour.v1', 'done'); } catch (e) {} });
    const page = await ctx.newPage();
    page.context()._flowPort = port;
    try { await n58Prog(page, vp); }
    catch (err) {
      add(vp, 'n58', [{ kind: 'thrown', el: 'runner', detail: String(err && err.message || err).split('\n')[0].slice(0, 180) }]);
    }
    try { await columnKeys(page, vp); }
    catch (err) {
      add(vp, 'columns', [{ kind: 'thrown', el: 'runner', detail: String(err && err.message || err).split('\n')[0].slice(0, 180) }]);
    }
    if (vp === '780x310' || vp === '780x320' || vp === '844x390' || vp === '915x412') {
      try { await octaveGrid(page, vp); }
      catch (err) {
        add(vp, 'octave', [{ kind: 'thrown', el: 'runner', detail: String(err && err.message || err).split('\n')[0].slice(0, 180) }]);
      }
    }
    if (vp === '780x320' || vp === '844x390') {
      try { await gapOverlap(page, vp); }
      catch (err) {
        add(vp, 'gap-overlap', [{ kind: 'thrown', el: 'runner', detail: String(err && err.message || err).split('\n')[0].slice(0, 180) }]);
      }
    }
    if (vp === '780x320') {
      try { await n75(page, vp); }
      catch (err) {
        add(vp, 'pan-stay', [{ kind: 'thrown', el: 'runner', detail: String(err && err.message || err).split('\n')[0].slice(0, 180) }]);
      }
      try { await n71(page, vp); }
      catch (err) {
        add(vp, 'next-dot', [{ kind: 'thrown', el: 'runner', detail: String(err && err.message || err).split('\n')[0].slice(0, 180) }]);
      }
      try { await n65to70(page, vp); }
      catch (err) {
        add(vp, 'grid-pan', [{ kind: 'thrown', el: 'runner', detail: String(err && err.message || err).split('\n')[0].slice(0, 180) }]);
      }
    }
    if (vp === '780x320') {
      try { await allIAskCols(page, vp); }
      catch (err) {
        add(vp, 'columns', [{ kind: 'thrown', el: 'runner', detail: String(err && err.message || err).split('\n')[0].slice(0, 180) }]);
      }
    }
    await ctx.close();
  }
  for (const [w, h] of [[1280, 800], [1440, 900]]) {
    const vp = w + 'x' + h;
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    ctx._flowPort = port;
    await ctx.addInitScript(() => { try { localStorage.clear(); localStorage.setItem('touchChord.tour.v1', 'done'); } catch (e) {} });
    const page = await ctx.newPage();
    page.context()._flowPort = port;
    try { await padFlow(page, vp); }
    catch (err) {
      add(vp, 'pad-flow', [{ kind: 'thrown', el: 'runner', detail: String(err && err.message || err).split('\n')[0].slice(0, 180) }]);
    }
    await ctx.close();
    console.log(vp + '  ' + hits.filter(x => x.vp === vp).length + ' hits');
  }
  {
    const vp = '768x1024';
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 768, height: 1024 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    ctx._flowPort = port;
    await ctx.addInitScript(() => { try { localStorage.clear(); localStorage.setItem('touchChord.tour.v1', 'done'); } catch (e) {} });
    const page = await ctx.newPage();
    page.context()._flowPort = port;
    try { await gapOverlap(page, vp); }
    catch (err) {
      add(vp, 'gap-overlap', [{ kind: 'thrown', el: 'runner', detail: String(err && err.message || err).split('\n')[0].slice(0, 180) }]);
    }
    try { await n71(page, vp); }
    catch (err) {
      add(vp, 'next-dot', [{ kind: 'thrown', el: 'runner', detail: String(err && err.message || err).split('\n')[0].slice(0, 180) }]);
    }
    try { await n75(page, vp); }
    catch (err) {
      add(vp, 'pan-stay', [{ kind: 'thrown', el: 'runner', detail: String(err && err.message || err).split('\n')[0].slice(0, 180) }]);
    }
    await ctx.close();
    console.log(vp + '  ' + hits.filter(x => x.vp === vp).length + ' hits');
  }
  await simpleChordParity(browser, port);
  await ipadGrid(browser, port);
  for (const [w, h] of [[780, 310], [780, 320], [844, 390], [915, 412], [768, 1024], [834, 1194], [1024, 768], [1194, 834], [1280, 800], [1440, 900]]) {
    const vp = w + 'x' + h;
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: w, height: h }, hasTouch: w < 1300, isMobile: w < 1300, deviceScaleFactor: 1 });
    ctx._flowPort = port;
    await ctx.addInitScript(() => { try { localStorage.clear(); localStorage.setItem('touchChord.tour.v1', 'done'); } catch (e) {} });
    const page = await ctx.newPage();
    page.context()._flowPort = port;
    try { await simpleCover(page, vp); }
    catch (err) {
      add(vp, 'simple-cover', [{ kind: 'thrown', el: 'runner', detail: String(err && err.message || err).split('\n')[0].slice(0, 180) }]);
    }
    await ctx.close();
    console.log(vp + ' simple  ' + hits.filter(x => x.vp === vp && x.state === 'simple-rows').length + ' hits');
  }
  await nowChipFonts(browser, port);
  await webkitIpadChips(port);
} finally {
  await browser.close();
  srv.close();
}

function covers(k, hit) {
  if (k.vp && k.vp !== hit.vp) return false;
  if (k.state && k.state !== hit.state) return false;
  if (k.kind && k.kind !== hit.kind) return false;
  if (k.el && hit.el.indexOf(k.el) < 0) return false;
  if (k.detail && hit.detail.indexOf(k.detail) < 0) return false;
  return true;
}
const fresh = hits.filter(h => !known.some(k => covers(k, h)));
const stale = known.filter(k => !hits.some(h => covers(k, h))).map(k => k.id);

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'flow-audit.json'), JSON.stringify({ hits, fresh, stale }, null, 2));

const sec = ((Date.now() - t0) / 1000).toFixed(1);
console.log(`flow-layout: ${hits.length} hits, ${fresh.length} new, ${stale.length} stale known, ${known.length} known, ${sec}s`);
const show = list => {
  for (const h of list.slice(0, 80)) console.log('  ' + h.vp + '  ' + h.state + '  ' + h.kind + '  ' + h.el + '  ' + h.detail);
  if (list.length > 80) console.log('  … ' + (list.length - 80) + ' more in tests/ci/out/flow-audit.json');
};
if (AUDIT) {
  console.log('AUDIT all hits:');
  show(hits);
  process.exit(0);
}
if (fresh.length || stale.length) {
  if (fresh.length) { console.log('NEW'); show(fresh); }
  if (stale.length) console.log('STALE ' + stale.join(', '));
  process.exit(1);
}
console.log('flow-layout: pass');
