import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('method boxes keep the muted description color off both kinds of chips', () => {
  const css = readFileSync('src/styles/global.css', 'utf8');
  const boxes = readFileSync('src/components/MethodBoxes.astro', 'utf8');
  assert.doesNotMatch(css, /\.caja\s+li\s+span\s*\{[^}]*\bcolor\s*:/);
  assert.match(css, /\.chip--riesgo\s*\{[^}]*color:\s*#fff;/);
  assert.match(css, /\.caja__detalle\s*\{[^}]*color:\s*var\(--suave\)/);
  assert.equal(boxes.match(/class="caja__detalle"/g)?.length, 2);
});
