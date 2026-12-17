// 던전 준비: 장비 닳기, 물약, 도시락, 준비해서 사기
import { expect, test } from 'vitest';
import type { Npc } from '../data/folk';
import { DRAFT, type Hero, type Trait } from '../data/hero';
import { maxHp, spawn } from './fight';
import { wear } from './kit';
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
