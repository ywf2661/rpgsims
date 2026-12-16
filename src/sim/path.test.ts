import { expect, test } from 'vitest';
import { findPath } from './path';

test('막힌 칸을 돌아가고, 못 가면 null', () => {
  const g = { w: 3, h: 3, blocked: new Uint8Array([0, 1, 0, 0, 1, 0, 0, 0, 0]) };
  const p = findPath(g, [0, 0], [2, 0])!;
  expect(p[0]).toEqual([0, 0]);
  expect(p.at(-1)).toEqual([2, 0]);
  expect(p.some(([x, z]) => x === 1 && z < 2)).toBe(false);
  g.blocked[7] = 1;
  expect(findPath(g, [0, 0], [2, 0])).toBeNull();
});
