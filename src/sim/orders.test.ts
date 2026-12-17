import { expect, test } from 'vitest';
import type { PlaceId } from '../data/places';
import { DRAFT } from '../data/hero';
import { asleep, stop } from './act';
import { approach, chat, tick } from './live';
import { cancel, choices, nameOfOrder, order, walkHere, type Order } from './orders';
import { run, until } from './testkit';
import { createWorld, hour, me, pk, rel, type Person, type World } from './world';

const put = (w: World, p: Person, place: PlaceId, x: number, z: number) => { stop(w, p); Object.assign(p, { place, x: x + 0.5, z: z + 0.5, hidden: '' }); };
const at = (w: World, place: PlaceId, x: number, z: number) => put(w, me(w)!, place, x, z);
// 둘째 날 h시. 나와 모험을 안 떠난 사람 q를 마을 가운데에 세운다
function noon(h = 12): { w: World; m: Person; q: Person } {
  const w = createWorld(1, { ...DRAFT, name: '나린', traits: ['easy', 'kind'], silver: 40 });
  w.ev.next = 1e8; // 뜻밖의 일이 끼어들지 않게
  until(w, 2, h);
  const m = me(w)!;
  const q = w.people.find((p) => p !== m && !p.hidden) ?? w.people[0];
  put(w, m, 'village', 12, 10);
  put(w, q, 'village', 15, 10);
  q.steps = [{ k: 'stay', anim: 'idle', dur: 60 }];
  m.jobs = 0;
  w.met = {};
  return { w, m, q };
}
const cell = (p: Person) => [Math.floor(p.x), Math.floor(p.z)];

test('시키면 하던 일을 멈추고 바로 한다', () => {
  const { w, m } = noon();
  run(w, 10); // 스스로 무언가 하는 중
  at(w, 'village', 12, 10);
  expect(order(w, { k: 'walk', place: 'village', x: 20, z: 10 })).toBeNull();
  run(w, 5);
  expect(cell(m)).toEqual([20, 10]);
});
test('끝나면 8초 동안 기다렸다가 스스로 움직인다', () => {
  const { w, m } = noon();
  order(w, { k: 'walk', place: 'village', x: 13, z: 10 });
  run(w, 5);
  expect(cell(m)).toEqual([13, 10]);
  expect(w.orders).toHaveLength(0);
  expect(w.idle).toBeGreaterThan(3);
  run(w, 6);
  expect(m.steps.length).toBeGreaterThan(0);
});
test('넷까지만 줄을 서고 취소할 수 있다', () => {
  const { w, m } = noon();
  const o: Order = { k: 'walk', place: 'village', x: 20, z: 10 };
  for (let i = 0; i < 4; i++) expect(order(w, o)).toBeNull();
  expect(order(w, o)).toBe('네 가지까지만 시킬 수 있어요.');
  run(w, 0.2);
  cancel(w, 3);
  expect(w.busy).toBe(true);
  cancel(w, 0);
  expect(w.orders).toHaveLength(2);
  expect(w.busy).toBe(false);
  expect(m.steps).toHaveLength(0);
});
test('못 가는 곳은 시킬 수 없다', () => {
  const { w } = noon();
  expect(order(w, { k: 'walk', place: 'village', x: 3, z: 2 })).toBe('거기로는 갈 수 없어요.');
  expect(w.orders).toHaveLength(0);
});
test('말을 걸면 친해지고, 한 시간 안에는 다시 못 건다', () => {
  const { w, q } = noon();
  const before = rel(w, 'me', q.id);
  expect(order(w, { k: 'talk', to: q.id as 'fin' })).toBeNull();
  run(w, 8);
  expect(rel(w, 'me', q.id)).not.toBe(before);
  expect(w.orders).toHaveLength(0);
  expect(choices(w, { p: q }).find((c) => c.order.k === 'talk')!.why).toBe('방금 이야기했어요.');
});
test.each([['모험을 떠남', { hidden: 'away' }], ['집에 들어감', { hidden: 'home' }], ['주점에 들어감', { place: 'tavern' }]] as const)('말 걸러 가는데 상대가 %s', (_, change) => {
  const { w, q } = noon('hidden' in change && change.hidden === 'home' ? 23.2 : 12); // 낮에는 집에 있던 사람이 바로 나온다
  order(w, { k: 'talk', to: q.id as 'fin' });
  run(w, 0.5);
  stop(w, q);
  Object.assign(q, change);
  for (let i = 0; i < 100 && w.orders.length; i++) tick(w);
  expect(w.orders).toHaveLength(0);
  expect(w.note).toBe('멀리 가 버렸어요.');
});
test('상대가 일을 시작하면 방해하지 않는다', () => {
  const { w, q } = noon();
  order(w, { k: 'talk', to: q.id as 'fin' });
  run(w, 0.5);
  stop(w, q);
  q.steps = [{ k: 'stay', anim: 'use', dur: 120, mins: true }];
  run(w, 6);
  expect([w.orders.length, w.note]).toEqual([0, '지금은 바빠 보여요.']);
  expect(q.steps).toHaveLength(1);
});
test('일거리는 두 시간에 12닢, 하루 두 번', () => {
  const { w } = noon(9);
  const b = w.furn.find((f) => f.kind === 'board')!;
  const g = w.gold;
  const o: Order = { k: 'use', f: b.id, act: 'work' };
  const t = w.t;
  order(w, o);
  order(w, o);
  while (w.orders.length) tick(w);
  expect(w.gold).toBe(g + 24);
  expect((w.t - t) / 60).toBeGreaterThan(4);
  expect((w.t - t) / 60).toBeLessThan(4.6);
  expect(order(w, o)).toBe('오늘 일거리는 다 했어요.');
});
test('일하다 그만두면 은화도 없고 한 번으로 세지도 않는다', () => {
  const { w, m } = noon(9);
  const g = w.gold;
  order(w, { k: 'use', f: w.furn.find((f) => f.kind === 'board')!.id, act: 'work' });
  run(w, 12);
  cancel(w, 0);
  expect([w.gold, m.jobs, m.on]).toEqual([g, 0, null]);
});
test('밥을 사 먹으면 4닢이 들고, 은화가 모자라면 못 산다', () => {
  const { w, m } = noon();
  for (const p of w.people) p.treat = w.day; // 아무도 밥을 사 주지 않는 날
  at(w, 'tavern', 10, 2);
  m.food = 30;
  const c = w.furn.find((f) => f.kind === 'counter')!;
  const g = w.gold;
  expect(order(w, { k: 'use', f: c.id, act: 'eat' })).toBeNull();
  while (w.orders.length) tick(w);
  expect(w.gold).toBe(g - 4);
  expect(m.food).toBeGreaterThan(80);
  w.gold = 3;
  expect(order(w, { k: 'use', f: c.id, act: 'eat' })).toBe('은화가 모자라요.');
});
test('낮에도 잘 수 있고, 푹 자면 일어난다', () => {
  const { w, m } = noon();
  at(w, 'home', 3, 4);
  m.sleep = 60;
  order(w, { k: 'use', f: w.furn.find((f) => f.kind === 'bed')!.id, act: 'sleep' });
  run(w, 4);
  expect(asleep(m)).toBe(true);
  run(w, 12);
  expect(asleep(m)).toBe(false);
  expect(w.day).toBe(2);
  expect(hour(w)).toBeLessThan(17);
});
test('문을 누르면 들어가고, 이름은 자연스럽다', () => {
  const { w, m, q } = noon();
  const c = choices(w, { exit: 'tavern' })[0];
  expect(c.text).toBe('주점에 들어가기');
  order(w, c.order);
  run(w, 8);
  expect(m.place).toBe('tavern');
  expect(nameOfOrder(w, { k: 'talk', to: 'sera' })).toBe('세라에게 말 걸기');
  expect(q.id).not.toBe('me');
});
test('남이 말을 걸어도 시킨 일은 끊기지 않는다', () => {
  const { w, m, q } = noon();
  order(w, { k: 'walk', place: 'village', x: 26, z: 17 });
  run(w, 1);
  stop(w, q);
  Object.assign(q, { x: m.x, z: m.z });
  expect(approach(w, q, m, () => chat(w, q, m, 3))).toBe(true);
  for (let i = 0; i < 120 && w.orders.length; i++) tick(w);
  expect(w.met).toHaveProperty(pk('me', q.id)); // 말은 정말로 걸었다
  expect(cell(m)).toEqual([26, 17]);
});
test('같은 시드와 같은 지시면 같은 결과', () => {
  const play = () => { const { w, q } = noon(); order(w, { k: 'talk', to: q.id as 'fin' }); run(w, 200); return [w.log, w.rel, w.gold]; };
  expect(play()).toEqual(play());
});
test('못 가는 땅을 잘못 눌러도 가던 길을 간다. 갈 수 있는 땅이면 그리로 바꾼다', () => {
  const { w, m } = noon();
  expect(walkHere(w, 20, 10)).toBeNull();
  run(w, 0.5);
  expect(walkHere(w, 3, 2)).toBe('거기로는 갈 수 없어요.');
  expect(w.orders).toHaveLength(1);
  expect(walkHere(w, 18, 10)).toBeNull();
  expect(w.orders).toHaveLength(1);
  run(w, 5);
  expect(cell(m)).toEqual([18, 10]);
});
test('남이 쓰는 물건은 남이 쓰고 있다고 알린다', () => {
  const { w } = noon();
  const f = w.furn.find((f) => f.kind === 'dummy')!;
  f.by[0] = 'fin';
  expect(choices(w, { f })[0].why).toBe('다른 사람이 쓰고 있어요.');
});
test('배고픈 사람을 누르면 같이 밥 먹기에 낌새가 붙고, 못 하는 일에는 이유만 붙는다', () => {
  const { w, m } = noon();
  const q = w.people.find((p) => p.id === 'sera')!;
  put(w, m, 'tavern', 3, 6);
  put(w, q, 'tavern', 6, 6);
  Object.assign(q, { food: 50, hidden: '' });
  Object.assign(w, { arcs: [], gold: 40 });
  w.rel[pk('me', 'sera')] = 0;
  const of = (text: string) => choices(w, { p: q }).find((c) => c.text.startsWith(text))!;
  expect(of('같이 밥 먹기').feel).toBe('느낌이 좋아요.');
  expect(of('말 걸기').feel).toBe('');
  w.gold = 0;
  expect(of('같이 밥 먹기')).toMatchObject({ why: '은화가 모자라요.', feel: '' });
});
