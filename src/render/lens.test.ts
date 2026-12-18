import { expect, test } from 'vitest';
import { lens, widths } from './lens';
import { createWorld, me, type Person } from '../sim/world';
import { DRAFT } from '../data/hero';

const PHONE = [390, 523] as const;
const DESK = [920, 800] as const;
const fresh = () => { const w = createWorld(1, { ...DRAFT, name: '나린' }); return { w, m: me(w)!, q: w.people.find((p) => p.id === 'fin')! }; };

test('마을은 주점이 다 들어오는 크기까지 멀어지고, 거기서 3배까지 가까워진다', () => {
  for (const [a, b] of [PHONE, DESK]) {
    const inn = widths('tavern', a, b);
    for (const p of ['village', 'farm', 'meadow', 'cave1', 'tavern'] as const) {
      const s = widths(p, a, b);
      expect(s.far, p).toBe(inn.far);
      expect(s.near, p).toBeCloseTo(s.far / 3);
      expect(s.base, p).toBeLessThanOrEqual(s.far);
      expect(s.base, p).toBeGreaterThan(s.near);
    }
    expect(widths('home', a, b, [8, 7]).far).toBeLessThan(inn.far); // 작은 집은 집 전체
    expect(widths('home', a, b, [14, 10]).far).toBeGreaterThan(widths('home', a, b, [8, 7]).far); // 늘린 집은 더 멀리서 본다
  }
});
test('끝까지 당긴 뒤 되돌리면 바로 되돌아간다', () => {
  const l = lens();
  const base = l.wide('village', ...PHONE);
  for (let i = 0; i < 30; i++) l.zoom(1.3, 'village', ...PHONE);
  expect(l.wide('village', ...PHONE)).toBeCloseTo(widths('village', ...PHONE).near);
  l.zoom(1 / 1.3, 'village', ...PHONE);
  expect(l.wide('village', ...PHONE)).toBeCloseTo(widths('village', ...PHONE).near * 1.3);
  for (let i = 0; i < 30; i++) l.zoom(1 / 1.3, 'village', ...PHONE);
  expect(l.wide('village', ...PHONE)).toBeCloseTo(widths('village', ...PHONE).far);
  expect(base).toBeLessThan(widths('village', ...PHONE).far);
});
test('평소에는 나를 보고, 다른 사람을 따라가다가 그 사람이 떠나면 나에게 돌아온다', () => {
  const { w, m, q } = fresh();
  const l = lens();
  expect([l.target(w), l.away()]).toEqual([m, false]);
  l.follow('fin');
  l.zoom(1.5, 'village', ...PHONE);
  expect([(l.target(w) as Person).id, l.away()]).toEqual(['fin', true]); // 확대해도 안 풀린다
  q.place = 'tavern';
  expect([l.target(w), l.away()]).toEqual([m, false]);
  Object.assign(q, { place: 'village' });
  expect(l.target(w)).toBe(m); // 돌아와도 다시 따라가지 않는다
  l.follow('fin');
  q.hidden = 'home';
  expect(l.target(w)).toBe(m);
});
test('밀면 그 자리에 머물고 장소 밖으로 나가지 않는다. 내가 장소를 옮기면 돌아온다', () => {
  const { w, m } = fresh();
  const l = lens();
  l.target(w);
  l.follow('fin');
  l.pan({ x: 10, z: 10 }, 2, -3, 'village');
  expect([l.target(w), l.away()]).toEqual([{ x: 12, z: 7 }, true]);
  m.x = 3; // 내가 걸어도 그대로다
  expect(l.target(w)).toEqual({ x: 12, z: 7 });
  l.pan({ x: 10, z: 10 }, 1, 1, 'village'); // 그리기 전에 또 밀어도 이어서 움직인다
  expect(l.target(w)).toEqual({ x: 13, z: 8 });
  l.pan({ x: 12, z: 7 }, 100, -100, 'village', [28, 23]); // 열린 땅까지
  expect(l.target(w)).toEqual({ x: 28, z: 0 });
  m.place = 'farm';
  expect([l.target(w), l.away()]).toEqual([m, false]);
  l.pan({ x: 1, z: 1 }, 0, 0, 'farm');
  l.home();
  expect(l.target(w)).toBe(m);
});
