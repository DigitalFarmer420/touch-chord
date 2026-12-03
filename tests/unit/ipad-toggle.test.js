// iPad piano header: Piano, Guitar and Octave are 52px with 8px of room.
// Phone landscape keeps the 28px strip. Kids is not in this file.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../../css/guitar.css', import.meta.url), 'utf8');

test('iPad piano header is 52px with 8px of padding and a gap between the tabs', () => {
  assert.match(css, /html\.expert\.lay-pad-port:not\(\.kv\) #app,\s*html\.expert\.lay-pad-land:not\(\.kv\):not\(\.gtr\) #app \{ --x-kh: 68px; \}/);
  const block = css.match(/html\.expert\.lay-pad-port:not\(\.kv\) \.gtr-tabs,[\s\S]*?font-size: 20px;\n\}/);
  assert.ok(block, 'pad tab rules');
  assert.match(block[0], /top: 8px;/);
  assert.match(block[0], /left: 8px;/);
  assert.match(block[0], /height: 52px;/);
  assert.match(block[0], /gap: 6px;/);
  assert.match(css, /#xKeysChip,\s*html\.expert\.lay-pad-land:not\(\.kv\):not\(\.gtr\) #xKeysChip \{\s*top: 8px !important;\s*right: 8px !important;\s*height: 52px !important;/);
});

test('phone landscape piano tabs stay a 28px strip', () => {
  assert.match(css, /html\.expert:not\(\.kv\)\.lay-phone-land:not\(\.gtr\) \.gtr-tabs \{\s*top: 4px;\s*left: 4px;\s*right: auto;\s*width: 132px;\s*height: 28px;\s*min-height: 28px;\s*\}/);
  assert.doesNotMatch(css, /lay-phone-port[^{]*\.gtr-tabs[\s\S]{0,120}height: 52px/);
  assert.doesNotMatch(css, /lay-phone-land:not\(\.gtr\) \.gtr-tabs[\s\S]{0,160}height: 52px/);
});
