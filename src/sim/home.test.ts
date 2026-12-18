import { expect, test } from 'vitest';
import { DRAFT, type Hero } from '../data/hero';
import { PLACES } from '../data/places';
import { MATS } from '../data/mats';
import { ITEMS, TIERS, type ItemId } from '../data/decor';
import { add, begin, finish, move } from './deco';
import { BUILD, UPBED, builders, canCommission, commission, furnish, homeItems, lacks, raiseHome, settle } from './home';
import { decode, encode } from '../save';
import { alone, run, until, watch } from './testkit';
import { asleep, travel } from './act';
import { findPath } from './path';
import { atlas } from './orders';
import { createWorld, grid, me, pk, rel, sizeOf, type World } from './world';

const hero: Hero = { ...DRAFT, name: '나린', traits: ['kind', 'talky'], stats: { ...DRAFT.stats, cha: 8 } };
const world = (seed = 1): World => { const w = createWorld(seed, hero); w.ev.next = 1e8; return w; };
const cell = (w: World, x: number, z: number) => grid(w, 'home').blocked[z * PLACES.home.w + x];

test('오두막에서는 8×7 밖의 칸을 걸을 수 없다', () => {
  const w = world();
  const g = grid(w, 'home');
  expect([g.w, g.h]).toEqual([16, 11]);
  expect(cell(w, 8, 6)).toBe(1);
  expect(cell(w, 2, 7)).toBe(1);
  expect(cell(w, 7, 6)).toBe(0);
  expect(sizeOf(w, 'home')).toEqual([8, 7]);
  expect(sizeOf(w, 'tavern')).toEqual([12, 9]);
});
test('단계가 오르면 그만큼 걸을 수 있고 가구 자리는 그대로다', () => {
  const w = world();
  w.home.tier = 3;
  expect(sizeOf(w, 'home')).toEqual([16, 11]);
  expect(cell(w, 8, 6)).toBe(0);
  expect(cell(w, 15, 10)).toBe(0);
  expect(w.furn.filter((f) => f.place === 'home').map((f) => [f.kind, f.x, f.z])).toEqual(PLACES.home.furn.map(([k, x, z]) => [k, x, z]));
});

test('돌집에는 다락으로 오르는 계단이 뒤 벽에 있어 그 칸을 걸을 수 없다', () => {
  const w = world();
  w.home.tier = 2;
  expect([9, 10].map((x) => cell(w, x, 0))).toEqual([0, 0]);
  w.home.tier = 3;
  expect([9, 10, 11, 12, 13].map((x) => cell(w, x, 0))).toEqual([0, 1, 1, 1, 0]); // 9는 계단 밑(2층으로 가는 칸)
  expect(cell(w, 11, 1)).toBe(0);
});

// 나무집을 돌집으로 늘린 사흘째 낮
const stone = (w: World) => { Object.assign(w, { t: 2 * 1440 + 13 * 60, day: 3 }); Object.assign(w.home, { tier: 2, build: 3 }); raiseHome(w); return w; };
const bedOf = (w: World) => w.furn.find((f) => f.kind === 'bed' && (f.place === 'home' || f.place === 'upstairs'))!;
test('돌집이 되면 침대가 2층 침실로 옮겨 가고, 저장을 열어도 그대로다', () => {
  const w = stone(world());
  expect(w.home.tier).toBe(3);
  expect([bedOf(w).place, bedOf(w).x, bedOf(w).z]).toEqual(['upstairs', ...UPBED]);
  expect(cell(w, 0, 0)).toBe(0); // 침대가 있던 칸이 비었다
  const b = decode(encode(w))!;
  expect([bedOf(b).place, bedOf(b).x, bedOf(b).z]).toEqual(['upstairs', ...UPBED]);
  expect(atlas(b).some((a) => a.to === 'upstairs')).toBe(false); // 지도에는 없다
});
test('2층 침실은 돌집에서만 계단으로 오른다', () => {
  const w = world();
  const m = me(w)!;
  Object.assign(m, { place: 'home', x: 4.5, z: 3.5, steps: [] });
  w.home.tier = 2;
  expect(travel(w, m, 'upstairs')).toBe(false);
  w.home.tier = 3;
  expect(travel(w, m, 'upstairs')).toBe(true);
  for (let i = 0; i < 600 && m.place !== 'upstairs'; i++) run(w, 0.1);
  expect(m.place).toBe('upstairs');
});
test('돌집에서는 밤에 2층 침실에 올라가 자고, 아침이면 내려와 나간다', () => {
  const w = alone(stone(world()));
  const m = me(w)!;
  until(w, 4, 2);
  expect([m.place, asleep(m)]).toEqual(['upstairs', true]);
  until(w, 4, 11);
  expect(['home', 'upstairs']).not.toContain(m.place);
});

// 나무집을 맡길 수 있게 다 갖춘다
const ready = (w: World) => { w.town.stage = 1; w.gold = 1200; w.mats = { scrap: 17 }; w.rel[pk('me', 'dorga')] = 30; w.rel[pk('me', 'sera')] = 40; return w; };

test('모자란 것을 줄마다 알려 준다', () => {
  const w = world();
  w.gold = 640;
  w.mats = { scrap: 9 };
  expect(lacks(w)).toEqual([
    { text: '북적이는 마을 되기', ok: false },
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

const DOOR = [4.5, 16.5];
const near = (w: World, id: string) => { const p = w.people.find((q) => q.id === id)!; return p.place === 'village' && Math.hypot(p.x - DOOR[0], p.z - DOOR[1]) < 2.5; };
// 친구를 넷 두고 맡긴다. 둘이 모험을 떠나도 둘은 온다
const ordered = (seed = 1) => {
  const w = ready(world(seed));
  w.rel[pk('me', 'miren')] = 35;
  w.rel[pk('me', 'rowen')] = 33;
  alone(w);
  commission(w);
  return w;
};

test('짓는 날 아침 친구들이 문 앞에서 망치질한다', () => {
  for (const seed of [1, 2, 3]) {
    const w = ordered(seed);
    until(w, w.home.build, 11);
    const ids = builders(w);
    expect(ids, `${seed}`).toHaveLength(2);
    for (const id of ids) {
      expect(near(w, id), `${seed} ${id}`).toBe(true);
      expect(w.people.find((q) => q.id === id)!.anim, `${seed} ${id}`).toBe('use');
    }
    until(w, w.day, BUILD[1] + 0.2);
    expect([w.home.tier, w.home.build]).toEqual([2, 0]);
    expect(sizeOf(w, 'home')).toEqual([11, 9]);
    expect(w.log.some((l) => l.text === '집을 나무집으로 늘렸다.')).toBe(true);
  }
});
test('마치면 온 친구와 사이가 3 오르고 일지에 남는다', () => {
  const w = ordered();
  w.t = (w.home.build - 1) * 1440 + BUILD[1] * 60;
  w.day = w.home.build;
  const ids = builders(w);
  const before = ids.map((id) => rel(w, 'me', id));
  raiseHome(w);
  expect(ids.map((id) => rel(w, 'me', id))).toEqual(before.map((v) => v + 3));
  expect(w.log[1].text).toMatch(/^.+ 집 짓는 걸 도와줬다\.$/);
  expect(w.log[0].text).toBe('집을 나무집으로 늘렸다.');
});
test('동료도 망치질하러 온다', () => {
  const w = ordered();
  w.party = ['sera'];
  until(w, w.home.build, 11);
  expect(builders(w)).toContain('sera');
  expect(near(w, 'sera')).toBe(true);
});
test('아무도 못 와도 집은 넓어진다', () => {
  const w = ordered();
  for (const id of ['dorga', 'sera', 'miren', 'rowen'] as const) w.mates[id] = { lv: 1, xp: 0, hp: 1, hurt: 1e7 };
  until(w, w.home.build, BUILD[1] + 0.2);
  expect(builders(w)).toEqual([]);
  expect(w.home.tier).toBe(2);
  expect(w.log.some((l) => l.text.includes('도와줬다'))).toBe(false);
});
test('짓는 날이 지난 저장은 열자마자 넓어진다', () => {
  const w = world();
  until(w, 3, 7);
  Object.assign(w.home, { tier: 1, build: 2 });
  const b = decode(encode(w))!;
  expect([b.home.tier, b.home.build]).toEqual([2, 0]);
});
test('집을 늘려도 28일 동안 갇히거나 멈추는 사람이 없다', () => {
  for (const [seed, tier] of [[1, 2], [2, 3], [3, 3]]) {
    const w = world(seed);
    w.home.tier = tier;
    settle(w);
    let up = 0;
    const r = watch(w, 28, undefined, () => { if (me(w)?.place === 'upstairs') up++; });
    expect(r.stuck, `${seed}`).toBeLessThan(30);
    expect(r.low, `${seed}`).toBeLessThan(0.05);
    expect(up > 0, `${seed}`).toBe(tier === 3); // 돌집이면 2층 침실을 쓴다
    expect(me(w)).toBeDefined();
  }
}, 60_000);
test('돌집이 되면 계단 칸의 물건과 남는 침대는 창고로 간다', () => {
  const w = world(); w.home.tier = 2;
  furnish(w, [...homeItems(w), { k: 'crate', place: 'home', x: 10, z: 0, r: 0 }, { k: 'woodbed', place: 'home', x: 8, z: 3, r: 0 }]);
  w.home.tier = 3; settle(w);
  expect(w.furn.filter((f) => f.kind === 'bed' && f.item).map((f) => f.place)).toEqual(['upstairs']);
  expect(w.home.bag).toEqual({ crate: 1, woodbed: 1 });
});
test('무작위로 물건을 놓고 28일 돌려도 갇히거나 멈추는 사람이 없다', () => {
  const w = world(7); w.home.tier = 3; settle(w); w.gold = 1e6;
  let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const ids = Object.keys(ITEMS) as ItemId[]; const d = begin(w);
  for (let i = 0; i < 40; i++) { const f = add(w, d, ids[Math.floor(r() * ids.length)], r() < 0.7 ? 'home' : 'upstairs'); if (typeof f !== 'string') move(w, f, Math.floor(r() * 16), Math.floor(r() * 11), Math.floor(r() * 4)); }
  expect(finish(w, d)).toBeNull();
  expect(w.furn.filter((f) => f.item).length).toBeGreaterThan(20);
  const { low, stuck } = watch(w, 28);
  expect(stuck).toBeLessThan(30); expect(low).toBeLessThan(0.05);
});
const up = (items: (w: World) => ReturnType<typeof homeItems>) => { const w = world(); w.home.tier = 2; furnish(w, items(w)); w.home.tier = 3; settle(w); return w; };
const swap = (w: World, k: ItemId, x: number, z: number) => homeItems(w).map((i) => (i.k === k ? { ...i, x, z } : i));
test('계단 칸에 있던 침대도 돌집이 되면 2층으로 간다', () => {
  const w = up((w) => swap(w, 'straw', 9, 0));
  expect(w.furn.filter((f) => f.kind === 'bed' && f.item).map((f) => f.place)).toEqual(['upstairs']);
});
test('계단 칸에 있던 부엌은 1층의 다른 자리로 옮겨 간다', () => {
  const w = up((w) => swap(w, 'pot', 9, 0));
  const pots = w.furn.filter((f) => f.item === 'pot');
  expect(pots.map((f) => f.place)).toEqual(['home']);
  expect(pots[0].x < 8 || pots[0].z > 1).toBe(true);
  expect(w.home.bag.pot ?? 0).toBe(0);
});
test('돌집이 되면 계단 문과 그 앞 칸을 막던 물건은 창고로 가서 2층에 오를 수 있다', () => {
  const w = up((w) => [...homeItems(w), { k: 'chest', place: 'home', x: 8, z: 0, r: 0 }, { k: 'crate', place: 'home', x: 9, z: 1, r: 0 }]);
  expect(w.home.bag).toEqual({ chest: 1, crate: 1 });
  expect(findPath(grid(w, 'home'), [3, 0], [9, 0])).not.toBeNull();
});
