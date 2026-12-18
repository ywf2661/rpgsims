import { expect, test } from 'vitest';
import { DRAFT, type Hero } from '../data/hero';
import { PLACES } from '../data/places';
import { MATS } from '../data/mats';
import { TIERS } from '../data/decor';
import { canCommission, commission, lacks } from './home';
import { createWorld, grid, pk, sizeOf, type World } from './world';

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

// 나무집을 맡길 수 있게 다 갖춘다
const ready = (w: World) => { w.town.stage = 1; w.gold = 1200; w.mats = { scrap: 17 }; w.rel[pk('me', 'dorga')] = 30; w.rel[pk('me', 'sera')] = 40; return w; };

test('모자란 것을 줄마다 알려 준다', () => {
  const w = world();
  w.gold = 640;
  w.mats = { scrap: 9 };
  expect(lacks(w)).toEqual([
    { text: '북적이는 마을이 되면', ok: false },
    { text: '은화 640/1000닢', ok: false },
    { text: '낡은 쇠붙이 9/15개', ok: false },
    { text: '친구 0/2명', ok: false },
  ]);
  expect(canCommission(w)).toBe(false);
  expect(commission(w)).toBe(false);
  expect(w.gold).toBe(640);
});
test('다 갖추면 맡기고, 은화와 재료가 정확히 빠진다', () => {
  const w = ready(world());
  expect(lacks(w)!.every((l) => l.ok)).toBe(true);
  expect(commission(w)).toBe(true);
  expect([w.gold, w.mats.scrap, w.home.build]).toEqual([200, 2, w.day + 1]);
  expect(w.log[0].text).toBe('집을 나무집으로 늘리기로 했다. 내일 친구들이 도와주러 온다.');
  expect(canCommission(w)).toBe(false);
  expect(commission(w)).toBe(false);
});
test('돌집까지 늘리면 더 늘릴 것이 없다', () => {
  const w = ready(world());
  w.home.tier = 3;
  expect(lacks(w)).toBeNull();
  expect(canCommission(w)).toBe(false);
});
test('재료 표를 바꿔도 조건이 따라온다', () => {
  const table = MATS as Record<string, { name: string; unit: string }>;
  const cost = TIERS[1].cost!;
  const before = cost.mats;
  table.gem = { name: '푸른 보석', unit: '개' };
  cost.mats = { gem: 2 } as typeof before;
  try {
    const w = world();
    expect(lacks(w)!.map((l) => l.text)).toContain('푸른 보석 0/2개');
  } finally {
    delete table.gem;
    cost.mats = before;
  }
});
