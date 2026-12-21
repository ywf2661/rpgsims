import { expect, test } from 'vitest';
import { DRAFT, type Hero } from './data/hero';
import { decode, encode, openSaves } from './save';
import { walkable } from './sim/path';
import { order } from './sim/orders';
import { run, until } from './sim/testkit';
import { newEvents } from './sim/event';
import { createWorld, grid, me, type World } from './sim/world';
import { furnish, homeItems } from './sim/home';
import { FIRST } from './data/decor';
import { BASE_PLAN } from './data/plan';

const hero: Hero = { ...DRAFT, name: '<b>나', traits: ['kind', 'talky'], silver: 40 };
const some = (): World => { const w = createWorld(4, hero); until(w, 3, 12); return w; };
function box(init: Record<string, string> = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}
// 멀쩡한 저장에서 한 군데만 바꾼 것
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const bent = (f: (d: any) => void) => { const d = JSON.parse(encode(some())); f(d); return JSON.stringify(d); };

test.each([['마을에서', 2, 13], ['자는 중에', 3, 2], ['저녁에', 2, 19], ['막 시작해서', 1, 0]] as const)('%s 저장해도 그대로 이어진다', (_, d, h) => {
  const w = createWorld(4, hero);
  until(w, d, h);
  const b = decode(encode(w))!;
  expect(b).not.toBeNull();
  expect([b.t, b.day, b.hero, b.gold, b.spent, b.rel, b.log, b.met]).toEqual([w.t, w.day, w.hero, w.gold, w.spent, w.rel, w.log, w.met]);
  for (const p of b.people) {
    const q = w.people.find((x) => x.id === p.id)!;
    expect([p.place, p.hidden, p.jobs, p.treat, p.food]).toEqual([q.place, q.hidden, q.jobs, q.treat, q.food]);
    if (!p.hidden) expect(walkable(grid(b, p.place), Math.floor(p.x), Math.floor(p.z))).toBe(true);
  }
  until(b, d + 2, 12);
  expect(me(b)!.food).toBeGreaterThan(0);
});
test('앉아 있다 저장해도 다시 켠 뒤 시킨 일을 할 수 있다', () => {
  const w = some();
  const f = w.furn.find((x) => x.kind === 'bench' && x.place === 'village')!;
  Object.assign(me(w)!, { place: 'village', steps: [], on: null, x: 13.5, z: 14.5 });
  w.fight = null; // 낮이라 초원에서 싸우던 중일 수 있다
  expect(order(w, { k: 'use', f: f.id, act: 'sit' })).toBeNull();
  run(w, 6);
  expect(me(w)!.on).not.toBeNull();
  const b = decode(encode(w))!;
  expect(b.orders).toEqual([]);
  expect(order(b, { k: 'walk', place: 'village', x: 20, z: 17 })).toBeNull();
  run(b, 9);
  expect([Math.floor(me(b)!.x), Math.floor(me(b)!.z)]).toEqual([20, 17]);
});

test.each([
  ['빈 글', ''], ['잘린 글', '{'], ['모르는 버전', '{"v":99}'], ['null', 'null'],
  ['손댄 캐릭터', bent((d) => { d.hero.silver = 9999; })], ['캐릭터 없음', bent((d) => { d.hero = null; })],
  ['은화가 음수', bent((d) => { d.gold = -1; })], ['은화가 글', bent((d) => { d.gold = 'x'; })], ['은화가 소수', bent((d) => { d.gold = 1.5; })],
  ['한 명 모자람', bent((d) => { d.people.pop(); })], ['같은 사람 둘', bent((d) => { d.people[1] = d.people[0]; })], ['모르는 사람', bent((d) => { d.people[0].id = 'toString'; })],
  ['모르는 장소', bent((d) => { d.people[0].place = 'moon'; })], ['장소 밖', bent((d) => { d.people[0].x = 1e9; })], ['내가 사라짐', bent((d) => { d.people.find((p: { id: string }) => p.id === 'me').hidden = 'home'; })],
  ['욕구가 범위 밖', bent((d) => { d.people[0].food = 999; })], ['모르는 사이', bent((d) => { d.rel['fin-ghost'] = 3; })], ['사이가 범위 밖', bent((d) => { d.rel['azel-fin'] = 500; })],
  ['일지가 글이 아님', bent((d) => { d.log[0].text = { a: 1 }; })], ['날짜와 시각이 안 맞음', bent((d) => { d.day = 50; })],
])('이상한 저장은 null: %s', (_, raw) => expect(decode(raw)).toBeNull());

test('저장하고, 칸마다 따로 읽고, 지운다', () => {
  const b = box();
  const s = openSaves(() => b);
  const w = some();
  expect(s.save(1, w)).toBe(true);
  expect(s.list()).toEqual([null, { day: 3, gold: w.gold, name: '<b>나' }, null]);
  expect(s.load(0)).toEqual({ w: null, broken: false });
  expect(s.load(1).w!.day).toBe(3);
  expect(s.last()).toBe(0);
  s.setLast(1);
  expect(s.last()).toBe(1);
  s.clear(1);
  expect(s.list()[1]).toBeNull();
});
test('깨진 저장은 따로 남긴다', () => {
  const b = box({ 'rpgsims-0': '{oops' });
  const s = openSaves(() => b);
  expect(s.load(0)).toEqual({ w: null, broken: true });
  expect(b.getItem('rpgsims-0-broken')).toBe('{oops');
});
test('꽉 차거나 막힌 저장소', () => {
  const no = () => { throw Error('막힘'); };
  const s = openSaves(() => ({ getItem: no, setItem: no, removeItem: no }));
  expect(s.save(0, some())).toBe(false);
  expect(s.list()).toEqual([null, null, null]);
  expect(s.load(0)).toEqual({ w: null, broken: false });
  expect(s.last()).toBe(0);
  s.setLast(1);
  s.clear(0);
});
test('저장소를 꺼내는 것부터 막혀 있어도 게임은 시작된다', () => {
  const s = openSaves(() => { throw Error('SecurityError'); });
  expect([s.last(), s.load(0), s.list(), s.save(0, some())]).toEqual([0, { w: null, broken: false }, [null, null, null], false]);
});
test('겉모습이 없는 예전 저장도 열린다', () => {
  const b = decode(bent((d) => { for (const k of ['hair', 'hairColor', 'skin', 'outfit']) delete d.hero[k]; delete d.closet; }))!;
  expect(b).not.toBeNull();
  expect([b.hero!.hair, b.hero!.outfit, b.hero!.skin, b.hero!.hairColor, b.closet]).toEqual([b.hero!.job, b.hero!.job, -1, -1, [b.hero!.job]]);
});
test('던전 준비가 없는 예전 저장도 열린다', () => {
  const b = decode(bent((d) => { for (const k of ['worn', 'delve', 'lunch', 'pack']) delete d[k]; for (const m of Object.values(d.mates)) delete (m as Record<string, unknown>).worn; }))!;
  expect(b).not.toBeNull();
  expect([b.worn, b.delve, b.lunch, b.pack]).toEqual([{ weapon: 0, armor: 0 }, false, 0, null]);
});
test('던전 준비 값이 틀리면 못 연다', () => {
  for (const f of [(d: any) => { d.worn.weapon = 7; }, (d: any) => { d.lunch = 99; }, (d: any) => { d.delve = 'yes'; }, (d: any) => { d.worn = { weapon: 1 }; }]) expect(decode(bent(f))).toBeNull(); // eslint-disable-line @typescript-eslint/no-explicit-any
});
test('닳은 장비와 도시락은 저장된다', () => {
  const w = some();
  Object.assign(w, { worn: { weapon: 3, armor: 1 }, delve: true, lunch: 4 });
  w.mates.dorga = { lv: 1, xp: 0, hp: 30, hurt: 0, weapon: 1, worn: { weapon: 2, armor: 0 } };
  const b = decode(encode(w))!;
  expect([b.worn, b.delve, b.lunch, b.mates.dorga!.worn]).toEqual([w.worn, true, 4, { weapon: 2, armor: 0 }]);
});
test('사정이 없는 예전 동료 기록도 열리고, 사정은 저장된다. 틀린 사정은 못 연다', () => {
  const w = some();
  w.mates.dorga = { lv: 1, xp: 0, hp: 30, hurt: 0 };
  expect(decode(encode(w))!.mates.dorga!.errand).toBeUndefined();
  w.mates.dorga.errand = { day: 2, k: 'off' };
  expect(decode(encode(w))!.mates.dorga!.errand).toEqual({ day: 2, k: 'off' });
  for (const e of [{ day: 2, k: 'gone' }, { day: 9, k: 'due' }, { day: 2 }]) {
    const d = JSON.parse(encode(w));
    d.mates.dorga.errand = e;
    expect(decode(JSON.stringify(d)), JSON.stringify(e)).toBeNull();
  }
});
test('뜻밖의 일이 없는 예전 저장은 연 날의 다음 날 10시가 첫 일이다', () => {
  const b = decode(bent((d) => { delete d.ev; }))!;
  expect(b.ev).toEqual(newEvents(b.day));
  expect(b.ev.next).toBe(b.day * 1440 + 600);
});
test('벌어지는 중에 저장하면 같은 걸음의 처음부터 이어지고, 수습하던 중이면 다시 묻는다', () => {
  const w = some();
  w.ev = { next: w.t + 900, last: { dry: w.t - 50 }, bad: true, on: { k: 'dry', step: 'act', t: w.t - 10, place: 'village', x: 10.5, z: 8.5, pick: 'brew' }, marks: [{ k: 'dug', until: w.t + 2000, bed: 1 }], feast: 2 };
  const b = decode(encode(w))!;
  expect(b.ev).toEqual({ ...w.ev, on: { k: 'dry', step: 'on', t: w.t, place: 'village', x: 10.5, z: 8.5 } });
  w.ev.on = { k: 'theft', step: 'hint', t: w.t - 5, place: 'village', x: 9.5, z: 7.5, who: 'drifter' };
  expect(decode(encode(w))!.ev.on).toEqual({ ...w.ev.on, t: w.t });
});
test('뜻밖의 일 값이 틀리면 못 연다', () => {
  const on = { k: 'dry', step: 'on', t: 10, place: 'village', x: 10.5, z: 8.5 };
  for (const f of [
    (d: any) => { d.ev.next = 'soon'; }, // eslint-disable-line @typescript-eslint/no-explicit-any
    (d: any) => { d.ev.on = { ...on, k: 'boom' }; }, // eslint-disable-line @typescript-eslint/no-explicit-any
    (d: any) => { d.ev.on = { ...on, step: 'done' }; }, // eslint-disable-line @typescript-eslint/no-explicit-any
    (d: any) => { d.ev.on = { ...on, x: 99 }; }, // eslint-disable-line @typescript-eslint/no-explicit-any
    (d: any) => { d.ev.on = { ...on, who: 'nobody' }; }, // eslint-disable-line @typescript-eslint/no-explicit-any
    (d: any) => { d.ev.marks = [{ k: 'flood', until: 10 }]; }, // eslint-disable-line @typescript-eslint/no-explicit-any
    (d: any) => { d.ev.last = { boom: 3 }; }, // eslint-disable-line @typescript-eslint/no-explicit-any
    (d: any) => { delete d.ev.bad; }, // eslint-disable-line @typescript-eslint/no-explicit-any
  ]) expect(decode(bent(f)), f.toString()).toBeNull();
});
test('모르는 옷은 버리고 읽는다', () => {
  expect(decode(bent((d) => { d.closet = ['dragon']; }))!.closet).toEqual([hero.job]);
  expect(decode(bent((d) => { d.hero.outfit = 'rogue'; d.closet = ['warrior', 'warrior']; }))!.closet).toEqual(['warrior', 'rogue']);
  const w = some();
  w.closet.push('monk');
  expect(decode(encode(w))!.closet).toEqual(['warrior', 'monk']);
});

test('재료는 저장되고, 표에 없는 재료는 버리고, 범위 밖은 깨진 저장이다', () => {
  const w = some();
  w.mats = { scrap: 7, scale: 1 };
  expect(decode(encode(w))!.mats).toEqual({ scrap: 7, scale: 1 });
  expect(decode(bent((d) => { d.mats = { scrap: 3, oldthing: 9 }; }))!.mats).toEqual({ scrap: 3 });
  expect(decode(bent((d) => { delete d.mats; }))!.mats).toEqual({});
  for (const v of [-1, 1.5, 'x']) expect(decode(bent((d) => { d.mats = { scrap: v }; }))).toBeNull();
  expect(decode(bent((d) => { d.mats = [1]; }))).toBeNull();
});

test('집 단계와 모양이 저장되고, 없는 예전 저장은 오두막과 첫 모양이다', () => {
  const w = some();
  Object.assign(w.home, { tier: 2, build: 0 });
  w.hero!.house = 2;
  const b = decode(encode(w))!;
  expect([b.home, b.hero!.house]).toMatchObject([{ tier: 2, build: 0 }, 2]);
  const old = decode(bent((d) => { delete d.home; delete d.hero.house; }))!;
  expect([old.home, old.hero!.house]).toMatchObject([{ tier: 1, build: 0 }, 0]);
  expect(decode(bent((d) => { d.home = { tier: 4, build: 0 }; }))).toBeNull();
  expect(decode(bent((d) => { d.home = { tier: 1, build: d.day + 2 }; }))).toBeNull();
  expect(decode(bent((d) => { d.home = { tier: 1, build: 0, x: 1 }; }))).toBeNull();
});

const fresh = (): World => createWorld(4, hero);
test('예전 저장(집에 tier와 build만)이 열리고 가구 셋이 원래 자리에 있다', () => {
  const d = JSON.parse(encode(fresh())); d.home = { tier: 1, build: 0 };
  const v = decode(JSON.stringify(d))!;
  expect(v.home).toMatchObject({ bag: {}, wall: '', floor: '' });
  expect(v.furn.filter((f) => f.place === 'home').map((f) => [f.item, f.x, f.z])).toEqual([['straw', 0, 0], ['pot', 5, 0], ['smalltable', 4, 4]]);
});
test('놓은 물건, 창고, 벽지가 저장을 오간다', () => {
  const w = fresh(); w.home.tier = 2; w.home.bag = { crate: 2 }; w.home.wall = 'sage';
  furnish(w, [...homeItems(w), { k: 'chest', place: 'home', x: 8, z: 6, r: 1 }]);
  const v = decode(encode(w))!;
  expect(homeItems(v)).toEqual(homeItems(w));
  expect(v.home.bag).toEqual({ crate: 2 });
  expect(v.home.wall).toBe('sage');
});
test('표에 없는 물건이 든 저장이 열리고 그 물건만 빠진다', () => {
  const d = JSON.parse(encode(fresh()));
  d.home.items.push({ k: 'dragon', place: 'home', x: 6, z: 5, r: 0 }); d.home.bag = { dragon: 1, crate: 1 };
  const v = decode(JSON.stringify(d))!;
  expect(homeItems(v).map((i) => i.k)).toEqual(FIRST);
  expect(v.home.bag).toEqual({ crate: 1 });
});
test('침대가 빠진 배치는 처음 셋으로 돌아가고 나머지는 창고로 간다', () => {
  const d = JSON.parse(encode(fresh()));
  d.home.items = [{ k: 'pot', place: 'home', x: 5, z: 0, r: 0 }, { k: 'crate', place: 'home', x: 6, z: 5, r: 0 }];
  const v = decode(JSON.stringify(d))!;
  expect(homeItems(v).map((i) => i.k)).toEqual(FIRST);
  expect(v.home.bag).toEqual({ pot: 1, crate: 1 });
});
test('방 밖 자리의 물건이 든 저장은 거절된다', () => {
  const d = JSON.parse(encode(fresh()));
  d.home.items.push({ k: 'crate', place: 'home', x: 16, z: 5, r: 0 });
  expect(decode(JSON.stringify(d))).toBeNull();
});
test('작전은 저장되고, 없는 예전 저장은 기본 작전이고, 모르는 값이면 못 연다', () => {
  const w = some();
  w.plan = { ...BASE_PLAN, mood: 'rush', share: 'keep' };
  expect(decode(encode(w))!.plan).toEqual(w.plan);
  expect(decode(bent((d) => { delete d.plan; }))!.plan).toEqual(BASE_PLAN);
  expect(decode(bent((d) => { d.plan = { mood: 'careful' }; }))!.plan).toEqual({ ...BASE_PLAN, mood: 'careful' });
  expect(decode(bent((d) => { d.plan = { ...BASE_PLAN, mood: 'x' }; }))).toBeNull();
  expect(decode(bent((d) => { d.plan = 3; }))).toBeNull();
});
test('판의 고정 시드(던전 층 모양)는 저장되고, 없는 예전 저장은 그때의 시드로 읽는다', () => {
  const w = some();
  w.root = 1234;
  expect(decode(encode(w))!.root).toBe(1234);
  const old = decode(bent((d) => { delete d.root; }))!;
  expect(old.root).toBe(old.seed);
  expect(decode(bent((d) => { d.root = 'x'; }))).toBeNull();
});
