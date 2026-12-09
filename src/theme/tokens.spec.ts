import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const tokensCss = readFileSync(resolve(process.cwd(), 'src/theme/tokens.css'), 'utf8');
const darkCss = readFileSync(resolve(process.cwd(), 'src/theme/dark.css'), 'utf8');

const NEW_TOKENS = [
  '--app-link', '--app-active-bg', '--app-active-text', '--app-active-border',
  '--app-ok-bg', '--app-ok-text', '--app-ok', '--app-bad-bg', '--app-bad-text', '--app-bad',
  '--app-bad-border', '--app-warn-bg', '--app-warn-text', '--app-warn-border', '--app-ai-bg',
  '--app-ai-border', '--app-ai-text', '--app-neutral-bg', '--app-neutral-text', '--app-candle-up',
  '--app-candle-down', '--app-chart-bg', '--app-chart-grid', '--app-chart-zone', '--app-chart-ma',
];

function parse(css: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const m of css.matchAll(/(--[\w-]+):\s*([^;]+);/g)) {
    map.set(m[1], m[2].trim());
  }
  return map;
}

function lum(hex: string): number {
  const n = hex.replace('#', '');
  const c = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255).map((v) =>
    v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

function ratio(a: string, b: string): number {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

const PAIRS: [string, string][] = [
  ['--app-text', '--app-bg'],
  ['--app-text-muted', '--app-surface'],
  ['--app-ok-text', '--app-ok-bg'],
  ['--app-bad-text', '--app-bad-bg'],
  ['--app-warn-text', '--app-warn-bg'],
  ['--app-ai-text', '--app-ai-bg'],
  ['--app-control-on-primary', '--app-primary'],
];

describe('theme tokens', () => {
  const themes: [string, Map<string, string>][] = [
    ['light', parse(tokensCss)],
    ['dark', parse(darkCss)],
  ];

  for (const [name, tokens] of themes) {
    it(`${name}: có đủ token trạng thái`, () => {
      for (const t of NEW_TOKENS) {
        expect(tokens.has(t), t).toBe(true);
      }
    });

    it(`${name}: cặp chữ/nền đạt tương phản AA`, () => {
      for (const [fg, bg] of PAIRS) {
        const f = tokens.get(fg) ?? '';
        const b = tokens.get(bg) ?? '';
        expect(ratio(f, b), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
      }
    });
  }
});
