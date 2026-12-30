// @vitest-environment node
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const dir = 'src/features/skyline/';
const read = (f) => readFileSync(dir + f, 'utf8');
const block = (css, start) => { const at = css.indexOf(start); return css.slice(at, css.indexOf('}', at)); };
const colours = (text) => Object.fromEntries([...text.matchAll(/(--(?:ls|sky|gh)-[a-z0-9-]+):\s*(#[0-9a-f]{3,6})/g)].map((m) => [m[1], m[2]]));
const light = colours(block(read('skyline.css'), '.ls-shell.sky-shell {'));
const dark = colours(block(read('skylineDark.css'), ':root[data-theme="dark"] .ls-shell.sky-shell {'));
const lum = (hex) => {
  const h = hex.length === 4 ? hex.replace(/[0-9a-f]/g, '$&$&') : hex;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

describe('Skyline in dark', () => {
  it('gives every light colour a dark one', () => {
    expect(Object.keys(light).length).toBeGreaterThan(20);
    expect(Object.keys(light).filter((name) => !dark[name])).toEqual([]);
  });

  it.each([['light', light], ['dark', dark]])('keeps words readable in %s', (_, c) => {
    for (const [words, surface] of [
      ['--ls-ink', '--sky-page'], ['--ls-ink', '--sky-card'], ['--ls-ink-2', '--sky-page'], ['--ls-ink-2', '--sky-card'], ['--ls-ink-2', '--ls-lilac'],
      ['--ls-purple', '--sky-page'], ['--ls-purple', '--sky-card'], ['--sky-warm-ink', '--sky-warm'], ['--sky-blue-ink', '--sky-card'], ['--sky-blue-deep', '--sky-blue'], ['--sky-off-ink', '--sky-off'], ['--sky-teal-deep', '--sky-teal']
    ]) expect(contrast(c[words], c[surface]), `${words} on ${surface}`).toBeGreaterThanOrEqual(4.5);
    for (const fill of ['--sky-fill', '--sky-fill-hover', '--sky-chip']) expect(contrast('#ffffff', c[fill]), `white on ${fill}`).toBeGreaterThanOrEqual(4.5);
  });

  it('follows the learner’s Settings choice instead of fixing a page to light', () => {
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.jsx'))) expect(read(file), file).not.toContain('data-theme="light"');
  });
});

describe('mission stage names', () => {
  it('shows a name, not a bare number, when the stage title starts with one', async () => {
    const { shortStageName } = await import('../src/features/pbl/programs/ProgramDetail.jsx');
    expect(shortStageName('5. Prototype — Weeks 7–9: Walking Gait')).toBe('Prototype');
    expect(shortStageName('Stage 1: Discover and define')).toBe('Discover');
    expect(shortStageName('PROTOTYPE — Building the External Support System')).toBe('PROTOTYPE');
  });
});
