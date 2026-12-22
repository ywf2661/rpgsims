// 동료와 함께 싸운다
import { expect, test } from 'vitest';
import type { Npc } from '../data/folk';
import { DRAFT, type Hero, type Trait } from '../data/hero';
import { decode, encode } from '../save';
import { hpOf, limit, lvOf, maxHp, maxHpOf, spawn } from './fight';
import type { Plan } from '../data/plan';
import { order } from './orders';
import { tick } from './live';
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

// ── 동료가 위험할 때: 멈추지 않고 작전대로 ──
// 대왕슬라임 앞에서 도르가가 막 위험해지려는 참. 처음 4분의 1 아래로 떨어질 때까지 돌린다
function danger(seed = 7, plan: Partial<Plan> = {}, potion = 0): World {
  const w = field(seed, ['dorga'], [5], ['kind', 'quiet'], { job: 'wizard' }); // 용감하면 위험한 동료 앞을 저절로 막는다. 나는 멀리서 친다
  Object.assign(w.plan, { back: 'never' }, plan); // 물러나지 않고 버틴다
  w.potion = potion;
  order(w, { k: 'fight', foe: 5 });
  go(w);
  const d = who(w, 'dorga');
  Object.assign(d, { x: w.foes[0].x - 1, z: w.foes[0].z });
  w.mates.dorga = { lv: 1, xp: 0, hp: maxHpOf(w, 'dorga') * 0.27, hurt: 0 };
  w.hp = maxHp(w); // 나는 멀쩡하다(물약은 동료 몫)
  for (let i = 0; i < 200 && !w.pled && hpOf(w, 'dorga') <= maxHpOf(w, 'dorga') * 0.27; i++) run(w, 0.1);
  return w;
}
test('동료가 위험해도 시간이 멈추지 않는다. 물약을 아끼고 뒤에서 돕게 했으면 버티라고 한다', () => {
  const w = danger();
  expect([w.plea, w.pled, w.fight?.hold]).toEqual([null, true, 'dorga']);
  const t = w.t;
  run(w, 2);
  expect(w.t).toBeGreaterThan(t);
});
test('물약을 바로 쓰면 위험한 동료에게 건넨다', () => {
  const w = danger(7, { potion: 'use' }, 2);
  expect(w.plea).toBeNull();
  expect(w.potion).toBe(1);
  expect(hpOf(w, 'dorga')).toBeGreaterThan(maxHpOf(w, 'dorga') / 2);
});
test('물약을 바로 쓰기로 했어도 물약이 없으면 다음 규칙(앞에서 막기면 막아선다)으로 넘어간다', () => {
  const w = danger(7, { potion: 'use', spot: 'front' });
  expect([w.plea, w.fight?.cover]).toEqual([null, 'dorga']);
});
test('물약을 아끼면 처음 위험할 때는 건네지 않고, 그다음부터 4분의 1 아래에서 알아서 마신다', () => {
  const w = danger(7, {}, 2);
  expect(w.potion).toBe(2);
  w.mates.dorga!.hp = maxHpOf(w, 'dorga') * 0.27;
  for (let i = 0; i < 200 && w.potion === 2; i++) run(w, 0.1);
  expect([w.plea, w.potion]).toEqual([null, 1]);
  expect(hpOf(w, 'dorga')).toBeGreaterThan(maxHpOf(w, 'dorga') / 2);
});
test('앞에서 막기면 내가 막아서서 사이가 8 오르고, 그 뒤로는 동료 대신 내가 맞는다', () => {
  const r = rel(danger(7, { spot: 'back' }), 'me', 'dorga');
  const w = danger(7, { spot: 'front' });
  expect(w.fight?.cover).toBe('dorga');
  expect(Math.round(rel(w, 'me', 'dorga') - r)).toBe(8);
  const [mine, hers] = [w.hp, hpOf(w, 'dorga')];
  run(w, 6);
  expect(hpOf(w, 'dorga')).toBeGreaterThanOrEqual(hers);
  expect(w.hp).toBeLessThan(mine);
});
test('버티라고 했는데 쓰러지면 사이가 8 내려간다', () => {
  const w = danger(); // 버티라고 했다
  const r = rel(w, 'me', 'dorga');
  w.mates.dorga!.hp = 1;
  for (let i = 0; i < 100 && hpOf(w, 'dorga') > 0; i++) run(w, 0.1);
  expect(Math.round(rel(w, 'me', 'dorga') - r)).toBe(-8);
  expect(w.log.some((l) => l.text === '버티라고 했지만 도르가가 쓰러졌다.')).toBe(true);
});
// 한두 판의 운에 기대지 않게 여섯 판을 본다(사건이 늘어 우연의 차례가 바뀌면 한 판이 하루 당겨지기도 한다)
test('동료 둘과 놔두면 일주일쯤에 3~4레벨이고, 5레벨까지는 대개 열흘 넘게 걸린다', () => {
  let early = 0;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const w = createWorld(seed, { ...DRAFT, name: '나린', traits: ['brave', 'hot'] });
    w.party = ['dorga', 'rowen'];
    w.rel = { 'dorga-me': 50, 'me-rowen': 50 };
    until(w, 8, 0);
    expect(w.lv, `시드 ${seed}`).toBeGreaterThanOrEqual(3);
    expect(w.lv, `시드 ${seed}`).toBeLessThanOrEqual(4);
    until(w, 11, 0);
    if (w.lv >= 5) early++;
  }
  expect(early).toBeLessThanOrEqual(2); // 동료가 바깥에서 곁에 붙어 다니게 되어 조금 빨라졌다(열두 판에 0번에서 3번, 2026-12-22)
}, 120_000);

// ── 작전: 물러날 때, 싸우는 태도, 노릴 상대 ──
test('물러날 때 기준: 많이 다치면 4분의 1, 싸우는 중에는 내가 용감하면 한 단계 낮게, 겁 많으면 한 단계 높게', () => {
  const lim = (traits: Trait[], back: Plan['back']) => { const w = field(1, [], [], traits); w.plan.back = back; return [limit(w, 'fight'), limit(w, 'trip')]; };
  expect(lim(['kind', 'quiet'], 'low')).toEqual([0.25, 0.5]);
  expect(lim(['brave', 'quiet'], 'low')).toEqual([0, 0.5]); // 집에 돌아오는 기준은 작전만 따른다
  expect(lim(['timid', 'quiet'], 'low')).toEqual([0.5, 0.5]);
  expect(lim(['timid', 'quiet'], 'never')).toEqual([0.25, 0.3]);
  expect(lim(['brave', 'quiet'], 'half')).toEqual([0.25, 0.6]);
});
test('내가 고른 싸움에서도 반쯤 다치면 물러난다', () => {
  const w = field(3, [], [5], ['kind', 'quiet']);
  w.plan.back = 'half';
  order(w, { k: 'fight', foe: 5 });
  go(w);
  for (let i = 0; i < 600 && w.fight; i++) run(w, 0.1);
  expect(w.foes.some((f) => f.kind === 'king')).toBe(true);
  expect(w.hp).toBeGreaterThan(0);
  expect(w.log.some((l) => /싸움에서 물러났다\.$/.test(l.text))).toBe(true);
});
test('몰아치면 조심할 때보다 빨리 끝난다', () => {
  const took = (mood: Plan['mood']) => [1, 2, 3, 4].reduce((n, s) => {
    const w = field(s, ['dorga'], [0, 1, 3], ['brave', 'quiet']);
    w.plan.mood = mood;
    order(w, { k: 'fight', foe: 0 });
    go(w);
    const t = w.t;
    for (let i = 0; i < 1200 && w.foes.length; i++) run(w, 0.1);
    return n + w.t - t;
  }, 0);
  expect(took('rush')).toBeLessThan(took('careful'));
});
test('센 놈부터면 대왕슬라임을, 약한 놈부터면 슬라임을 먼저 친다', () => {
  const first = (aim: Plan['aim']) => {
    const w = field(2, [], [0, 5], ['kind', 'easy']);
    w.plan.aim = aim;
    const m = me(w)!;
    Object.assign(w.foes[0], { x: m.x + 1, z: m.z });
    Object.assign(w.foes[1], { x: m.x + 1.6, z: m.z + 0.8 });
    for (let i = 0; i < 40 && !w.fight?.side.me?.foe; i++) run(w, 0.05);
    return w.foes.find((f) => f.id === w.fight?.side.me?.foe)?.kind;
  };
  expect([first('weak'), first('strong')]).toEqual(['slime', 'king']);
});
test('욕심 많은 동료도 괴물 발밑의 은화는 쫓지 않고 괴물부터 친다', () => {
  const w = field(1, ['fin'], [5]);
  order(w, { k: 'fight', foe: 5 });
  go(w);
  const f = w.foes[0];
  w.fight!.side.me!.down = true; // 나는 쓰러져 있고 핀만 싸운다
  const hp = f.hp;
  for (let i = 0; i < 600 && w.fight && f.hp === hp; i++) {
    w.drops = [{ x: f.x, z: f.z, n: 5 }]; // 괴물이 은화 위에 서 있다
    tick(w);
  }
  expect(f.hp).toBeLessThan(hp);
});
test('내가 쓰러지고 동료가 입구로 물러나 있으면 싸움이 끝나고 집에서 깬다', () => {
  const w = field(1, ['azel'], [5]);
  order(w, { k: 'fight', foe: 5 });
  go(w);
  const F = w.fight!;
  F.side.azel = { ...F.side.me!, out: true };
  F.side.me!.down = true;
  w.hp = 0;
  run(w, 10);
  expect([w.fight, me(w)!.place]).toEqual([null, 'home']);
});
