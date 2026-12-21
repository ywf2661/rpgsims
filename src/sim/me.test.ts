import { expect, test } from 'vitest';
import type { Kind } from '../data/furniture';
import { DRAFT, type Hero, type Trait } from '../data/hero';
import { asleep, stop } from './act';
import { pace, tick } from './live';
import { until, watch } from './testkit';
import { createWorld, me } from './world';

const hero: Hero = { ...DRAFT, name: '나린', traits: ['talky', 'easy'] };
// 엿새를 살면서 가구를 몇 번 썼는지. 시드 여덟 개를 더해 우연을 줄인다
function live(traits: Trait[], seed: number, o: Partial<Hero> = {}): Partial<Record<Kind, number>> {
  const w = createWorld(seed, { ...hero, traits, ...o });
  w.ev.next = 1e8; // 사건과 손님은 성격과 상관없이 끼어든다
  const m = me(w)!;
  const used: Partial<Record<Kind, number>> = {};
  let cur: unknown;
  watch(w, 6, 'me', () => { const s = m.steps[0]; if (s?.k === 'use' && s !== cur) { cur = s; used[s.f.kind] = (used[s.f.kind] ?? 0) + 1; } });
  return used;
}
const sum = (t: Trait[], k: Kind, o?: Partial<Hero>) => [1, 2, 3, 4, 5, 6, 7, 8].reduce((n, s) => n + (live(t, s, o)[k] ?? 0), 0);

test('아무것도 안 시켜도 열흘을 산다', () => {
  for (const seed of [1, 2, 3]) {
    const w = createWorld(seed, { ...hero, needs: { food: 1, sleep: 1, social: 1 } });
    const { low, stuck } = watch(w, 10, 'me', () => { if (w.gold < 0) throw Error('은화가 0 아래'); });
    expect(low).toBeLessThan(0.05);
    expect(stuck).toBeLessThan(30);
  }
});
test('성격이 다르면 다르게 산다', () => {
  expect(sum(['brave', 'hot'], 'dummy')).toBeGreaterThan(sum(['timid', 'easy'], 'dummy') * 1.2); // 용감한 쪽은 사냥하다 다쳐서 집에서 쉬는 날도 있다. 다른 파티와 어울리는 날은 덜 쉰다
  expect(sum(['greedy', 'hot'], 'board', { goal: 'trader' })).toBeGreaterThan(sum(['kind', 'easy'], 'board', { goal: 'trader' }) * 1.5);
}, 60_000); // 시드 여덟 개씩 네 번 산다
test('목표가 다르면 다르게 산다', () => {
  expect(sum(['quiet', 'easy'], 'dummy', { goal: 'master' })).toBeGreaterThan(sum(['quiet', 'easy'], 'dummy', { goal: 'trader' }) * 1.3);
  expect(sum(['quiet', 'easy'], 'board', { goal: 'rich' })).toBeGreaterThan(sum(['quiet', 'easy'], 'board', { goal: 'trader' }) * 1.3);
}, 60_000);
test('은화가 없으면 주점에서 굶지 않고 집에 가서 먹는다', () => {
  const w = createWorld(1, hero);
  const m = me(w)!;
  until(w, 2, 12);
  stop(w, m);
  w.gold = 0;
  Object.assign(m, { place: 'tavern', x: 10.5, z: 2.5, food: 20, jobs: 2 });
  for (let i = 0; i < 1200 && m.food < 60; i++) tick(w);
  expect(m.food).toBeGreaterThan(60);
  expect([m.place, w.gold]).toEqual(['home', 0]);
});
test('놔둬도 하루에 8닢 넘게 쓰지 않는다', () => {
  const w = createWorld(2, { ...hero, traits: ['kind', 'talky'], needs: { food: 1, sleep: 0, social: 0 }, silver: 200 });
  w.ev.next = 1e8; // 사고를 수습하며 쓴 은화는 스스로 쓴 것이 아니다
  w.plan.share = 'keep'; // 동료와 나눈 사냥 은화도 쓴 것이 아니다
  let [gold, day, spent, most] = [w.gold, w.day, 0, 0];
  let hurt = w.hurt;
  watch(w, 8, 'me', () => {
    if (w.day !== day) { day = w.day; spent = 0; }
    const fell = w.hurt !== hurt; // 쓰러져서 잃은 은화는 쓴 것이 아니다
    hurt = w.hurt;
    if (w.gold < gold && !fell) { spent += gold - w.gold; most = Math.max(most, spent); }
    gold = w.gold;
  });
  expect(most).toBeGreaterThan(0);
  expect(most).toBeLessThanOrEqual(8);
});
test('밤에는 내 침대에서 자고 시간이 빨라진다', () => {
  const w = createWorld(1, hero);
  until(w, 3, 2);
  expect([me(w)!.place, me(w)!.anim, pace(w)]).toEqual(['home', 'lay', 36]);
  until(w, 3, 9);
  expect(me(w)!.anim).not.toBe('lay');
  expect(me(w)!.sleep).toBeGreaterThan(80);
});
test('졸리면 스스로 집에 가서 잔다', () => {
  for (const traits of [['brave', 'hot'], ['quiet', 'easy']] as Trait[][]) {
    let [tired, awake] = [0, 0];
    for (const seed of [1, 2, 3]) {
      const w = createWorld(seed, { ...hero, traits });
      watch(w, 14, 'me', () => { const m = me(w)!; if (asleep(m)) return; awake++; if (m.sleep < 25) tired++; });
    }
    expect(tired / awake, traits.join()).toBeLessThan(0.1);
  }
}, 60_000);
test('외로워도 집에 틀어박히지 않는다', () => {
  const w = createWorld(4, { ...hero, traits: ['timid', 'greedy'] });
  until(w, 2, 7);
  me(w)!.social = 0;
  until(w, 2, 12);
  expect(me(w)!.place).not.toBe('home');
});
