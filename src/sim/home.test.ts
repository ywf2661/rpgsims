import { expect, test } from 'vitest';
import { DRAFT, type Hero } from '../data/hero';
import { PLACES } from '../data/places';
import { createWorld, grid, sizeOf, type World } from './world';

const hero: Hero = { ...DRAFT, name: '나린', traits: ['kind', 'talky'], stats: { ...DRAFT.stats, cha: 8 } };
const world = (seed = 1): World => { const w = createWorld(seed, hero); w.ev.next = 1e8; return w; };
const cell = (w: World, x: number, z: number) => grid(w, 'home').blocked[z * 14 + x];

test('오두막에서는 8×7 밖의 칸을 걸을 수 없다', () => {
  const w = world();
  const g = grid(w, 'home');
  expect([g.w, g.h]).toEqual([14, 10]);
  expect(cell(w, 8, 6)).toBe(1);
  expect(cell(w, 2, 7)).toBe(1);
  expect(cell(w, 7, 6)).toBe(0);
  expect(sizeOf(w, 'home')).toEqual([8, 7]);
  expect(sizeOf(w, 'tavern')).toEqual([12, 9]);
});
test('단계가 오르면 그만큼 걸을 수 있고 가구 자리는 그대로다', () => {
  const w = world();
  w.home.tier = 3;
  expect(sizeOf(w, 'home')).toEqual([14, 10]);
  expect(cell(w, 8, 6)).toBe(0);
  expect(cell(w, 13, 9)).toBe(0);
  expect(w.furn.filter((f) => f.place === 'home').map((f) => [f.kind, f.x, f.z])).toEqual(PLACES.home.furn.map(([k, x, z]) => [k, x, z]));
});
