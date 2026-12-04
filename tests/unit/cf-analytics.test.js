// Cloudflare Web Analytics: the cookieless beacon ships with the site token, just before </body>.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');

test('Cloudflare beacon is in index.html with the site token, right before </body>', () => {
  const m = html.match(/<script[^>]*src='https:\/\/static\.cloudflareinsights\.com\/beacon\.min\.js'[^>]*data-cf-beacon='([^']+)'[^>]*><\/script>/);
  assert.ok(m, 'beacon script missing');
  assert.equal(JSON.parse(m[1]).token, 'b87df3bd37c14d32826eeca1a9828748');
  assert.match(html, /<!-- End Cloudflare Web Analytics -->\s*<\/body>/);
  assert.equal(html.split('beacon.min.js').length, 2, 'beacon must appear once');
});
