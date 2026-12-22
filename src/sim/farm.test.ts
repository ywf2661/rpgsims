// 밭: 심고, 거두고, 판다
import { expect, test } from 'vitest';
import { CROPS } from '../data/crops';
import { DRAFT } from '../data/hero';
import { decode, encode } from '../save';
import { stop } from './act';
import { choices, order, type Order } from './orders';
import { alone, run, settled, until, watch } from './testkit';
import { createWorld, me, type World } from './world';

const DAY = 1440;
const fresh = (seed = 1) => { const w = createWorld(seed, { ...DRAFT, name: '나린', traits: ['brave', 'kind'], silver: 200 }); w.t = 600; return settled(alone(w)); };

test('처음에는 한 뙈기가 비어 있고, 심고 거둔 것은 저장해도 그대로다', () => {
  const w = fresh();
  expect(w.farm).toEqual({ beds: [{ crop: null, ripe: 0, seed: null }, null, null], bag: { carrot: 0, wheat: 0, pumpkin: 0 } });
  w.farm.beds[0] = { crop: 'wheat', ripe: w.t + 4 * DAY, seed: 'carrot' };
  w.farm.bag.carrot = 2;
  expect(decode(encode(w))!.farm).toEqual(w.farm);
});
test('새로 시작하면 밭이 어디 있는지 일지에 적는다', () => {
  expect(fresh().log.map((l) => l.text)).toEqual(['마을 서쪽에 작은 밭이 딸려 있다.', '나는 은화 200닢을 들고 마을에 도착했다.']);
});
test('밭이 없던 때의 저장도 열린다', () => {
  const d = JSON.parse(encode(fresh()));
  delete d.farm;
  d.been = ['home', 'tavern', 'village', 'meadow'];
  const w = decode(JSON.stringify(d))!;
  expect(w.farm).toEqual(fresh().farm);
  expect(w.log[0].text).toBe('마을 서쪽에 내 밭이 생겼다.');
  expect([...w.been].sort()).toEqual(['farm', 'home', 'meadow', 'tavern', 'village']);
});
const bed = { crop: null, ripe: 0, seed: null };
const bag = { carrot: 0, wheat: 0, pumpkin: 0 };
test.each([
  ['뙈기 넷', { beds: [bed, null, null, null], bag }],
  ['첫 뙈기가 없음', { beds: [null, null, null], bag }],
  ['모르는 작물', { beds: [{ ...bed, crop: 'rock' }, null, null], bag }],
  ['너무 먼 날', { beds: [{ ...bed, crop: 'carrot', ripe: 1e8 }, null, null], bag }],
  ['0 아래', { beds: [bed, null, null], bag: { ...bag, wheat: -1 } }],
  ['빠진 작물', { beds: [bed, null, null], bag: { carrot: 0 } }],
  ['글자', 'farm'],
])('이상한 밭은 읽지 않는다: %s', (_, farm) => {
  expect(decode(JSON.stringify({ ...JSON.parse(encode(fresh())), farm }))).toBeNull();
});

// ── 시키면 하는 일 ──
// 밭 앞에 세우고 시킨 일을 마칠 때까지 돌린다
const stand = (w: World, place: 'farm' | 'village') => { const m = me(w)!; stop(w, m); Object.assign(m, { place, x: 14.5, z: place === 'farm' ? 8.5 : 10.5, food: 100, sleep: 100 }); };
const plot = (w: World, i = 0) => w.furn.filter((f) => f.kind === 'plot')[i];
const stall = (w: World) => w.furn.find((f) => f.kind === 'stall')!;
const work = (w: World, o: Order) => { const no = order(w, o); if (no) return no; for (let i = 0; i < 80 && w.orders.length; i++) run(w, 0.5); return w.orders.length ? '안 끝남' : w.note || null; };
const menu = (w: World, i = 0) => choices(w, { f: plot(w, i) }).map((c) => [c.text, c.why]);

test('당근을 심으면 10닢이 들고, 이틀 뒤 거두면 다시 심을 때는 공짜다', () => {
  const w = fresh();
  Object.assign(w, { t: 7 * DAY + 600, day: 8 }); // 여름: 당근이 제철이 아니다(season.test.ts)
  stand(w, 'farm');
  expect(menu(w)).toEqual([['당근 심기 · 10닢', null], ['밀 심기 · 15닢', null], ['호박 심기 · 30닢', null]]);
  expect(work(w, { k: 'farm', f: plot(w).id, d: 'carrot' })).toBeNull();
  expect(w.gold).toBe(190);
  expect(w.farm.beds[0]).toMatchObject({ crop: 'carrot', seed: 'carrot' });
  expect(w.farm.beds[0]!.ripe - w.t).toBeGreaterThan(1.9 * DAY);
  expect(w.log[0].text).toBe('밭에 당근을 심었다.');
  w.t = w.farm.beds[0]!.ripe;
  expect(menu(w)).toEqual([['거두고 다시 심기', null], ['거두기만 하기', null]]);
  expect(work(w, { k: 'farm', f: plot(w).id, d: 'reap' })).toBeNull();
  expect([w.farm.bag.carrot, w.farm.beds[0]!.crop, w.gold]).toEqual([1, null, 190]);
  expect(menu(w)[0]).toEqual(['당근 다시 심기 · 공짜', null]);
  expect(work(w, { k: 'farm', f: plot(w).id, d: 'carrot' })).toBeNull();
  expect([w.farm.beds[0]!.crop, w.gold]).toEqual(['carrot', 190]);
  w.t = w.farm.beds[0]!.ripe;
  expect(work(w, { k: 'farm', f: plot(w).id, d: 'again' })).toBeNull();
  expect([w.farm.bag.carrot, w.farm.beds[0]!.crop, w.gold]).toEqual([2, 'carrot', 190]);
  expect(w.log[0].text).toBe('당근을 거두고 다시 심었다.');
});
test('자라는 동안에는 며칠 남았는지 알려 주고 거둘 수 없다', () => {
  const w = fresh();
  stand(w, 'farm');
  const left = (days: number, crop: 'carrot' | 'pumpkin' = 'pumpkin') => { w.farm.beds[0] = { crop, ripe: w.t + days * DAY, seed: crop }; return menu(w); };
  expect(left(5)).toEqual([['호박 거두기', '닷새 뒤면 다 자라요.']]);
  expect(left(2, 'carrot')).toEqual([['당근 거두기', '이틀 뒤면 다 자라요.']]);
  expect(left(1)).toEqual([['호박 거두기', '내일이면 다 자라요.']]);
  expect(left(0.1)).toEqual([['호박 거두기', '오늘 안에 다 자라요.']]);
  expect(order(w, { k: 'farm', f: plot(w).id, d: 'again' })).toBe('오늘 안에 다 자라요.');
  expect(order(w, { k: 'farm', f: plot(w).id, d: 'wheat' })).toBe('벌써 무언가 자라고 있어요.');
});
test('오래 안 거둬도 썩지 않는다', () => {
  const w = fresh();
  stand(w, 'farm');
  w.farm.beds[0] = { crop: 'wheat', ripe: w.t, seed: 'wheat' };
  w.t += 20 * DAY;
  w.day += 20;
  expect(work(w, { k: 'farm', f: plot(w).id, d: 'reap' })).toBeNull();
  expect(w.farm.bag.wheat).toBe(1);
});
test('둘째 뙈기는 40닢, 셋째는 80닢에 일군다', () => {
  const w = fresh();
  stand(w, 'farm');
  expect(menu(w, 2)).toEqual([['밭 일구기 · 40닢', null]]);
  expect(work(w, { k: 'farm', f: plot(w, 2).id, d: 'dig' })).toBeNull();
  expect([w.gold, w.farm.beds.map(Boolean)]).toEqual([160, [true, false, true]]);
  expect(menu(w, 1)).toEqual([['밭 일구기 · 80닢', null]]);
  expect(work(w, { k: 'farm', f: plot(w, 1).id, d: 'dig' })).toBeNull();
  expect([w.gold, w.farm.beds.map(Boolean)]).toEqual([80, [true, true, true]]);
  expect(order(w, { k: 'farm', f: plot(w, 1).id, d: 'dig' })).toBe('벌써 일군 밭이에요.');
});
test('거둔 것은 시장에서 한꺼번에 판다', () => {
  const w = fresh();
  stand(w, 'village');
  const sells = () => choices(w, { f: stall(w) }).find((c) => c.order.k === 'sell');
  expect(sells()).toBeUndefined();
  w.farm.bag = { carrot: 1, wheat: 1, pumpkin: 0 };
  expect(sells()!.text).toBe('거둔 것 모두 팔기 · 65닢');
  expect(work(w, { k: 'sell', f: stall(w).id })).toBeNull();
  expect([w.gold, w.farm.bag]).toEqual([265, { carrot: 0, wheat: 0, pumpkin: 0 }]);
  expect(w.log[0].text).toBe('당근과 밀을 팔아 은화 65닢을 받았다.');
  expect(order(w, { k: 'sell', f: stall(w).id })).toBe('팔 것이 없어요.');
});
test('하다가 그만두면 은화도 작물도 그대로다', () => {
  const w = fresh();
  stand(w, 'farm');
  for (const [d, i] of [['carrot', 0], ['dig', 1]] as const) {
    const was = JSON.stringify([w.gold, w.farm]);
    order(w, { k: 'farm', f: plot(w, i).id, d });
    while (me(w)!.on?.f.kind !== 'plot') run(w, 0.1);
    run(w, 1);
    stop(w, me(w)!);
    w.orders = []; w.busy = false;
    expect(JSON.stringify([w.gold, w.farm])).toBe(was);
  }
});
test('은화가 모자라면 까닭을 알려 주고 0 아래로 내려가지 않는다', () => {
  const w = fresh();
  stand(w, 'farm');
  w.gold = 12;
  expect(menu(w)).toEqual([['당근 심기 · 10닢', null], ['밀 심기 · 15닢', '은화가 모자라요.'], ['호박 심기 · 30닢', '은화가 모자라요.']]);
  expect(order(w, { k: 'farm', f: plot(w, 1).id, d: 'dig' })).toBe('은화가 모자라요.');
  order(w, { k: 'farm', f: plot(w).id, d: 'carrot' });
  while (!me(w)!.on) run(w, 0.1);
  w.gold = 3; // 심는 사이에 은화가 없어졌다
  for (let i = 0; i < 60 && w.orders.length; i++) run(w, 0.5);
  expect([w.gold, w.farm.beds[0]!.crop]).toEqual([3, null]);
});

// ── 놔두면 하는 일 ──
test('한 번 심어 두면 놔둬도 거두고 팔고 다시 심는다', () => {
  for (const seed of [1, 2, 3]) {
    const w = fresh(seed);
    w.ev.next = 1e8; // 사건(상인의 씨앗 따위)이 끼어들지 않게
    w.hero!.traits = ['brave', 'greedy'];
    w.farm.beds[0] = { crop: 'carrot', ripe: w.t + DAY, seed: 'carrot' };
    const said: Record<string, number> = {};
    let last = w.log[0];
    watch(w, 12, 'me', () => { if (w.log[0] !== last) { last = w.log[0]; const k = last.text.replace(/\d+/, 'n'); said[k] = (said[k] ?? 0) + 1; } });
    expect(said['당근을 거두고 다시 심었다.'] ?? 0, `시드 ${seed}`).toBeGreaterThanOrEqual(3);
    expect(said['당근을 팔아 은화 n닢을 받았다.'] ?? 0, `시드 ${seed}`).toBeGreaterThanOrEqual(2);
    expect(w.farm.beds[0]!.crop).toBe('carrot');
  }
});
test('거두기만 하고 놔두면 남긴 씨로 다시 심는다', () => {
  const w = fresh();
  w.farm.beds[0] = { crop: null, ripe: 0, seed: 'wheat' };
  until(w, 3, 18); // 사흘째 안에
  expect(w.farm.beds[0]!.crop).toBe('wheat');
});
test('아무것도 안 심었으면 스스로 씨앗을 사거나 땅을 일구지 않는다', () => {
  const w = fresh();
  w.ev.next = 1e8; // 떠돌이 상인의 씨앗은 묻는 창에서 고른 것이다
  watch(w, 10, 'me');
  expect(w.farm).toEqual(fresh().farm);
});
test('세 뙈기를 굴려도 하루 벌이가 40닢을 넘지 않는다', () => {
  for (const c of Object.values(CROPS)) expect((c.price / c.days) * 3).toBeLessThanOrEqual(40);
});
test('밭에 있다가 배고프거나 밤이 되어도 멈추지 않는다', () => {
  for (const seed of [1, 2, 3]) {
    const w = fresh(seed);
    w.farm.beds = [1, 2, 3].map(() => ({ crop: 'carrot' as const, ripe: w.t, seed: 'carrot' as const }));
    stand(w, 'farm');
    Object.assign(me(w)!, { food: 30, sleep: 40 });
    const { low, stuck } = watch(w, 10, 'me');
    expect(low).toBeLessThan(0.05);
    expect(stuck).toBeLessThan(30);
  }
});
test('밭까지 따라온 동료가 배고프면 돌아가 먹고, 헤어지면 밭에 남지 않는다', () => {
  const w = fresh();
  const p = w.people.find((q) => q.id === 'miren')!;
  w.party = ['miren'];
  stop(w, p);
  Object.assign(p, { hidden: '', place: 'farm', x: 12.5, z: 8.5, food: 20 });
  stand(w, 'farm');
  for (let i = 0; i < 400 && p.food < 60; i++) { me(w)!.food = 100; w.idle = 0; run(w, 0.5); }
  expect(p.food).toBeGreaterThan(60);
  stop(w, p);
  w.party = [];
  Object.assign(p, { hidden: '', place: 'farm', x: 12.5, z: 8.5 });
  for (let i = 0; i < 120 && p.place === 'farm'; i++) run(w, 0.5);
  expect(p.place).not.toBe('farm');
});
