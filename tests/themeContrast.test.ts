import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');

function luminance(hex: string): number {
  const channels = hex.match(/[\da-f]{2}/gi)!.map(value => parseInt(value, 16) / 255)
    .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

function contrast(a: string, b: string): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

test('secondary text tokens meet AA contrast on the base themes', () => {
  const tokens = [...css.matchAll(/--secondary-text:\s*#([\da-f]{6})/gi)].map(match => match[1]);
  assert.equal(tokens.length, 2);
  assert.ok(contrast(tokens[0], '0f172a') >= 4.5);
  assert.ok(contrast(tokens[1], 'f1f5f9') >= 4.5);
});

test('light theme primary action text meets AA contrast', () => {
  const match = css.match(/\.theme-light \.bg-emerald-500\s*\{\s*background-color:\s*#([\da-f]{6})/i);
  assert.ok(match);
  assert.ok(contrast(match[1], 'ffffff') >= 4.5);
});
