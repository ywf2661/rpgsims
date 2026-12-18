import { expect, test } from 'vitest';
import { DRAFT, type Hero } from '../data/hero';
import { FIRST, ITEMS } from '../data/decor';
import { KINDS } from '../data/furniture';
import { createWorld, grid, size, type World } from './world';

const hero: Hero = { ...DRAFT, name: '나린', traits: ['kind', 'talky'], stats: { ...DRAFT.stats, cha: 8 } };
const world = (seed = 1): World => { const w = createWorld(seed, hero); w.ev.next = 1e8; return w; };

test('새 판의 내 집 가구 셋은 처음 물건이다', () => {
  const w = world();
  expect(w.furn.filter((f) => f.place === 'home').map((f) => f.item)).toEqual(FIRST);
  expect(w.home).toEqual({ tier: 1, build: 0, bag: {}, wall: '', floor: '', rested: 0 });
});
test('물건은 서른 개가 넘고 값과 예쁨이 설계의 범위 안이다', () => {
  const all = Object.values(ITEMS);
  expect(all.length).toBeGreaterThanOrEqual(30);
  for (const it of all) { expect(it.price).toBeLessThanOrEqual(250); expect(it.pretty).toBeGreaterThanOrEqual(1); expect(it.pretty).toBeLessThanOrEqual(8); }
  for (const k of ['bed', 'small', 'long', 'pot'] as const) for (const it of all.filter((i) => i.kind === k)) expect([it.w, it.d]).toEqual([KINDS[k].w, KINDS[k].d]);
});
test('깔개와 벽걸이는 길을 막지 않고 상자는 막는다', () => {
  const w = world();
  w.furn.push({ id: 99, place: 'home', kind: 'deco', item: 'mat', x: 1, z: 4, r: 0, by: [] }, { id: 98, place: 'home', kind: 'deco', item: 'crate', x: 6, z: 5, r: 0, by: [] });
  const g = grid(w, 'home');
  expect(g.blocked[4 * g.w + 1]).toBe(0);
  expect(g.blocked[5 * g.w + 6]).toBe(1);
  expect(size({ kind: 'deco', item: 'chest', r: 1 })).toEqual([1, 2]);
});
