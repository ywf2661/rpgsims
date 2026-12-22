import { expect, test } from 'vitest';
import { DRAFT, type Hero } from '../data/hero';
import { FIRST, ITEMS, type ItemId } from '../data/decor';
import { KINDS } from '../data/furniture';
import { PLACES } from '../data/places';
import { add, begin, cancel, cookRate, cost, cozy, cozyNote, cozyTier, finish, move, paint, rank, remove, turn, why } from './deco';
import { asleep } from './act';
import { dine, serve, tick } from './live';
import { alone, reply, run, until } from './testkit';
import { furnish, homeItems, settle } from './home';
import { createWorld, grid, hour, me, ours, size, type Furn, type World } from './world';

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

const at = (w: World, k: ItemId) => w.furn.find((f) => f.item === k && ours(f.place))!;
test('문 앞, 방 밖, 겹치는 자리, 단계가 모자란 물건은 거절된다', () => {
  const w = world();
  expect(why(w, 'crate', 'home', 3, 1, 0)).toBe('문 앞은 비워 두어야 해요.');
  expect(why(w, 'crate', 'home', 8, 2, 0)).toBe('여기에는 놓을 수 없어요.');
  expect(why(w, 'crate', 'home', 0, 0, 0)).toBe('여기에는 놓을 수 없어요.');
  expect(why(w, 'cabinet', 'home', 6, 5, 0)).toBe('나무집부터 놓을 수 있어요.');
  expect(why(w, 'crate', 'home', 6, 5, 0)).toBeNull();
});
test('길을 막는 자리는 거절된다', () => {
  const w = world();
  // 오두막 8×7. 솥 (5,0) 2×2의 앞자리 (5,2), (6,2)를 궤짝이 덮는다
  expect(why(w, 'chest', 'home', 5, 2, 0)).toBe('길이 막혀요.');
  // 오른쪽 아래 구석 (7,6)을 상자 둘로 가두면 갇힌 빈칸이 생긴다
  const d = begin(w); expect(move(w, add(w, d, 'crate', 'home') as Furn, 6, 6, 0)).toBeNull();
  expect(why(w, 'crate', 'home', 7, 5, 0)).toBe('길이 막혀요.');
});
test('침대는 자는 층에만, 부엌은 1층에만 놓인다', () => {
  const w = world(); w.home.tier = 3; settle(w);
  expect(why(w, 'woodbed', 'home', 6, 5, 0)).toBe('침대는 2층 침실에 놓아요.');
  expect(why(w, 'hearth', 'upstairs', 5, 3, 0)).toBe('부엌은 1층에 놓아요.');
  expect(why(w, 'woodbed', 'upstairs', 3, 3, 0)).toBeNull();
});
test('마지막 침대와 마지막 부엌은 치울 수 없다', () => {
  const w = world(); const d = begin(w);
  expect(remove(w, d, at(w, 'straw'))).toBe('침대는 하나 있어야 해요.');
  expect(remove(w, d, at(w, 'pot'))).toBe('부엌은 하나 있어야 해요.');
});
test('그만두기는 은화와 배치를 모두 되돌린다', () => {
  const w = world(); w.gold = 500; const was = homeItems(w); const d = begin(w);
  add(w, d, 'crate', 'home'); expect(move(w, at(w, 'smalltable'), 6, 3, 0)).toBeNull(); paint(w, d, 'wall', 'cream');
  cancel(w, d);
  expect(homeItems(w)).toEqual(was); expect(w.gold).toBe(500); expect(w.home.wall).toBe('');
});
test('다 됐다는 산 것만큼 은화를 내고, 창고에서 꺼낸 것은 공짜다', () => {
  const w = world(); w.gold = 500; w.home.bag = { crate: 1 }; const d = begin(w);
  add(w, d, 'crate', 'home'); add(w, d, 'chest', 'home'); paint(w, d, 'floor', 'oak');
  paint(w, d, 'wall', 'cream'); paint(w, d, 'wall', '');
  expect(cost(w, d)).toBe(30 + 40);
  expect(finish(w, d)).toBeNull();
  expect(w.gold).toBe(500 - 30 - 40);
  expect(w.home.bag.crate ?? 0).toBe(0);
  expect(w.home.bag['floor:oak']).toBe(1);
});
test('은화가 모자라면 다 됐다가 거절되고 아무것도 안 바뀐다', () => {
  const w = world(); w.gold = 5; const d = begin(w);
  add(w, d, 'chest', 'home');
  expect(finish(w, d)).toBe('은화가 모자라요.');
  expect(w.gold).toBe(5);
});
test('산 것을 같은 초안에서 치우면 값이 빠진다', () => {
  const w = world(); w.gold = 100; const d = begin(w);
  const f = add(w, d, 'chest', 'home') as Furn;
  remove(w, d, f);
  expect(cost(w, d)).toBe(0); expect(w.home.bag.chest ?? 0).toBe(0);
});
test('놓은 칸의 사람은 빈칸으로 비킨다', () => {
  const w = world(); const m = me(w)!; m.place = 'home'; m.x = 6.5; m.z = 5.5;
  const d = begin(w); expect(move(w, add(w, d, 'crate', 'home') as Furn, 6, 5, 0)).toBeNull();
  expect(grid(w, 'home').blocked[Math.floor(m.z) * PLACES.home.w + Math.floor(m.x)]).toBe(0);
});
test('벽걸이는 벽에만 붙고 돌리면 다른 벽으로 간다', () => {
  const w = world(); w.home.tier = 2; const d = begin(w);
  expect(why(w, 'shield', 'home', 6, 3, 0)).toBe('여기에는 놓을 수 없어요.');
  const f = add(w, d, 'shield', 'home') as Furn;
  expect([f.z, f.r]).toEqual([0, 0]);
  expect(turn(w, f)).toBeNull();
  expect([f.x, f.r]).toEqual([0, 1]);
});

test('같은 물건 셋의 예쁨은 1 + 0.5 + 0이다', () => {
  const w = world(); w.home.tier = 2; const base = cozy(w); const d = begin(w);
  for (let i = 0; i < 3; i++) add(w, d, 'crate', 'home');
  expect(cozy(w) - base).toBe(1.5);
});
test('아늑함 단계는 20, 50, 90에서 오른다', () => {
  expect(cozyTier(world())).toBe(0);
  expect([19, 20, 49.5, 50, 89, 90].map(rank)).toEqual([0, 1, 1, 2, 2, 3]);
});
test('큰 침대로 자면 짚 침대보다 일찍 일어난다', () => {
  const wake = (k: ItemId) => {
    const w = alone(world(3)); w.home.tier = 3; settle(w);
    if (k !== 'straw') furnish(w, homeItems(w).map((i) => (i.k === 'straw' ? { ...i, k } : i)));
    until(w, 3, 0); until(w, 3, 5);
    const m = me(w)!;
    expect(asleep(m)).toBe(true);
    while (asleep(m)) { tick(w); reply(w); }
    return hour(w);
  };
  expect(wake('canopy')).toBeLessThan(wake('straw'));
});
test('부엌이 좋으면 솥 스프가 더 배부르다', () => {
  const full = (k: ItemId) => {
    const w = world(); if (k !== 'pot') furnish(w, homeItems(w).map((i) => (i.k === 'pot' ? { ...i, k } : i)));
    const m = me(w)!; m.food = 0; dine(w, m, 50 * cookRate(w), cookRate(w)); run(w, 20); return m.food;
  };
  expect(full('kitchen')).toBeGreaterThan(full('pot') + 20);
});
const cozyHome = (warm: boolean) => {
  const w = alone(world(5)); w.home.tier = 2;
  if (warm) { w.home.wall = 'sage'; w.home.floor = 'walnut'; const d = begin(w); for (const k of ['chest', 'cabinet', 'bookcase', 'rug_red', 'apples', 'vase', 'plant_red', 'candle'] as ItemId[]) add(w, d, k, 'home'); }
  until(w, 2, 9);
  return w;
};
test('아늑한 집에서 잔 날은 배부름이 덜 준다', () => {
  expect(cozyTier(cozyHome(true))).toBe(1);
  const drop = (warm: boolean) => { const w = cozyHome(warm); const m = me(w)!; m.food = 95; run(w, 60); return 95 - m.food; };
  const [a, b] = [drop(true), drop(false)]; expect(b).toBeGreaterThan(0); expect(a / b).toBeCloseTo(0.9, 1);
});
test('아늑한 집에서 일어나면 아침 일지가 남는다', () => {
  expect(cozyHome(true).log.some((l) => l.text === '아늑한 집에서 개운하게 일어났다.')).toBe(true);
  expect(cozyHome(false).log.some((l) => l.text.endsWith('개운하게 일어났다.'))).toBe(false);
});
test('내 부엌이 좋아도 마을 사람 집의 솥 스프는 그대로다', () => {
  const w = world(); furnish(w, homeItems(w).map((i) => (i.k === 'pot' ? { ...i, k: 'kitchen' } : i)));
  const pot = w.furn.find((f) => f.place === 'house1' && f.kind === 'pot')!;
  const p = w.people.find((q) => q.id !== 'me')!;
  Object.assign(p, { place: 'house1', x: pot.x + 1, z: pot.z + 2.5, hidden: '', food: 0, steps: [] });
  expect(serve(w, p, true, pot)).toBe(true);
  for (let i = 0; i < 400 && p.food < 5; i++) tick(w); // 첫 그릇만 본다
  expect(p.food).toBeGreaterThan(40); expect(p.food).toBeLessThanOrEqual(51);
});
test('아무것도 안 바꾸고 그만두면 자던 사람이 깨지 않는다', () => {
  const w = alone(world(3)); until(w, 2, 1);
  const m = me(w)!; expect(asleep(m)).toBe(true);
  const ids = w.furn.map((f) => f.id);
  cancel(w, begin(w));
  expect(asleep(m)).toBe(true); expect(w.furn.map((f) => f.id)).toEqual(ids);
});
test('그만두기로 돌아온 가구 칸에 선 사람은 빈칸으로 비킨다', () => {
  const w = world(); const m = me(w)!; const d = begin(w);
  expect(move(w, at(w, 'smalltable'), 6, 3, 0)).toBeNull();
  Object.assign(m, { place: 'home', x: 4.5, z: 4.5 });
  cancel(w, d);
  expect(grid(w, 'home').blocked[4 * PLACES.home.w + 4]).toBe(1);
  expect(grid(w, 'home').blocked[Math.floor(m.z) * PLACES.home.w + Math.floor(m.x)]).toBe(0);
});
test('꾸미기 머리의 글은 다음 아늑함 단계까지 남은 만큼을 말한다', () => {
  const w = world();
  expect(cozy(w)).toBe(3);
  expect(cozyNote(w)).toBe('아늑함이 17 더 모이면 아늑한 집이 돼요.');
  w.furn.push({ id: 97, place: 'home', kind: 'deco', item: 'chair', x: 1, z: 1, r: 0, by: [] }, { id: 96, place: 'home', kind: 'deco', item: 'chair', x: 2, z: 1, r: 0, by: [] });
  expect(cozy(w)).toBe(4.5);
  expect(cozyNote(w)).toBe('아늑함이 16 더 모이면 아늑한 집이 돼요.');
  w.home.wall = 'stone'; w.home.floor = 'tile';
  (Object.keys(ITEMS) as ItemId[]).forEach((item, i) => w.furn.push({ id: 200 + i, place: 'home', kind: 'deco', item, x: 0, z: 0, r: 0, by: [] }));
  expect(cozy(w)).toBeGreaterThanOrEqual(90);
  expect(cozyNote(w)).toBe('가장 아늑한 집이에요.');
});
