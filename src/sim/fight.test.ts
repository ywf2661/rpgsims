import { expect, test } from 'vitest';
import { DRAFT, type Hero, type Trait } from '../data/hero';
import { START } from '../data/lines';
import { decode, encode } from '../save';
import { guard, maxHp, raise, retreat, spare, spawn } from './fight';
import { order, walkHere } from './orders';
import { run } from './testkit';
import { createWorld, me, type World } from './world';

const hero = (traits: Trait[], more: Partial<Hero> = {}): Hero => ({ ...DRAFT, name: '나린', traits, ...more });
// 초원에서 괴물 하나만 두고 시작한다
function field(seed: number, traits: Trait[], keep = [0], more: Partial<Hero> = {}): World {
  const w = createWorld(seed, hero(traits, more));
  w.t = 600; // 첫날 아침 10시
  Object.assign(me(w)!, { place: 'meadow', x: 1.5, z: 10.5 });
  spawn(w);
  w.foes = w.foes.filter((f) => keep.includes(f.id));
  return w;
}
const go = (w: World, sec = 60) => { for (let i = 0; i < sec * 2 && !w.fight; i++) run(w, 0.5); };
const finish = (w: World) => { for (let i = 0; i < 400 && w.fight; i++) run(w, 0.5); };

test('마을 어귀에서 초원으로 나가고 30분이 걸린다', () => {
  const w = createWorld(3, hero(['brave', 'kind']));
  w.t = 600;
  expect(order(w, { k: 'go', to: 'meadow' })).toBeNull();
  run(w, 3);
  expect(me(w)!.place).toBe('meadow');
  expect(w.t).toBeGreaterThan(630);
  expect(w.foes.length).toBeGreaterThan(3);
});
test('1레벨 혼자서도 괴물 한 마리는 열에 아홉 넘게 이기고 은화와 경험치를 얻는다', () => {
  let win = 0;
  for (let s = 1; s <= 20; s++) for (const id of [0, 2]) {
    const w = field(s, ['brave', 'kind'], [id]);
    const gold = w.gold;
    expect(order(w, { k: 'fight', foe: id })).toBeNull();
    go(w);
    expect(w.fight).not.toBeNull();
    finish(w);
    if (w.gold > gold && w.xp > 0 && !w.hurt) win++;
    expect(w.orders).toEqual([]);
  }
  expect(win).toBeGreaterThanOrEqual(36);
});
test('겁이 많으면 물러나고 용감하면 끝까지 싸운다', () => {
  const ran = (t: Trait) => {
    let n = 0;
    for (let s = 1; s <= 10; s++) {
      const w = field(s, [t, 'kind'], [5]); // 대왕슬라임
      order(w, { k: 'fight', foe: 5 });
      go(w);
      finish(w);
      if (w.foes.length && !w.hurt) n++;
    }
    return n;
  };
  expect(ran('timid')).toBeGreaterThanOrEqual(8);
  expect(ran('brave')).toBe(0);
});
test('쓰러지면 집에서 눈을 뜨고, 번 은화 절반을 잃고, 다음 날 저녁까지 초원에 못 간다', () => {
  const w = field(1, ['brave', 'kind'], [5]);
  Object.assign(w, { gold: 50, trip: 20, hp: 1 });
  order(w, { k: 'fight', foe: 5 });
  go(w);
  finish(w);
  expect([me(w)!.place, w.gold, w.day]).toEqual(['home', 40, 1]);
  expect(w.hp).toBeGreaterThan(0);
  expect(w.hurt).toBe(1440 + 18 * 60);
  expect(order(w, { k: 'go', to: 'meadow' })).toBe('다친 데가 나을 때까지는 쉬어야 해요.');
  w.t = w.hurt;
  run(w, 0.1);
  expect(w.hurt).toBe(0);
});
test('후퇴하면 잃는 것 없이 입구로 돌아간다', () => {
  const w = field(2, ['brave', 'kind'], [5]);
  order(w, { k: 'fight', foe: 5 });
  go(w);
  expect(walkHere(w, 3, 10)).toBe('싸우는 중이에요. 물러나려면 후퇴를 누르세요.');
  const gold = w.gold;
  retreat(w);
  run(w, 12);
  expect([w.fight, w.gold, me(w)!.place]).toEqual([null, gold, 'meadow']);
  expect(me(w)!.x).toBeLessThan(2);
});
test('지키면 덜 다친다', () => {
  const lost = (g: boolean) => {
    let n = 0;
    for (let s = 1; s <= 10; s++) {
      const w = field(s, ['brave', 'kind'], [5]);
      order(w, { k: 'fight', foe: 5 });
      go(w);
      if (g) { guard(w); expect(guard(w)).toBe(false); }
      run(w, 8);
      n += maxHp(w) - w.hp;
    }
    return n;
  };
  expect(lost(true)).toBeLessThan(lost(false) * 0.7);
});
test('싸움이 끝나면 시켜 둔 일을 이어서 한다', () => {
  const w = field(4, ['brave', 'kind']);
  const f = w.foes[0];
  order(w, { k: 'walk', place: 'meadow', x: Math.floor(f.x), z: Math.floor(f.z) });
  order(w, { k: 'go', to: 'village' });
  go(w);
  finish(w);
  run(w, 25);
  expect(me(w)!.place).toBe('village');
});
test('레벨이 오르면 스탯을 하나 올릴 수 있고, 저장해도 남는다', () => {
  const w = field(5, ['brave', 'kind']);
  w.xp = 59;
  order(w, { k: 'fight', foe: 0 });
  go(w);
  finish(w);
  expect([w.lv, spare(w), w.hp]).toEqual([2, 1, maxHp(w)]);
  const hp = maxHp(w);
  raise(w, 'vit');
  expect([spare(w), maxHp(w)]).toEqual([0, hp + 5]);
  raise(w, 'vit');
  expect(maxHp(w)).toBe(hp + 5); // 남은 점수가 없다
  const b = decode(encode(w))!;
  expect([b.lv, b.xp, b.hp, b.up, b.slain]).toEqual([w.lv, w.xp, w.hp, w.up, w.slain]);
  expect(b.foes.some((f) => f.id === 0)).toBe(false); // 잡은 괴물은 다음 날 아침에 돌아온다
});
test('싸우기가 생기기 전의 저장도 열린다', () => {
  const d = JSON.parse(encode(createWorld(1, hero(['brave', 'kind']))));
  for (const k of ['hp', 'lv', 'xp', 'hurt', 'up', 'slain', 'dawn', 'trip']) delete d[k];
  const w = decode(JSON.stringify(d))!;
  expect([w.lv, w.xp, w.hp]).toEqual([1, 0, maxHp(w)]);
});
test('괴물은 아침 8시에 돌아온다', () => {
  const w = createWorld(1, hero(['brave', 'kind']));
  const n = w.foes.length;
  w.foes.pop();
  w.slain = [5];
  while (w.day < 2 || w.t % 1440 < 490) run(w, 1);
  expect([w.foes.length, w.slain]).toEqual([n, []]);
});
test('싸울 때 하는 말도 열네 자를 넘지 않는다', () => {
  for (const s of Object.values(START).flat()) expect([...s].length, s).toBeLessThanOrEqual(14);
});
