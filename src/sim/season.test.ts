// 계절: 7일마다 바뀌고, 제철 작물은 하루 일찍 자라고, 겨울에는 밭을 쉰다
import { expect, test } from 'vitest';
import { DRAFT } from '../data/hero';
import { seasonOf } from '../data/season';
import { stop } from './act';
import { choreWhy, chores } from './farm';
import { choices, order, type Order } from './orders';
import { scenes } from './scene';
import { alone, run, settled } from './testkit';
import { tick } from './live';
import { createWorld, me, type World } from './world';

const DAY = 1440;
const fresh = (day = 1) => { const w = createWorld(1, { ...DRAFT, name: '나린', traits: ['brave', 'kind'], silver: 200 }); Object.assign(w, { t: (day - 1) * DAY + 600, day }); return settled(alone(w)); };
const plot = (w: World) => w.furn.find((f) => f.kind === 'plot')!;
const stand = (w: World) => { const m = me(w)!; stop(w, m); Object.assign(m, { place: 'farm', x: 14.5, z: 8.5, food: 100, sleep: 100 }); };
const work = (w: World, o: Order) => { const no = order(w, o); if (no) return no; for (let i = 0; i < 80 && w.orders.length; i++) run(w, 0.5); return w.orders.length ? '안 끝남' : w.note || null; };
// 심고 나서 다 자라기까지 며칠
const sow = (day: number, c: 'carrot' | 'wheat' | 'pumpkin') => {
  const w = fresh(day);
  stand(w);
  expect(work(w, { k: 'farm', f: plot(w).id, d: c })).toBeNull();
  return Math.round((w.farm.beds[0]!.ripe - w.t) / DAY);
};

test('계절은 7일마다 바뀌고 한 해는 28일이다', () => {
  expect([1, 7, 8, 14, 15, 21, 22, 28, 29, 40].map(seasonOf)).toEqual(['spring', 'spring', 'summer', 'summer', 'fall', 'fall', 'winter', 'winter', 'spring', 'summer']);
});
test('계절의 첫날에만 일지를 적는다', () => {
  const at = (day: number) => {
    const w = fresh(day - 1);
    w.t = (day - 1) * DAY - 0.01;
    tick(w);
    expect(w.day).toBe(day);
    return w.log.filter((l) => l.day === day).map((l) => l.text).filter((t) => t.endsWith('이 왔다.'));
  };
  expect([8, 15, 22, 29, 3].map(at)).toEqual([['여름이 왔다.'], ['가을이 왔다.'], ['겨울이 왔다.'], ['봄이 왔다.'], []]);
});
test('제철 작물은 하루 일찍 자라고, 제철이 아니면 그대로다', () => {
  expect(sow(1, 'carrot')).toBe(1);
  expect(sow(8, 'carrot')).toBe(2);
  expect(sow(8, 'wheat')).toBe(3);
  expect(sow(15, 'pumpkin')).toBe(5);
  expect(sow(1, 'pumpkin')).toBe(6);
});
test('심기 메뉴에 제철이라고 흐린 글로 붙인다', () => {
  const w = fresh(8);
  stand(w);
  expect(choices(w, { f: plot(w) }).map((c) => c.feel)).toEqual(['', '제철이라 하루 일찍 자라요.', '']);
});
test('겨울에는 새로 심지 못하고, 자라던 것은 거둘 수 있다', () => {
  const w = fresh(22);
  stand(w);
  const f = plot(w);
  for (const d of ['carrot', 'wheat', 'pumpkin'] as const) expect(choreWhy(w, f, d)).toBe('겨울에는 밭을 쉬어요.');
  w.farm.odd = 'gold';
  expect(choreWhy(w, f, 'odd')).toBe('겨울에는 밭을 쉬어요.');
  w.farm.beds[0] = { crop: 'pumpkin', ripe: w.t - 1, seed: 'pumpkin' };
  expect(choreWhy(w, f, 'reap')).toBeNull();
  expect(choreWhy(w, f, 'again')).toBe('겨울에는 밭을 쉬어요.');
  expect(choices(w, { f }).map((c) => c.text)).toEqual(['호박 거두기']);
  expect(chores(w)).toEqual([[f, 'reap']]); // 놔두면 거두기만 한다
  w.farm.beds[0] = { crop: null, ripe: 0, seed: 'pumpkin' };
  expect(chores(w)).toEqual([]); // 남긴 씨도 심지 않는다
});
test('계절마다 그 계절의 상황 대사가 맞는다', () => {
  const at = (day: number) => { const w = fresh(day); const [p, q] = w.people.filter((x) => x.id !== 'me'); return scenes(w, p, q).filter((s) => ['spring', 'summer', 'fall', 'winter'].includes(s)); };
  expect([1, 8, 15, 22].map(at)).toEqual([['spring'], ['summer'], ['fall'], ['winter']]);
});
