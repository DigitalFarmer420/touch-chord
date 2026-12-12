#!/usr/bin/env node
// Mode parity. Required on every pull request (the smoke job in pr-checks.yml and deploy-web.yml).
//
//   node tests/ci/mode-parity.spec.mjs
//
// Simple and Expert play the same chart of an uploaded song, so the song grid shows the same chips.
// Loads each fixture, then switches Expert -> Simple -> Expert on the live page (no reload) and compares the
// chip labels of the song grid after each switch. Viewports: 412x915, 915x412 and 1280x800.
// The Cloudflare analytics beacon is blocked, as in the other CI specs, so a test page never records a hit.

import { createServer } from 'node:http';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const FX = 'tests/fixtures/';
const SONGS = [['Anh Đã Ổn Hơn', FX + 'upload/anh-v13.json', 6], ['Morning (single)', FX + 'upload/diag-v12-single.json', 3], ['All I Ask', FX + 'songs/all-i-ask.json', 6]]
  .map(([name, file, min]) => ({ name, text: readFileSync(join(ROOT, file), 'utf8'), min }));
const SIZES = [[412, 915], [915, 412], [1280, 800]];
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };

const srv = createServer((q, res) => {
  const rel = decodeURIComponent((q.url || '/').split('?')[0]).replace(/^\/+/, '') || 'index.html';
  const file = normalize(join(ROOT, rel));
  if (!file.startsWith(ROOT) || !existsSync(file) || statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + srv.address().port + '/index.html?test=1&hour=21&expert=1';

async function setMode(page, mode) {
  await page.evaluate(() => document.querySelector('.mode-chip').click());
  await page.waitForFunction(() => { const s = document.getElementById('modeSheet'); return s && !s.hidden; });
  await page.evaluate(m => document.querySelector('#msMode button[data-mode="' + m + '"]').click(), mode);
  await page.waitForFunction(m => document.documentElement.classList.contains(m), mode);
  await page.waitForTimeout(500);
}

// The song chips on screen as labels (root + quality), sorted.
const labels = page => page.evaluate(() => {
  const g = document.getElementById('suggest');
  const text = e => ((e.querySelector('.r') || {}).textContent || '') + ((e.querySelector('.q') || {}).textContent || '') || e.textContent.trim();
  return [...g.querySelectorAll('.ss-chip')]
    .filter(e => !e.classList.contains('ss-off') && !e.classList.contains('ss-note') && !e.classList.contains('ss-jamextra') && e.getClientRects().length)
    .map(text).sort();
});

async function showSong(page) {
  await page.evaluate(() => {
    ['uploadPick', 'modeSheet', 'xScrim'].forEach(id => { const n = document.getElementById(id); if (n) n.hidden = true; });
    document.documentElement.classList.remove('x-sheet-on');
    const b = document.querySelector('#xTog button[data-v="song"]');
    if (b && !b.classList.contains('on') && b.getAttribute('aria-selected') !== 'true') b.click();
  });
  await page.waitForTimeout(300);
  await page.evaluate(() => { const p = document.getElementById('uploadPick'); if (p) p.hidden = true; });
}

const bad = [];
const browser = await chromium.launch(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {});
try {
  for (const [w, h] of SIZES) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    await ctx.route('**/*cloudflareinsights.com/**', r => r.abort());
    await ctx.addInitScript(() => { try { localStorage.clear(); localStorage.setItem('touchChord.tour.v1', 'done'); } catch (e) {} });
    const page = await ctx.newPage();
    page.on('pageerror', e => bad.push(w + 'x' + h + ' page error: ' + String(e).split('\n')[0].slice(0, 160)));
    for (const song of SONGS) {
      const tag = w + 'x' + h + ' ' + song.name;
      await page.goto(base, { waitUntil: 'load' });
      await page.waitForFunction(() => !document.documentElement.classList.contains('tc-boot') && document.querySelectorAll('#msMode button[data-mode]').length === 3, null, { timeout: 15000 });
      const ok = await page.evaluate(t => window.__upload && window.__upload.load(t), song.text);
      if (!ok || ok.ok === false) { bad.push(tag + ': did not load'); continue; }
      await page.waitForTimeout(350);
      const seen = {};
      for (const mode of ['expert', 'simple', 'expert']) {
        if (seen.n) await setMode(page, mode);
        seen.n = (seen.n || 0) + 1;
        await showSong(page);
        const got = await labels(page);
        (seen[mode] = seen[mode] || []).push(got);
        if (got.length < song.min) bad.push(tag + ' ' + mode + ': only ' + got.length + ' chips (' + got.join(',') + ')');
      }
      const first = seen.expert[0].join('|');
      if (seen.simple[0].join('|') !== first) bad.push(tag + ': simple [' + seen.simple[0].join(',') + '] expert [' + seen.expert[0].join(',') + ']');
      if (seen.expert[1].join('|') !== first) bad.push(tag + ': expert after the round trip [' + seen.expert[1].join(',') + '] was [' + seen.expert[0].join(',') + ']');
      console.log('ok  ' + tag + ' ' + seen.expert[0].length + ' chips');
    }
    await ctx.close();
  }
} catch (err) {
  bad.push(String(err && err.message || err).split('\n')[0].slice(0, 200));
}
await browser.close();
srv.close();
if (bad.length) { bad.forEach(b => console.error('FAIL ' + b)); console.error('mode-parity  ' + bad.length + ' hits'); process.exit(1); }
console.log('mode-parity  0 hits');
process.exit(0);
