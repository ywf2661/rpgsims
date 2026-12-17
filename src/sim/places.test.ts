import { expect, test } from 'vitest';
import { DOORS, GATE, PLACES } from '../data/places';
import { beside, near, step, travel } from './act';
import { findPath } from './path';
import { bare, grid, person, size, slot } from './world';

test('모든 자리에 걸어갈 수 있고 가구가 겹치지 않는다', () => {
  const w = bare();
  for (const id of ['home', 'tavern', 'village', 'farm', 'meadow'] as const) {
    const P = PLACES[id];
    const g = grid(w, id);
    const here = w.furn.filter((f) => f.place === id);
    const cells = here.reduce((n, f) => n + size(f)[0] * size(f)[1], 0) + P.solid.reduce((n, [, , a, b]) => n + a * b, 0);
    expect(g.blocked.reduce((a, b) => a + b, 0)).toBe(cells); // 겹치면 모자란다
    const must = [...here.flatMap((f) => f.by.map((_, i) => slot(f, i).cell)), ...P.exits.map((e) => e.cell), ...(id === 'village' ? [...DOORS, GATE] : [])];
    for (const c of must) expect(findPath(g, P.exits[0].cell, c), `${id} ${c}`).not.toBeNull();
    for (const e of P.exits) expect(PLACES[e.to].exits.some((x) => x.to === id && x.cell.join() === e.arrive.join())).toBe(true);
  }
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
