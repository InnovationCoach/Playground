import { describe, expect, it } from 'vitest';
import { generateCopilotResult } from '../src/features/tinker/copilotGenerator.js';

// Learner feedback: "Anything you ask it, it just makes a ring of 12 cylinders."
describe('Tinker AI Co-Pilot generator', () => {
  const build = (p, ctx) => generateCopilotResult(p, ctx);

  it('builds named objects instead of a ring of cylinders', () => {
    for (const p of ['Build a rocket', 'a house', 'a table', 'a robot', 'a keychain', 'a rover', 'a snowman']) {
      const r = build(p);
      expect(r.ok, p).toBe(true);
      expect(r.shapes.length, p).toBeGreaterThan(1);
      expect(new Set(r.shapes.map((s) => s.type)).size > 1 || r.shapes.length < 12, p).toBe(true);
    }
  });

  it('reads counts, sizes, colours and arrangements', () => {
    const cubes = build('5 blue cubes in a row');
    expect(cubes.shapes).toHaveLength(5);
    expect(cubes.shapes.every((s) => s.type === 'box' && s.color === '#3b82f6')).toBe(true);
    const sphere = build('a 40mm red sphere');
    expect(sphere.shapes[0]).toMatchObject({ type: 'sphere', w: 40, color: '#ef4444' });
    const box = build('a 30 x 20 x 10 box');
    expect(box.shapes).toHaveLength(1);
    expect(box.shapes[0]).toMatchObject({ w: 30, d: 20, h: 10 });
    expect(build('Ring of 8 pillars').shapes).toHaveLength(8);
    expect(build('stack of 4 boxes').shapes.map((s) => s.y)).toEqual([10, 30, 50, 70]);
  });

  it('does not treat "spring" or "string" as a ring', () => {
    const r = build('make a spring');
    expect(r.shapes.every((s) => s.type === 'torus')).toBe(true);
    expect(r.shapes).toHaveLength(6);
  });

  it('every part rests on or above the workplane', () => {
    for (const p of ['a rocket', 'a plane', 'a castle', 'a wind turbine', 'a star']) {
      for (const s of build(p).shapes) expect(s.y - s.h / 2, `${p} ${s.name}`).toBeGreaterThanOrEqual(-0.01);
    }
  });

  it('adds beside the existing scene and edits the selected part', () => {
    const first = build('a cube').shapes;
    const added = build('a tree', { shapes: first });
    expect(added.mode).toBe('add');
    expect(added.shapes.slice(0, 1)).toEqual(first);
    expect(added.shapes.length).toBe(first.length + 3);
    const edited = build('make it bigger and red', { shapes: first, selectedId: first[0].id });
    expect(edited.mode).toBe('edit');
    expect(edited.shapes[0].w).toBeGreaterThan(first[0].w);
    expect(edited.shapes[0].color).toBe('#ef4444');
  });

  it('says so honestly when it cannot match a request', () => {
    const r = build('make me a unicorn');
    expect(r.ok).toBe(false);
    expect(r.shapes).toBeNull();
    expect(r.message).toMatch(/couldn't match/);
  });
});
