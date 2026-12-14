#!/usr/bin/env node
// Smoke set of the v112.3 Playwright suites, run against the site served from the repo root.
//   node tests/e2e/run.cjs            (CHROME=/path/to/chrome to use a local Chrome; default: Playwright's Chromium)
// Exit code 1 if any test reports a fail, crashes, or times out. Results: tests/e2e/out/*.json + *.log.
const { spawn, spawnSync } = require('child_process'); const fs = require('fs'); const path = require('path'); const http = require('http');
const ROOT = path.resolve(__dirname, '../..'); const OUT = path.join(__dirname, 'out'); const PORT = +(process.env.PORT || 8080);
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(process.env.SHOTS || '/tmp/tc-shots/s111', { recursive: true }); fs.mkdirSync((process.env.SHOTS || '/tmp/tc-shots') + '/s111', { recursive: true });
const SUITE = [   // [name, file, args]  (both phone sizes each: the tests loop 360x780 + 780x360 themselves or take the size)
  ['howto112', 'howto112.cjs', []], ['tour112', 'tour112.cjs', []], ['lyrfit111', 'lyrfit111.cjs', []],
  ['hints112-360', 'hints112.cjs', ['360x780']], ['hints112-780', 'hints112.cjs', ['780x360']],
  ['hints1121-360', 'hints1121.cjs', ['360x780']], ['hints1121-780', 'hints1121.cjs', ['780x360']],
  ['test111', 'test111.cjs', []], ['keysplit', 'keysplit.cjs', []],
  ['validate', 'validate.cjs', []],
  ['labelfit', 'labelfit.cjs', []],
  ['kbfix', 'kbfix.cjs', []],   // kb-fix: key-tap pitch / quality / snap-back + the user's Jazz Full state
  ['kbaccept-360-octave', 'kbaccept.cjs', ['360x780', 'octave']], ['kbaccept-360-full', 'kbaccept.cjs', ['360x780', 'full']],
  ['kbaccept-780-octave', 'kbaccept.cjs', ['780x360', 'octave']], ['kbaccept-780-full', 'kbaccept.cjs', ['780x360', 'full']],   // kb-fix acceptance matrix
  ['kidsascend', 'kidsascend.cjs', []],   // v112.9: Kids pads root position, rising in reading order, lit = sounded, Twinkle advance
  ['kidsgold', 'kidsgold.cjs', []],   // v112.10: Kids gold always wins: a pad never slides the gold key off the keys
  ['playoff', 'playoff.cjs', []],   // v112.11: Play along off = no guide (dot / chip marks hidden), MIDI, lit and layout identical ON vs OFF
  ['upload13', 'upload13.cjs', []],
  ['aipaste', 'aipaste.cjs', []],   // v3.2-ai-paste: ChatGPT / Grok answers with one slip load (real clipboard paste), double tap on Load, fixtures   // v112.12: Song Contract v1.3 upload (form order, length warning, chord tidy, JSON repair, honest messages)
  ['kidsview-360', 'kidsview.cjs', ['360x780']], ['kidsview-780', 'kidsview.cjs', ['780x360']],   // Kids redesign: the Kids view (Simple) at the four sizes
  ['kidsview-768', 'kidsview.cjs', ['768x1024']], ['kidsview-1024', 'kidsview.cjs', ['1024x768']], ['kidsview-820', 'kidsview.cjs', ['820x1180']],   // rd2: + iPad Air portrait
  ['kvaudio', 'kvaudio.cjs', []],   // Kids redesign: the Kids view's pads / keys / Next / Play sound exactly like the Kids style
  ['expert', 'expert.cjs', []],
  ['modeswitch-360', 'modeswitch.cjs', ['360x780']], ['modeswitch-412', 'modeswitch.cjs', ['412x915']], ['modeswitch-780', 'modeswitch.cjs', ['780x360']],   // rd5.1: every mode switch (after a reload in each mode) leaves one Kids screen, one gear   // Expert redesign: html.expert screen set (decisions 1-11), 360x780 + 780x360 + 820x1180 + 1180x820
  // rd6..rd17 (rd6.cjs .. rd17.cjs) are retired from this run (Dec 14): they pinned one-off redesign-round baselines
  // (RD9..RD13 env snapshots, the stashed Type control, two-chart uploads) that later approved changes replaced. The files stay
  // in tests/e2e/ to run by hand; their two real findings are issues #136 (Expert Day contrast) and #137 (Simple tablet lyric line).
];
const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.json': 'application/json', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); fs.createReadStream(f).pipe(r); });
function runAsync(cmd, args, o) { return new Promise(res => { const p = spawn(cmd, args, o); let out = '', err = '';
  p.stdout.on('data', d => out += d); p.stderr.on('data', d => err += d);
  const t = setTimeout(() => p.kill('SIGKILL'), o.timeout); p.on('close', c => { clearTimeout(t); res({ status: c, stdout: out, stderr: err }); }); }); }
function failsOf(o) { let n = 0; (function w(x, k) { if (Array.isArray(x)) { if (/^(fails?|errs)$/i.test(k)) n += x.length; else x.forEach(e => w(e)); } else if (x && typeof x === 'object') for (const kk in x) w(x[kk], kk); })(o); return n; }
// Parallel run: E2E_JOBS tests at a time (default: CPUs - 1, at most 4). Each test writes into its own folder
// (out/<name>/) so its result JSON is never confused with another test's; the longest tests start first.
const os = require('os');
const JOBS = Math.max(1, +(process.env.E2E_JOBS || Math.min(4, Math.max(1, os.cpus().length - 1))));
const WEIGHT = { 'kbaccept-360-octave': 9, 'kbaccept-360-full': 10, 'kbaccept-780-octave': 10, 'kbaccept-780-full': 10, playoff: 8, kbfix: 5 };
async function runOne(t) {
  const name = t[0], file = t[1], args = t[2];
  const dir = path.join(OUT, name); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const s = Date.now();
  const r = await runAsync(process.execPath, ['-r', path.join(__dirname, 'emulate.cjs'), path.join(__dirname, file)].concat(args), { cwd: __dirname, timeout: 25 * 60e3,
    env: Object.assign({}, process.env, { BASE: 'http://127.0.0.1:' + PORT + '/index.html', OUT: dir, SHOTS: process.env.SHOTS || '/tmp/tc-shots' }) });
  const log = (r.stdout || '') + (r.stderr || ''); fs.writeFileSync(path.join(dir, name + '.log'), log);
  const js = fs.readdirSync(dir).filter(f => f.endsWith('.json'));
  let fails = 0; for (const j of js) { try { fails += failsOf(JSON.parse(fs.readFileSync(path.join(dir, j), 'utf8'))); } catch (e) { fails++; } }
  const crashed = r.status !== 0 || r.error || /^(TypeError|ReferenceError|Error|.*TimeoutError)/m.test(log) || !js.length;
  const ok = !crashed && fails === 0;
  const row = (ok ? 'PASS' : 'FAIL') + ' ' + name.padEnd(14) + ' fails=' + fails + (crashed ? ' (crashed/no result: exit ' + r.status + ')' : '') + ' ' + ((Date.now() - s) / 1000).toFixed(0) + 's';
  console.log(row); if (!ok) console.log(log.slice(-1500));
  return { name, ok, row };
}
srv.listen(PORT, '127.0.0.1', async () => {
  const t0 = Date.now();
  const todo = SUITE.filter(t => !only || only.includes(t[0])).sort((x, y) => (WEIGHT[y[0]] || 1) - (WEIGHT[x[0]] || 1));
  console.log('e2e: ' + todo.length + ' tests, ' + JOBS + ' at a time');
  const res = []; let next = 0;
  await Promise.all(Array.from({ length: Math.min(JOBS, todo.length) }, async () => { while (next < todo.length) { const t = todo[next++]; res.push(await runOne(t)); } }));
  const order = SUITE.map(x => x[0]); res.sort((x, y) => order.indexOf(x.name) - order.indexOf(y.name));
  const bad = res.filter(x => !x.ok).length;
  console.log('---'); res.forEach(x => console.log(x.row));
  console.log('smoke: ' + (res.length - bad) + '/' + res.length + ' passed in ' + ((Date.now() - t0) / 60e3).toFixed(1) + ' min');
  srv.close(); process.exit(bad ? 1 : 0); });
