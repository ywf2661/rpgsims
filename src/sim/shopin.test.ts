// 가게 안: 문을 연 가게에 들어가고, 일꾼은 안에서 일하고, 가게다운 값은 안에서만 받는다. 여관에는 집 없는 새 사람이 묵는다
import { expect, test } from 'vitest';
import { DRAFT } from '../data/hero';
import { lotDoor } from '../data/places';
import { decode, encode } from '../save';
import { asleep, stop } from './act';
import { choose } from './den';
import { choices, order } from './orders';
import { alone, run, settled, until } from './testkit';
import type { Build } from './town';
import { createWorld, homeOf, me, placeName, type Furn, type World } from './world';

const DAY = 1440;
const fresh = (seed = 1) => { const w = createWorld(seed, { ...DRAFT, name: '나린', traits: ['brave', 'kind'], silver: 200 }); w.t = 600; w.gold = 400; w.ev.next = 1e8; return alone(settled(w)); };
// k를 골라 짓기 시작한 마을. done이면 사흘 전에 골라 이미 문을 열었다
const built = (w: World, k: Build, done = true) => { w.town.stage = 1; w.town.due = w.day; w.ask = 'build'; choose(w, k); if (done) w.town.built[0].at -= 3 * DAY; run(w, 0.2); return w; };
const inside = (w: World, kind: Furn['kind']) => w.furn.find((f) => f.place === 'shop1' && f.kind === kind)!;
const stall = (w: World) => w.furn.find((f) => f.kind === 'stall')!;
const texts = (w: World, f: Furn) => choices(w, { f }).map((c) => c.text);
// 나를 마을 광장에 세운다
const stand = (w: World) => { const m = me(w)!; stop(w, m); Object.assign(m, { place: 'village', x: 19.5, z: 22.5, food: 100, sleep: 100 }); return m; };
const walkIn = (w: World) => { const m = stand(w); expect(order(w, { k: 'go', to: 'shop1' })).toBeNull(); for (let i = 0; i < 400 && m.place !== 'shop1'; i++) run(w, 0.1); expect(m.place).toBe('shop1'); return m; };
const finish = (w: World) => { for (let i = 0; i < 200 && w.orders.length; i++) run(w, 0.5); };

test('다 지어 문을 연 가게에만 들어가고, 안의 이름은 가게 이름이다', () => {
  const w = built(fresh(), 'smithy', false);
  stand(w);
  expect(order(w, { k: 'go', to: 'shop1' })).toBe('아직 문을 열지 않았어요.');
  w.town.built[0].at -= 3 * DAY;
  run(w, 0.2);
  expect(placeName(w, 'shop1')).toBe('대장간');
  walkIn(w);
  expect(inside(w, 'anvil')).toBeDefined();
});

test('일꾼은 낮에 가게 안 자기 자리에서 일한다', () => {
  const w = built(fresh(), 'smithy'); // 대장간 일꾼은 브람
  let saw = false;
  for (let i = 0; i < 3000 && !saw; i++) { run(w, 0.1); const b = w.people.find((p) => p.id === 'bram')!; saw = b.place === 'shop1' && b.anim === 'use' && inside(w, 'anvil').by.includes('bram'); }
  expect(saw).toBe(true);
});

test('대장간의 싼 값과 절반 수리값은 대장간 안에서만 받는다', () => {
  const w = built(fresh(), 'smithy');
  expect(texts(w, stall(w))).toContain('새 무기 사기 · 60닢');
  walkIn(w);
  expect(texts(w, inside(w, 'rack'))).toContain('새 무기 사기 · 48닢');
  Object.assign(w, { gear: { weapon: 2, armor: 2 }, worn: { weapon: 1, armor: 1 }, gold: 100 });
  expect(texts(w, inside(w, 'rack'))).toContain('장비 고치기 · 8닢');
  expect(order(w, { k: 'fix', f: inside(w, 'rack').id })).toBeNull();
  finish(w);
  expect([w.worn, w.gold]).toEqual([{ weapon: 0, armor: 0 }, 92]);
});

test('빵집에서 빵을 사 먹고, 거둔 것은 빵집에서 더 비싸게 판다', () => {
  const w = built(fresh(), 'bakery');
  w.farm.bag.wheat = 2;
  expect(texts(w, stall(w))).toContain('거둔 것 모두 팔기 · 90닢');
  const m = walkIn(w);
  const c = inside(w, 'counter');
  expect(texts(w, c)).toEqual(['빵 사 먹기 · 3닢', '거둔 것 모두 팔기 · 113닢']);
  w.gold = 50;
  m.food = 30;
  expect(order(w, { k: 'use', f: c.id, act: 'eat' })).toBeNull();
  finish(w);
  for (let i = 0; i < 200 && m.food < 80; i++) run(w, 0.1);
  expect([w.gold, m.food > 80]).toEqual([47, true]);
});

test('낮에 배고픈 이웃은 빵집에 가서 먹는다', () => {
  const w = built(fresh(), 'bakery');
  w.t = (w.day - 1) * DAY + 11.5 * 60;
  const q = w.people.find((p) => p.id === 'sera')!;
  q.food = 20;
  let ate = false;
  for (let i = 0; i < 3000 && !ate; i++) { run(w, 0.1); ate = q.place === 'shop1' && !!q.bowl; }
  expect(ate).toBe(true);
});

test('여관이 있으면 집 없는 새 사람은 밤에 여관 침대에서 잔다', () => {
  const w = built(fresh(), 'inn');
  expect(homeOf(w, 'bram')).toEqual(lotDoor(0));
  until(w, w.day + 1, 2);
  const b = w.people.find((p) => p.id === 'bram')!;
  expect([b.place, b.hidden, asleep(b)]).toEqual(['shop1', '', true]);
});

test('그을린 가게에는 들어갈 수 없다', () => {
  const w = built(fresh(), 'bakery');
  w.ev.marks.push({ k: 'burnt', lot: 0, until: w.t + DAY });
  stand(w);
  expect(order(w, { k: 'go', to: 'shop1' })).toBe('그을려서 들어갈 수 없어요.');
});

test('가게 안에서 저장해도 그대로 열린다', () => {
  const w = built(fresh(), 'smithy');
  walkIn(w);
  const v = decode(encode(w))!;
  expect(me(v)!.place).toBe('shop1');
  expect(v.furn.some((f) => f.place === 'shop1' && f.kind === 'anvil')).toBe(true);
  expect(placeName(v, 'shop1')).toBe('대장간');
});
