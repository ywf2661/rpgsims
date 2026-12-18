import { settle } from './home';
import { TIERS } from '../data/decor';
import { expect, test } from 'vitest';
import { DOORS, GATE, HOUSES, PLACES, TRAIL } from '../data/places';
import { HOMES } from '../data/homes';
import { KINDS } from '../data/furniture';
import { beside, near, step, travel } from './act';
import { findPath } from './path';
import { bare, grid, person, size, sizeOf, slot } from './world';

test('모든 자리에 걸어갈 수 있고 가구가 겹치지 않는다', () => {
  const w = bare();
  for (const [tier, id] of [...(['home', 'tavern', 'village', 'farm', 'meadow', ...HOUSES] as const).map((id) => [1, id] as const), [3, 'home'] as const, [3, 'upstairs'] as const]) {
    w.home.tier = tier;
    settle(w); // 돌집이면 침대가 2층으로
    const P = PLACES[id];
    const g = grid(w, id);
    const here = w.furn.filter((f) => f.place === id);
    const cells = here.reduce((n, f) => n + size(f)[0] * size(f)[1], 0) + [...P.solid, ...(id === 'home' ? TIERS[tier - 1].solid ?? [] : [])].reduce((n, [, , a, b]) => n + a * b, 0) + // 돌집은 계단 칸도
       P.w * P.h - sizeOf(w, id)[0] * sizeOf(w, id)[1] - (id === 'village' ? TRAIL[2] : 0); // 내 집은 지금 단계 밖, 마을은 숲이 막힌다(오솔길은 빼고)
    expect(g.blocked.reduce((a, b) => a + b, 0)).toBe(cells); // 겹치면 모자란다
    const must = [...here.flatMap((f) => f.by.map((_, i) => slot(f, i).cell)), ...P.exits.filter((e) => (e.tier ?? 0) <= tier).map((e) => e.cell), ...(id === 'village' ? [...DOORS, GATE] : []), ...(id in HOMES ? Object.values(HOMES[id as keyof typeof HOMES].spots).map((s) => s.cell) : [])];
    for (const c of must) expect(findPath(g, P.exits[0].cell, c), `${id} ${tier} ${c}`).not.toBeNull();
    for (const e of P.exits) expect(PLACES[e.to].exits.some((x) => x.to === id && x.cell.join() === e.arrive.join())).toBe(true);
  }
});
test('집마다 침대 둘, 솥 하나, 둘 넘게 앉는 식탁이 있고 마을 문으로 이어진다', () => {
  const w = bare();
  HOUSES.forEach((h, i) => {
    const here = w.furn.filter((f) => f.place === h);
    expect(here.filter((f) => f.kind === 'bed')).toHaveLength(2);
    expect(here.filter((f) => f.kind === 'pot')).toHaveLength(1);
    expect(here.filter((f) => KINDS[f.kind].table).reduce((n, f) => n + f.by.length, 0)).toBeGreaterThanOrEqual(2);
    expect(PLACES.village.exits.some((e) => e.to === h && e.cell.join() === DOORS[i].join())).toBe(true);
  });
});
test('마을에서 도르가의 집에 들어간다', () => {
  const w = bare();
  const p = person('me', 'village', [12, 6]);
  w.people.push(p);
  expect(travel(w, p, 'house1')).toBe(true);
  for (let i = 0; i < 600 && p.steps.length; i++) step(p, 0.3);
  expect(p.place).toBe('house1');
});
test('집 이름', () => {
  expect([HOMES.house1.name, HOMES.house2.name, HOMES.house3.name]).toEqual(['도르가와 미렌의 집', '세라와 핀의 집', '아젤과 로웬의 집']);
  for (const h of HOUSES) expect(PLACES[h].name).toBe(HOMES[h].name);
});
test('내 집에서 주점까지 마을을 거쳐 간다', () => {
  const w = bare();
  const p = person('me', 'home', [3, 5]);
  w.people.push(p);
  expect(travel(w, p, 'tavern')).toBe(true);
  const seen = new Set<string>();
  for (let i = 0; i < 600 && p.steps.length; i++) { step(p, 0.3); seen.add(p.place); }
  expect([...seen]).toEqual(['home', 'village', 'tavern']);
  expect([Math.floor(p.x), Math.floor(p.z)]).toEqual([10, 0]);
});
test('다른 장소에 있으면 칸이 같아도 가깝지 않다', () => {
  const w = bare();
  const a = person('fin', 'home', [4, 3]);
  const b = person('sera', 'tavern', [4, 3]);
  w.people.push(a, b);
  expect(near(w, a, 3)).toEqual([]);
  expect(beside(w, a, b)).toBeNull();
});
