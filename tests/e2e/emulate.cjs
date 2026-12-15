// Preload (node -r ./emulate.cjs): every Playwright context opens with phone emulation at the viewport the test
// asks for: deviceScaleFactor 3, isMobile, hasTouch (never --window-size).
// Also: after any navigation to a ?test=1 URL, wait until the test hooks (js/test-hooks.js, a dynamic import that
// sets window.__tcTest) are installed, instead of relying on the tests' fixed sleeps (slow CI runners).
const pw = require('playwright-core');
const isTest = u => { try { return /[?&]test=1(&|$)/.test(new URL(u).search); } catch (e) { return false; } };
async function hooksReady(p) {
  if (!isTest(p.url())) return;
  try { await p.waitForFunction(() => !!window.__tcTest, null, { timeout: 30000 }); }
  catch (e) { throw new Error('test hooks (?test=1) not installed within 30 s at ' + p.url() + ': ' + e.message); }
}
function wrapPage(p) {
  if (p.__tcWrapped) return p; p.__tcWrapped = true;
  for (const m of ['goto', 'reload']) {
    const orig = p[m].bind(p);
    p[m] = async (...a) => { const r = await orig(...a); await hooksReady(p); return r; };
  }
  return p;
}
function wrapContext(c) {
  const np = c.newPage.bind(c);
  c.newPage = async () => wrapPage(await np());
  return c;
}
const launch = pw.chromium.launch.bind(pw.chromium);
pw.chromium.launch = async function (o) {
  o = Object.assign({}, o); if (!o.executablePath) delete o.executablePath;
  const b = await launch(o); const nc = b.newContext.bind(b); const bnp = b.newPage.bind(b);
  b.newContext = async opts => wrapContext(await nc(Object.assign({ viewport: { width: 360, height: 780 } }, opts, { deviceScaleFactor: 3, isMobile: true, hasTouch: true })));
  b.newPage = async opts => wrapPage(await bnp(Object.assign({ viewport: { width: 360, height: 780 } }, opts, { deviceScaleFactor: 3, isMobile: true, hasTouch: true })));
  return b;
};
