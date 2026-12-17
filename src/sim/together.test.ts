// 동료와 함께 싸운다
import { expect, test } from 'vitest';
import type { Npc } from '../data/folk';
import { DRAFT, type Hero, type Trait } from '../data/hero';
import { decode, encode } from '../save';
import { answer, hpOf, lvOf, maxHpOf, pleaWhy, spawn } from './fight';
import { order } from './orders';
import { run, until } from './testkit';
import { createWorld, me, rel, type World } from './world';

const hero = (traits: Trait[], more: Partial<Hero> = {}): Hero => ({ ...DRAFT, name: '나린', traits, ...more });
// 둘째 날 아침 10시, 초원 입구에 나와 동료들이 서 있고 괴물은 keep만 남긴다
function field(seed: number, mates: Npc[], keep = [0], traits: Trait[] = ['brave', 'kind'], more: Partial<Hero> = {}): World {
  const w = createWorld(seed, hero(traits, more));
  w.t = 1440 + 600;
  w.day = 2;
  w.party = mates;
  for (const [i, p] of w.people.entries()) {
    if (p.id !== 'me' && !mates.includes(p.id as Npc)) continue;
    Object.assign(p, { place: 'meadow', x: 1.5 + i * 0.1, z: 10.5 + (i % 3) * 0.6, hidden: '', steps: [], food: 90, sleep: 90 });
  }
  spawn(w);
  w.foes = w.foes.filter((f) => keep.includes(f.id));
  return w;
}
const who = (w: World, id: Npc) => w.people.find((p) => p.id === id)!;
const go = (w: World, sec = 60) => { for (let i = 0; i < sec * 2 && !w.fight; i++) run(w, 0.5); };
const finish = (w: World) => { for (let i = 0; i < 600 && w.fight; i++) run(w, 0.5); };
const fightKing = (seed: number, mates: Npc[]) => { const w = field(seed, mates, [5], ['brave', 'kind']); order(w, { k: 'fight', foe: 5 }); go(w); finish(w); return w; };

test('동료도 괴물을 치고, 셋이면 혼자 못 이기는 대왕슬라임을 자주 이긴다', () => {
  let [alone, three] = [0, 0];
  for (let s = 1; s <= 10; s++) {
    if (fightKing(s, []).foes.length === 0) alone++;
    if (fightKing(s, ['dorga', 'rowen']).foes.length === 0) three++;
  }
  expect(alone).toBeLessThanOrEqual(1);
  expect(three).toBeGreaterThanOrEqual(6);
});
test('괴물은 가장 가까운 사람을 친다', () => {
  const w = field(2, ['dorga'], [0]);
  const d = who(w, 'dorga');
  const f = w.foes[0];
  Object.assign(d, { x: f.x - 1.4, z: f.z });
  const mine = w.hp;
  for (let i = 0; i < 60 && hpOf(w, 'dorga') === maxHpOf(w, 'dorga'); i++) run(w, 0.5);
  expect(hpOf(w, 'dorga')).toBeLessThan(maxHpOf(w, 'dorga'));
  expect(w.hp).toBe(mine);
});
test('내가 쓰러져도 동료가 이기면 집에 실려 가지 않고 4분의 1로 일어난다', () => {
  const w = field(3, ['dorga', 'rowen'], [0]);
  order(w, { k: 'fight', foe: 0 });
  go(w);
  w.hp = 1;
  finish(w);
  expect([me(w)!.place, w.hurt, w.foes.length]).toEqual(['meadow', 0, 0]);
  expect(w.hp).toBeGreaterThan(0);
});
test('모두 쓰러지면 집에서 깨고, 동료는 다음 날 저녁까지 쉰다', () => {
  const w = field(4, ['dorga'], [5]);
  order(w, { k: 'fight', foe: 5 });
  go(w);
  w.hp = 1;
  w.mates.dorga = { lv: 1, xp: 0, hp: 1, hurt: 0 };
  finish(w);
  const d = who(w, 'dorga');
  expect([me(w)!.place, w.hurt > 0, w.mates.dorga!.hurt > 0, d.hidden]).toEqual(['home', true, true, 'home']);
  expect(w.party).toEqual(['dorga']); // 다쳐도 파티에 남는다
  run(w, 30);
  expect(d.hidden).toBe('home'); // 따라 나오지 않는다
  until(w, 3, 19);
  expect(d.hidden).toBe('');
});
test('이기면 동료도 경험치를 받고 레벨이 오르며, 함께 이기면 서로 가까워진다(하루 세 번까지)', () => {
  const w = field(5, ['dorga', 'rowen'], [0]);
  w.mates.dorga = { lv: 1, xp: 59, hp: maxHpOf(w, 'dorga'), hurt: 0 };
  const ups: number[] = []; // 싸움 한 번에 오른 사이
  for (let i = 0; i < 4; i++) {
    w.slain = [];
    spawn(w);
    w.foes = w.foes.filter((f) => f.id === 0);
    w.orders = [];
    for (const p of [me(w)!, who(w, 'dorga'), who(w, 'rowen')]) Object.assign(p, { place: 'meadow', x: 6.5, z: 8.5, steps: [], hidden: '' }); // 슬라임 앞에 다시 선다
    const [a, b] = [rel(w, 'me', 'dorga'), rel(w, 'dorga', 'rowen')];
    order(w, { k: 'fight', foe: 0 });
    const last = w.log[0];
    for (let k = 0; k < 600 && w.log[0] === last; k++) run(w, 0.1); // 일지에 무언가 적힐 때까지(이기면 적힌다)
    ups.push(Math.round(rel(w, 'me', 'dorga') - a) || 0, Math.round(rel(w, 'dorga', 'rowen') - b) || 0);
  }
  expect(w.log.filter((l) => l.text.includes('물리치고')).length).toBe(4);
  expect(lvOf(w, 'dorga')).toBe(2);
  expect(w.log.some((l) => l.text === '도르가가 2레벨이 됐다.')).toBe(true);
  expect(ups).toEqual([3, 3, 3, 3, 3, 3, 0, 0]);
});
test('겁이 많은 동료는 많이 다치면 싸움에서 물러난다', () => {
  const w = field(6, ['sera'], [5]);
  order(w, { k: 'fight', foe: 5 });
  go(w);
  const s = who(w, 'sera');
  Object.assign(s, { x: w.foes[0].x - 1, z: w.foes[0].z });
  w.mates.sera = { lv: 1, xp: 0, hp: maxHpOf(w, 'sera') * 0.45, hurt: 0 };
  run(w, 3);
  expect(s.say).toBe('저는 물러날게요');
  expect(s.x).toBeLessThan(w.foes[0].x - 2);
});
test('동료의 레벨과 다친 때는 저장되고, 예전 저장은 1레벨로 열린다', () => {
  const w = field(1, ['dorga']);
  w.mates.dorga = { lv: 3, xp: 20, hp: 30, hurt: 0 };
  const b = decode(encode(w))!;
  expect(b.mates).toEqual(w.mates);
  const d = JSON.parse(encode(w));
  delete d.mates;
  expect(lvOf(decode(JSON.stringify(d))!, 'dorga')).toBe(1);
});

// ── 멈추고 묻는 순간: 동료가 위험할 때 ──
// 대왕슬라임 앞에서 도르가가 막 위험해지려는 참
function danger(seed = 7): World {
  const w = field(seed, ['dorga'], [5], ['kind', 'quiet']); // 용감하면 위험한 동료 앞을 저절로 막는다
  order(w, { k: 'fight', foe: 5 });
  go(w);
  const d = who(w, 'dorga');
  Object.assign(d, { x: w.foes[0].x - 1, z: w.foes[0].z });
  w.mates.dorga = { lv: 1, xp: 0, hp: maxHpOf(w, 'dorga') * 0.27, hurt: 0 };
  for (let i = 0; i < 200 && !w.plea; i++) run(w, 0.1);
  return w;
}
test('동료가 처음 위험하면 물약이 있어도 묻는 것이 먼저고, 그다음부터는 알아서 마신다', () => {
  const w = field(7, ['dorga'], [5], ['kind', 'quiet']);
  w.potion = 2;
  order(w, { k: 'fight', foe: 5 });
  go(w);
  const d = who(w, 'dorga');
  Object.assign(d, { x: w.foes[0].x - 1, z: w.foes[0].z });
  w.mates.dorga = { lv: 1, xp: 0, hp: maxHpOf(w, 'dorga') * 0.27, hurt: 0 };
  for (let i = 0; i < 200 && !w.plea; i++) run(w, 0.1);
  expect([w.plea, w.potion]).toEqual(['dorga', 2]);
  expect(answer(w, 'hold')).toBe(true);
  w.mates.dorga!.hp = maxHpOf(w, 'dorga') * 0.27;
  for (let i = 0; i < 200 && w.potion === 2; i++) run(w, 0.1);
  expect([w.plea, w.potion]).toEqual([null, 1]);
  expect(hpOf(w, 'dorga')).toBeGreaterThan(maxHpOf(w, 'dorga') / 2);
});
test('동료 체력이 4분의 1 아래로 떨어지면 시간이 멈추고 묻는다. 한 번 나갈 때 한 번만', () => {
  const w = danger();
  expect(w.plea).toBe('dorga');
  const t = w.t;
  run(w, 2);
  expect(w.t).toBe(t);
  expect(pleaWhy(w, 'potion')).toBe('물약이 없어요.');
  w.potion = 1;
  const hp = hpOf(w, 'dorga');
  expect(answer(w, 'potion')).toBe(true);
  expect([w.plea, w.potion, hpOf(w, 'dorga')]).toEqual([null, 0, hp + maxHpOf(w, 'dorga') / 2]);
  w.mates.dorga!.hp = maxHpOf(w, 'dorga') * 0.27;
  run(w, 5);
  expect(w.plea).toBeNull();
});
test('막아서면 사이가 8 오르고, 그 뒤로는 동료 대신 내가 맞는다', () => {
  const w = danger();
  const r = rel(w, 'me', 'dorga');
  answer(w, 'cover');
  expect(Math.round(rel(w, 'me', 'dorga') - r)).toBe(8);
  const [mine, hers] = [w.hp, hpOf(w, 'dorga')];
  run(w, 6);
  expect(hpOf(w, 'dorga')).toBeGreaterThanOrEqual(hers);
  expect(w.hp).toBeLessThan(mine);
});
test('버티라고 했는데 쓰러지면 사이가 8 내려간다', () => {
  const w = danger();
  const r = rel(w, 'me', 'dorga');
  answer(w, 'hold');
  w.mates.dorga!.hp = 1;
  for (let i = 0; i < 100 && hpOf(w, 'dorga') > 0; i++) run(w, 0.1);
  expect(Math.round(rel(w, 'me', 'dorga') - r)).toBe(-8);
  expect(w.log.some((l) => l.text === '버티라고 했지만 도르가가 쓰러졌다.')).toBe(true);
});
test('동료 둘과 놔두면 일주일쯤에 3~4레벨이고, 5레벨까지는 열흘 넘게 걸린다', () => {
  for (const seed of [1, 2]) {
    const w = createWorld(seed, { ...DRAFT, name: '나린', traits: ['brave', 'hot'] });
    w.party = ['dorga', 'rowen'];
    w.rel = { 'dorga-me': 50, 'me-rowen': 50 };
    until(w, 8, 0);
    expect(w.lv, `시드 ${seed}`).toBeGreaterThanOrEqual(3);
    expect(w.lv, `시드 ${seed}`).toBeLessThanOrEqual(4);
    until(w, 11, 0);
    expect(w.lv, `시드 ${seed}`).toBeLessThan(5);
  }
}, 60_000);
