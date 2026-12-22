import { expect, test } from 'vitest';
import { FOLK } from '../data/folk';
import { wild } from '../data/places';
import { away, serve, ticksFor } from './live';
import { run, until, watch } from './testkit';
import { createWorld, houseOf } from './world';
import { asleep } from './act';

test('낮에는 넷이 마을에, 둘은 모험을 나가 있고, 저녁에는 주점에 모이고, 밤에는 집 안에서 잔다', () => {
  const w = createWorld(1);
  for (let d = 2; d <= 5; d++) {
    until(w, d, 13);
    expect(w.people.filter((p) => wild(p.place)).map((p) => p.id)).toEqual(FOLK.filter((id) => away(w, id)));
    expect(w.people.filter((p) => !p.hidden && !wild(p.place))).toHaveLength(4);
    until(w, d, 19.5);
    expect(w.people.filter((p) => p.place === 'tavern' && !p.hidden).length).toBeGreaterThanOrEqual(3);
    until(w, d + 1, 2);
    for (const p of w.people) {
      if (FOLK.includes(p.id as never)) expect([p.id, p.place, asleep(p)]).toEqual([p.id, houseOf(w, p.id), true]);
      else if (p.id === 'me') expect(asleep(p)).toBe(true);
      else expect(p.hidden).toBe('home');
    }
  }
});
test('엿새 동안 굶는 시간이 5%를 넘지 않고 아무도 멈추지 않는다', () => {
  for (const seed of [1, 2, 3]) {
    const { low, stuck } = watch(createWorld(seed), 6);
    expect(low).toBeLessThan(0.05);
    expect(stuck).toBeLessThan(30);
  }
});
test('28일이 지나면 친한 사이도 서먹한 사이도 있다', () => {
  let [good, bad] = [0, 0];
  for (let s = 1; s <= 15; s++) { // 서먹한 사이는 한 판에 하나 남짓이라 여러 판을 본다
    const w = createWorld(s);
    until(w, 28, 12);
    for (const v of Object.values(w.rel)) { if (v >= 25) good++; if (v < -12) bad++; }
  }
  expect(good).toBeGreaterThan(60);
  expect(bad).toBeGreaterThan(5); // 열다섯 판에 계절 말 전 8, 뒤 7(2026-12-22)
}, 120_000);
test('같은 시드면 같은 하루', () => {
  const a = createWorld(5);
  const b = createWorld(5);
  run(a, 500);
  run(b, 500);
  expect(a.log.length).toBeGreaterThan(2);
  expect(a.log).toEqual(b.log);
  expect(a.rel).toEqual(b.rel);
});
test('오래 자리를 비워도 시간이 몰아치지 않는다', () => {
  expect(ticksFor(0, 3600, 1)[0]).toBe(1);
  expect(ticksFor(0, 0.1, 3)[0]).toBe(3);
  expect(ticksFor(0, 0.1, 0)[0]).toBe(0);
});
test('한 가지 일만 되풀이하지 않고, 저녁 주점에서는 앉아 있는 사람이 많다', () => {
  const w = createWorld(3);
  let [seated, seen, again, total] = [0, 0, 0, 0];
  const last = new Map<string, string>();
  const cur = new Map<string, unknown>();
  watch(w, 8, undefined, () => {
    for (const p of w.people) {
      if (p.hidden) continue;
      if (p.place === 'tavern') { seen++; if (p.on && p.seat) seated++; }
      const s = p.steps[0];
      if (p.place !== 'village' || !s || s.k === 'walk' || s.k === 'do' || cur.get(p.id) === s) continue;
      cur.set(p.id, s);
      const what = s.k === 'use' ? s.f.kind : s.anim; // 서성이거나 말을 건 것도 다른 일로 친다
      total++;
      if (s.k === 'use' && last.get(p.id) === what) again++;
      last.set(p.id, what);
    }
  });
  expect(seated / seen).toBeGreaterThan(0.5);
  expect(again / total).toBeLessThan(0.1);
});
test('오늘 남의 밥값을 낸 사람에게 바로 되갚지 않는다', () => {
  const w = createWorld(3);
  const two = ['sera', 'rowen'].map((id) => w.people.find((p) => p.id === id)!);
  w.people = two; // 둘 다 인심이 좋다
  for (const p of two) { Object.assign(p, { place: 'tavern', x: 2.5 + two.indexOf(p) * 2, z: 2.5, steps: [], food: 50 }); serve(w, p, true); }
  run(w, 20);
  expect(w.log.filter((l) => l.text.includes('밥값'))).toHaveLength(1);
});
