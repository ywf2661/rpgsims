// 던전 준비: 장비 닳기, 물약, 도시락, 준비해서 사기
import { expect, test } from 'vitest';
import type { Npc } from '../data/folk';
import { DRAFT, type Hero, type Trait } from '../data/hero';
import { maxHp, spawn } from './fight';
import { bill, buy, fixCost, prepWhy, usual, wear } from './kit';
import { choices, order } from './orders';
import { alone, run } from './testkit';
import { createWorld, edgeOf, mate, me, type World } from './world';

const hero = (traits: Trait[], more: Partial<Hero> = {}): Hero => ({ ...DRAFT, name: '나린', traits, ...more });
// 둘째 날 아침 10시, 나와 동료가 place의 (x, z)에 서 있다
export function at(seed: number, place: 'meadow' | 'cave1' | 'cave2', x: number, z: number, mates: Npc[] = [], traits: Trait[] = ['brave', 'kind'], more: Partial<Hero> = {}): World {
  const w = createWorld(seed, hero(traits, more));
  w.t = 1440 + 600;
  w.day = 2;
  w.party = mates;
  for (const [i, p] of w.people.entries()) {
    if (p.id !== 'me' && !mates.includes(p.id as Npc)) continue;
    Object.assign(p, { place, x: x + (i % 2) * 0.3, z: z + (i % 3) * 0.5, hidden: '', steps: [], food: 90, sleep: 90 });
  }
  w.dawn = 1;
  spawn(w);
  alone(w);
  return w;
}
// 초원의 던전 입구 앞에서 1층에 들어갔다가(cave) 마을로 돌아온다. 괴물은 없다
function trip(w: World, cave: boolean): void {
  w.foes = [];
  if (cave) { expect(order(w, { k: 'go', to: 'cave1' })).toBeNull(); for (let i = 0; i < 600 && me(w)!.place !== 'cave1'; i++) run(w, 0.5); }
  expect(order(w, { k: 'go', to: 'village' })).toBeNull();
  for (let i = 0; i < 1200 && me(w)!.place !== 'village'; i++) run(w, 0.5);
  expect(me(w)!.place).toBe('village');
}
// 초원에서 슬라임 곁에 체력 1로 서 있다가 쓰러진다
function faint(w: World): void {
  w.hp = 1;
  const f = w.foes.find((q) => q.place === 'meadow' && q.kind === 'slime')!;
  Object.assign(me(w)!, { x: f.x + 0.6, z: f.z });
  for (let i = 0; i < 600 && me(w)!.place !== 'home'; i++) run(w, 0.5);
  expect(me(w)!.place).toBe('home');
}

test('0단계 장비는 닳지 않는다', () => {
  const w = at(1, 'meadow', 25, 10);
  trip(w, true);
  expect(w.worn).toEqual({ weapon: 0, armor: 0 });
});
test('던전에 다녀오면 나와 동료의 장비가 한 칸 닳는다', () => {
  const w = at(2, 'meadow', 25, 10, ['dorga']);
  w.gear = { weapon: 1, armor: 1 };
  mate(w, 'dorga').weapon = 1;
  trip(w, true);
  expect(w.worn).toEqual({ weapon: 1, armor: 1 });
  expect(mate(w, 'dorga').worn).toEqual({ weapon: 1, armor: 0 });
  expect(w.log.some((l) => l.text === '장비가 조금 닳았다.')).toBe(true);
});
test('초원만 다녀오면 닳지 않는다', () => {
  const w = at(3, 'meadow', 25, 10);
  w.gear = { weapon: 1, armor: 1 };
  trip(w, false);
  expect(w.worn).toEqual({ weapon: 0, armor: 0 });
});
test('초원에서 쓰러지면 닳지 않는다', () => {
  const w = at(4, 'meadow', 5, 10);
  w.gear = { weapon: 1, armor: 1 };
  faint(w);
  expect(w.worn).toEqual({ weapon: 0, armor: 0 });
});
test('던전에 들어갔던 나들이에서 쓰러지면 두 칸 닳는다', () => {
  const w = at(5, 'meadow', 5, 10);
  w.gear = { weapon: 1, armor: 1 };
  w.delve = true;
  faint(w);
  expect(w.worn).toEqual({ weapon: 2, armor: 2 });
  expect(w.delve).toBe(false);
});
test('다 닳은 장비는 한 단계 아래처럼 쓰이고 체력은 새 최대를 넘지 않는다', () => {
  const w = at(6, 'meadow', 25, 10);
  w.gear = { weapon: 1, armor: 1 };
  w.worn = { weapon: 4, armor: 4 };
  w.hp = maxHp(w);
  const was = maxHp(w);
  wear(w, 1);
  expect(maxHp(w)).toBe(was - 8);
  expect(w.hp).toBe(maxHp(w));
  expect(edgeOf(w, 'me', 'weapon')).toBe(0);
  expect(w.log[0].text).toBe('무기와 갑옷이 다 닳았다. 시장에서 고칠 수 있다.');
  wear(w, 3);
  expect(w.worn).toEqual({ weapon: 5, armor: 5 });
});

// ── 도시락 ──
// 그곳 괴물 하나를 체력 1로 남기고 그 곁에서 싸워 이긴다
function brawlOnce(w: World, place: 'meadow' | 'cave1'): void {
  const f = w.foes.find((q) => q.place === place && q.kind !== 'king')!;
  w.foes = [f];
  f.hp = 1;
  Object.assign(me(w)!, { x: f.x + 0.8, z: f.z });
  for (let i = 0; i < 200 && w.foes.length; i++) run(w, 0.1);
  run(w, 0.5);
  expect(w.foes.length).toBe(0);
}
test('던전에서 이기면 배고픈 사람이 도시락을 먹는다', () => {
  const w = at(11, 'cave1', 4, 12, ['dorga']);
  w.lunch = 2;
  me(w)!.food = 40;
  brawlOnce(w, 'cave1');
  expect(w.lunch).toBe(1);
  expect(me(w)!.food).toBeGreaterThan(85);
});
test('초원에서는 도시락을 먹지 않는다', () => {
  const w = at(12, 'meadow', 5, 10, ['dorga']);
  w.lunch = 2;
  me(w)!.food = 40;
  brawlOnce(w, 'meadow');
  expect(w.lunch).toBe(2);
});
test('도시락이 없으면 그대로다', () => {
  const w = at(13, 'cave1', 4, 12);
  me(w)!.food = 40;
  brawlOnce(w, 'cave1');
  expect([w.lunch, me(w)!.food < 45]).toEqual([0, true]);
});
test('거둔 것 한 뙈기로 집의 솥에서 도시락 셋을 싼다', () => {
  const w = at(14, 'meadow', 5, 10);
  Object.assign(me(w)!, { place: 'home', x: 2.5, z: 2.5 });
  w.farm.bag.carrot = 1;
  w.farm.bag.wheat = 1;
  const pot = w.furn.find((f) => f.place === 'home' && f.kind === 'pot')!;
  const pack = () => choices(w, { f: pot }).find((c) => c.text === '거둔 것으로 도시락 싸기');
  expect(pack()?.why).toBeNull();
  expect(order(w, pack()!.order)).toBeNull();
  for (let i = 0; i < 60 && w.orders.length; i++) run(w, 0.5);
  expect([w.farm.bag.carrot, w.farm.bag.wheat, w.lunch]).toEqual([0, 1, 3]);
  expect(w.log.some((l) => l.text === '거둔 당근 한 뙈기로 도시락 세 개를 쌌다.')).toBe(true);
  w.lunch = 4;
  expect(pack()?.why).toBe('도시락은 여섯 개까지 들 수 있어요.');
  w.farm.bag.wheat = 0;
  expect(pack()).toBeUndefined();
});

// ── 준비해서 사기 ──
// 마을에서 동료 둘과. geared: 셋 모두 1단계 무기와 갑옷이 한 칸씩 닳았다
function town(seed: number, geared = false): World {
  const w = at(seed, 'meadow', 5, 10, ['dorga', 'fin']);
  for (const p of w.people) if (p.id === 'me' || w.party.includes(p.id as Npc)) Object.assign(p, { place: 'village', x: 13.5, z: 14.5 });
  if (geared) {
    Object.assign(w, { gear: { weapon: 1, armor: 1 }, worn: { weapon: 1, armor: 1 } });
    for (const id of w.party) Object.assign(mate(w, id), { weapon: 1, armor: 1, worn: { weapon: 1, armor: 1 } });
  }
  return w;
}
test('준비 값은 도시락 6닢, 물약 15닢, 닳은 한 칸에 단계마다 4닢이다', () => {
  expect(bill(town(21), { lunch: 3, potion: 2, fix: false }).sum).toBe(48);
  const w = town(22, true);
  expect(fixCost(w)).toBe(24);
  expect(bill(w, { lunch: 3, potion: 1, fix: true })).toEqual({ lunch: 18, potion: 15, fix: 24, sum: 57 });
  w.town.built.push({ k: 'smithy', at: 0, open: true });
  expect(fixCost(w)).toBe(12);
});
test('준비할 수 없는 까닭', () => {
  const w = town(23);
  w.gold = 47;
  expect(prepWhy(w, { lunch: 0, potion: 0, fix: false })).toBe('고른 것이 없어요.');
  expect(prepWhy(w, { lunch: 7, potion: 0, fix: false })).toBe('도시락은 여섯 개까지 들 수 있어요.');
  expect(prepWhy(w, { lunch: 0, potion: 4, fix: false })).toBe('물약은 세 병까지 들 수 있어요.');
  expect(prepWhy(w, { lunch: 1, potion: 0, fix: true })).toBe('고칠 장비가 없어요.');
  expect(prepWhy(w, { lunch: 3, potion: 2, fix: false })).toBe('은화가 모자라요.');
});
test('처음 준비는 사람 수만큼 도시락과 물약 하나다', () => {
  expect(usual(town(24))).toEqual({ lunch: 3, potion: 1, fix: false });
  expect(usual(town(25, true))).toEqual({ lunch: 3, potion: 1, fix: true });
});
test('시장에서 준비를 사면 지난번이 되고, 다음에는 들 수 있는 만큼만 고른다', () => {
  const w = town(26);
  w.gold = 100;
  const f = w.furn.find((q) => q.kind === 'stall')!;
  expect(order(w, { k: 'prep', f: f.id, pack: { lunch: 3, potion: 2, fix: false } })).toBeNull();
  for (let i = 0; i < 120 && w.orders.length; i++) run(w, 0.5);
  expect([w.gold, w.lunch, w.potion]).toEqual([52, 3, 2]);
  expect(w.log.some((l) => l.text === '시장에서 도시락 세 개와 물약 두 병을 샀다.')).toBe(true);
  expect(w.pack).toEqual({ lunch: 3, potion: 2, fix: false });
  expect(usual(w)).toEqual({ lunch: 3, potion: 1, fix: false });
});
test('고치면 닳은 칸이 모두 사라진다', () => {
  const w = town(27, true);
  w.gold = 100;
  buy(w, { lunch: 0, potion: 0, fix: true });
  expect([w.gold, w.worn, mate(w, 'dorga').worn]).toEqual([76, { weapon: 0, armor: 0 }, { weapon: 0, armor: 0 }]);
  expect(w.log[0].text).toBe('시장에서 장비를 고쳤다.');
  w.worn.weapon = 2;
  buy(w, { lunch: 1, potion: 0, fix: true });
  expect(w.log[0].text).toBe('시장에서 도시락 한 개를 샀다. 장비도 고쳤다.');
});
