// 넓어지는 마을: 숲을 걷어 내면 마을 땅이 넓어진다
import { expect, test } from 'vitest';
import { DRAFT } from '../data/hero';
import { GATE, PLACES, TRAIL, WIDE } from '../data/places';
import { decode, encode } from '../save';
import { stop, travel } from './act';
import { choose } from './den';
import { findPath, type Cell } from './path';
import { alone, run, settled } from './testkit';
import { createWorld, grid, me, opened, sizeOf, slot, type World } from './world';

const DAY = 1440;
const fresh = (seed = 1) => { const w = createWorld(seed, { ...DRAFT, name: '나린', traits: ['brave', 'kind'], silver: 200 }); w.t = 600; w.ev.next = 1e8; return alone(settled(w)); };
const reach = (w: World, from: Cell, to: Cell) => !!findPath(grid(w, 'village'), from, to);
const TAVERN: Cell = [5, 6]; // 주점 문 앞
// 오늘 i번째 건물을 고른다(모이는 날을 건너뛴다)
const pick = (w: World, k: 'smithy' | 'bakery') => { w.town.stage++; w.town.due = w.day; w.ask = 'build'; choose(w, k); };
const morning = (w: World) => { const end = w.day * DAY + 6 * 60 + 10; while (w.t < end) { run(w, 1); if (w.ask) w.ask = null; w.plea = null; } };

test('처음에는 28×23칸만 열려 있고, 숲 사이 오솔길로 초원에 간다', () => {
  const w = fresh();
  expect([PLACES.village.w, PLACES.village.h]).toEqual([40, 31]);
  expect(sizeOf(w, 'village')).toEqual([28, 23]);
  expect(opened(w)).toBe(0);
  expect(GATE).toEqual([39, 10]);
  expect(reach(w, TAVERN, GATE)).toBe(true);
  expect(reach(w, TAVERN, [30, 5])).toBe(false); // 동쪽 숲
  expect(reach(w, TAVERN, [10, 25])).toBe(false); // 앞쪽 숲
  for (let x = TRAIL[0]; x < TRAIL[0] + TRAIL[2]; x++) expect(reach(w, TAVERN, [x, TRAIL[1]])).toBe(true);
  const m = me(w)!;
  stop(w, m);
  Object.assign(m, { place: 'village', x: 10.5, z: 9.5 });
  travel(w, m, 'meadow');
  for (let i = 0; i < 600 && m.place !== 'meadow'; i++) run(w, 0.1);
  expect(m.place).toBe('meadow');
});

test('고른 날 이웃들이 동쪽 숲 가장자리에서 나무를 베고, 다음 날 아침 동쪽이 열린다', () => {
  const w = fresh();
  pick(w, 'smithy');
  const chop = WIDE[0].chop.map(([c]) => c.join());
  const seen = new Set<string>();
  for (let i = 0; i < 3 * 60 * 10 / 1.5; i++) {
    run(w, 0.1);
    for (const p of w.people) if (p.id !== 'me' && p.place === 'village' && p.anim === 'use' && chop.includes([Math.floor(p.x), Math.floor(p.z)].join())) seen.add(p.id);
  }
  expect(seen.size).toBeGreaterThanOrEqual(3);
  expect(sizeOf(w, 'village')).toEqual([28, 23]);
  morning(w);
  expect(opened(w)).toBe(1);
  expect(sizeOf(w, 'village')).toEqual([40, 23]);
  expect(w.log.map((l) => l.text)).toContain('마을 동쪽 숲을 걷어 내고 집터를 닦았다.');
  expect(w.days.wide).toBe(w.day);
  // 쉼터 벤치가 생기고, 집터와 벤치에 걸어갈 수 있다. 우물은 길을 막는다
  const bench = w.furn.filter((f) => f.place === 'village' && f.kind === 'bench' && f.x >= 28);
  expect(bench.length).toBe(1);
  for (const i of [0, 1]) expect(reach(w, TAVERN, slot(bench[0], i).cell)).toBe(true);
  for (const [x, z] of WIDE[0].sites) expect(reach(w, TAVERN, [x + 2, z + 3])).toBe(true);
  const [sx, sz] = WIDE[0].spot;
  expect(reach(w, TAVERN, [sx, sz])).toBe(false);
  expect(reach(w, TAVERN, [10, 25])).toBe(false); // 앞쪽은 아직 숲
  // 한 번만 적는다
  run(w, 600);
  expect(w.log.filter((l) => l.text === '마을 동쪽 숲을 걷어 내고 집터를 닦았다.').length).toBe(1);
});

test('두 번째 건물을 고르면 다음 날 앞쪽 숲이 걷힌다', () => {
  const w = fresh();
  pick(w, 'smithy');
  morning(w);
  w.t = w.day * DAY - DAY + 600; // 그날 10시
  pick(w, 'bakery');
  morning(w);
  expect(opened(w)).toBe(2);
  expect(sizeOf(w, 'village')).toEqual([40, 31]);
  expect(w.log.map((l) => l.text)).toContain('마을 앞쪽 숲을 걷어 내고 집터를 닦았다.');
  for (const [x, z] of WIDE[1].sites) expect(reach(w, TAVERN, [x + 2, z + 3])).toBe(true);
  expect(reach(w, TAVERN, [39, 30])).toBe(true);
});

test('예전 저장은 지은 건물만큼 열려 있고 일지를 다시 적지 않는다', () => {
  const w = fresh();
  pick(w, 'smithy');
  pick(w, 'bakery');
  for (const b of w.town.built) b.at -= 3 * DAY;
  const v = decode(encode(w))!;
  expect(opened(v)).toBe(2);
  expect(sizeOf(v, 'village')).toEqual([40, 31]);
  expect(v.furn.filter((f) => f.kind === 'bench' && f.place === 'village').length).toBe(PLACES.village.furn.filter(([k]) => k === 'bench').length + 2);
  run(v, 1);
  expect(v.log.some((l) => l.text.includes('숲을 걷어 내고'))).toBe(false);
});
