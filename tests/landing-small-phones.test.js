/** The welcome page must not scroll sideways on phones down to 320px wide. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('welcome page on small phones', () => {
  it('drops the global header padding so Sign In stays on screen', () => {
    const css = readFileSync('src/features/landing/landing.css', 'utf8');
    const small = css.slice(css.indexOf('@media (max-width: 480px)'));
    expect(small).toMatch(/\.spark-nav \{ padding: 0; \}/);
    expect(small).toMatch(/min-height: 44px;[^}]*white-space: nowrap/);
  });

  it('never gives a card grid a column wider than a 320px phone', () => {
    for (const file of ['landing.css', 'SparkLandingPage.jsx']) {
      const source = readFileSync(`src/features/landing/${file}`, 'utf8');
      for (const [, px] of source.matchAll(/minmax\((\d+)px/g)) expect(Number(px)).toBeLessThan(280);
    }
  });
});
