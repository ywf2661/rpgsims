// 그날만의 일: 층마다 하루 하나까지, 작전과 성격대로 저절로 풀린다
import { expect, test } from 'vitest';
import type { Npc } from '../data/folk';
import { DRAFT, type Hero, type Trait } from '../data/hero';
import { DEN } from '../data/foes';
import { travel } from './act';
import { meet } from './delve';
import { spawn } from './fight';
import { CAVES, EVENTS, MOB_MAX, depthOf, floorKey, floorOf, type Ev } from './floor';
import { wrap } from './tale';
import { alone, run } from './testkit';
import { NOBODY, TALES } from '../data/delve';
import { J, createWorld, hpOf, maxHpOf, setHp, type World } from './world';

test('1층은 사흘에 둘쯤, 2층은 더 잦게 일이 있고 다섯 가지가 다 나온다', () => {
  const n = [0, 0];
  const kinds = new Set<Ev>();
  for (let root = 1; root <= 20; root++) for (let dawn = 0; dawn < 30; dawn++) for (const place of CAVES) {
    const e = floorOf({ root, dawn }, place).event;
    if (!e) continue;
    n[depthOf(place) - 1]++;
    kinds.add(e);
  }
  expect(n[0] / 600).toBeGreaterThan(0.55);
  expect(n[0] / 600).toBeLessThan(0.78);
  expect(n[1]).toBeGreaterThan(n[0]);
  expect([...kinds].sort()).toEqual([...EVENTS].sort());
});
test('덧붙는 괴물 셋은 바닥에 서고 그 층의 괴물이다', () => {
  for (let root = 1; root <= 20; root++) for (let dawn = 0; dawn < 7; dawn++) for (const place of CAVES) {
    const f = floorOf({ root, dawn }, place);
    expect(f.extra.length).toBe(3);
    expect(f.foes.length).toBeLessThanOrEqual(12); // 덧붙는 번호(12~14)와 겹치지 않는다
    for (const [, x, z] of f.extra) expect(f.blocked[z * 32 + x]).toBe(0);
  }
  expect(MOB_MAX).toBe(16);
});

const hero = (traits: Trait[], more: Partial<Hero> = {}): Hero => ({ ...DRAFT, name: '나린', traits, ...more });
// 둘째 날 아침 10시, 나와 동료가 던전 1층 입구에 있다
function inCave(mates: Npc[] = [], traits: Trait[] = ['brave', 'kind'], more: Partial<Hero> = {}): World {
  const w = createWorld(3, hero(traits, more));
  Object.assign(w, { t: 1440 + 600, day: 2, dawn: 1, party: mates });
  for (const p of w.people) if (p.id === 'me' || mates.includes(p.id as Npc)) Object.assign(p, { place: 'cave1', x: 1.5, z: 6.5, hidden: '', steps: [], food: 90, sleep: 90 });
  spawn(w);
  alone(w);
  return w;
}
const extraIds = (place: 'cave1' | 'cave2') => [0, 1, 2].map((j) => DEN.length + (depthOf(place) - 1) * MOB_MAX + 12 + j);
// 덧붙은 괴물을 잡은 것으로 한다
const slay = (w: World, ids: number[]) => { for (const id of ids) { w.foes = w.foes.filter((f) => f.id !== id); w.slain.push(id); } };
const tale = (w: World) => w.log.map((l) => l.text);
// 일지에 key의 줄 가운데 하나가 있나(은화 수는 따지지 않는다)
const said = (w: World, key: string, v: { x?: string } = {}) => {
  const opts = TALES[key].map((f) => f({ n: 1, a: NOBODY, x: '', s: 999, ...v }, J));
  return w.log.some((l) => opts.includes(l.text.replace(/은화 \d+닢/, '은화 999닢')));
};

test('갈림길: 몰아치면 위험한 길로 가서 괴물 둘이 더 서고, 다 잡으면 상자 은화를 얻는다', () => {
  const w = inCave();
  w.plan.mood = 'rush';
  meet(w, 'cave1', 'fork');
  const ids = extraIds('cave1').slice(0, 2);
  expect(w.foes.filter((f) => ids.includes(f.id)).length).toBe(2);
  const gold = w.gold;
  slay(w, ids);
  wrap(w);
  expect(w.gold - gold).toBeGreaterThanOrEqual(35);
  expect(said(w, 'forkWon')).toBe(true);
});
test('갈림길: 조심이거나, 보통인데 다친 사람이 있으면 안전한 길로 간다', () => {
  const w = inCave();
  w.plan.mood = 'careful';
  const n = w.foes.length;
  meet(w, 'cave1', 'fork');
  expect(w.foes.length).toBe(n);
  wrap(w);
  expect(said(w, 'forkSafe')).toBe(true);
  const v = inCave();
  setHp(v, 'me', maxHpOf(v, 'me') * 0.5);
  meet(v, 'cave1', 'fork');
  expect(v.foes.length).toBe(n);
  const u = inCave();
  meet(u, 'cave1', 'fork'); // 보통, 모두 멀쩡하면 위험한 길
  expect(u.foes.length).toBe(n + 2);
});
test('갈림길: 위험한 길의 괴물을 다 못 잡고 돌아오면 상자는 없다', () => {
  const w = inCave();
  w.plan.mood = 'rush';
  meet(w, 'cave1', 'fork');
  const gold = w.gold;
  wrap(w);
  expect(w.gold).toBe(gold);
  expect(said(w, 'forkLost')).toBe(true);
});
test('갇힌 모험가: 착한 사람이 있으면 구하러 괴물 셋을 물리치고 사례를 받는다', () => {
  const w = inCave([], ['kind', 'quiet']);
  meet(w, 'cave1', 'trapped');
  const ids = extraIds('cave1');
  expect(w.foes.filter((f) => ids.includes(f.id)).length).toBe(3);
  const gold = w.gold;
  slay(w, ids);
  wrap(w);
  expect(w.gold).toBeGreaterThan(gold);
  expect(said(w, 'saved')).toBe(true);
});
test('갇힌 모험가: 겁 많은 사람만 있고 몰아치지 않으면 지나친다', () => {
  const w = inCave([], ['timid', 'quiet']);
  const n = w.foes.length;
  meet(w, 'cave1', 'trapped');
  expect(w.foes.length).toBe(n);
  wrap(w);
  expect(said(w, 'passed')).toBe(true);
});
test('갇힌 모험가: 뒤에 둔 용감한 동료가 먼저 뛰어든다', () => {
  const w = inCave(['dorga'], ['kind', 'quiet']); // 도르가는 용감하다
  meet(w, 'cave1', 'trapped');
  slay(w, extraIds('cave1'));
  wrap(w);
  expect(said(w, 'savedFirst', { x: '도르가' })).toBe(true);
});
test('함정: 조심이면 20분 들여 피하고 아무도 다치지 않는다', () => {
  const w = inCave();
  w.plan.mood = 'careful';
  const [t, hp] = [w.t, w.hp];
  meet(w, 'cave1', 'trap');
  expect(w.t - t).toBe(20);
  expect(w.hp).toBe(hp);
});
test('함정: 걸리면 한 사람이 체력 3할을 잃고, 민첩이 높으면 덜 걸린다', () => {
  let [slow, quick] = [0, 0];
  for (let s = 0; s < 60; s++) {
    for (const dex of [1, 8]) {
      const w = inCave([], ['brave', 'kind'], { stats: { ...DRAFT.stats, dex } });
      w.seed = s * 7 + 1;
      const hp = w.hp;
      meet(w, 'cave1', 'trap');
      if (w.hp < hp) {
        expect(hp - w.hp).toBe(Math.round(maxHpOf(w, 'me') * 0.3));
        if (dex === 1) slow++; else quick++;
      }
    }
  }
  expect(slow).toBeGreaterThan(quick);
  expect(slow).toBeGreaterThan(0);
});
test('함정: 느긋한 동료가 있으면 그가 밟는다', () => {
  const easy: Npc = 'miren'; // 미렌은 느긋하다
  const w = inCave([easy]);
  const hp = hpOf(w, easy);
  meet(w, 'cave1', 'trap');
  expect(hpOf(w, easy)).toBeLessThan(hp);
  wrap(w);
  expect(said(w, 'trapEasy', { x: '미렌' })).toBe(true);
});
test('함정은 쓰러질 만큼 깎지 않는다', () => {
  const w = inCave([], ['brave', 'kind'], { stats: { ...DRAFT.stats, dex: 0 } });
  for (let s = 0; s < 30; s++) {
    const v = inCave([], ['brave', 'kind'], { stats: { ...DRAFT.stats, dex: 0 } });
    v.seed = s;
    setHp(v, 'me', 2);
    meet(v, 'cave1', 'trap');
    expect(v.hp).toBeGreaterThanOrEqual(1);
  }
  expect(w.hp).toBeGreaterThan(0);
});
test('던전 상인: 물약을 바로 쓰고 셋보다 적으면 마을보다 비싸게 한 병 산다', () => {
  const w = inCave();
  Object.assign(w, { gold: 100, potion: 1 });
  w.plan.potion = 'use';
  meet(w, 'cave1', 'trader');
  expect(w.potion).toBe(2);
  expect(w.gold).toBe(75);
  const v = inCave();
  Object.assign(v, { gold: 100, potion: 1 });
  meet(v, 'cave1', 'trader'); // 아끼기
  expect(v.potion).toBe(1);
  expect(v.gold).toBe(100);
});
test('맑은 샘: 일행 모두 체력이 4분의 1 찬다(넘치지 않는다)', () => {
  const w = inCave(['sera']);
  setHp(w, 'me', 10);
  setHp(w, 'sera', maxHpOf(w, 'sera'));
  meet(w, 'cave1', 'spring');
  expect(w.hp).toBe(10 + maxHpOf(w, 'me') / 4);
  expect(hpOf(w, 'sera')).toBe(maxHpOf(w, 'sera'));
});
test('같은 날 같은 층의 일은 한 번뿐이다', () => {
  const w = inCave();
  w.plan.mood = 'rush';
  meet(w, 'cave1', 'fork');
  const n = w.foes.length;
  meet(w, 'cave1', 'fork');
  expect(w.foes.length).toBe(n);
});
test('층에 들어서면 그날의 일이 저절로 풀린다', () => {
  for (let root = 1; root <= 80; root++) {
    const w = inCave();
    w.root = root;
    if (floorOf(w, 'cave2').event !== 'spring') continue;
    w.foes = [];
    const m = w.people.find((p) => p.id === 'me')!;
    Object.assign(m, { place: 'cave1', x: 31.5, z: 6.5 });
    setHp(w, 'me', 10);
    travel(w, m, 'cave2');
    run(w, 5);
    expect(w.days[`ev:${floorKey(w, 'cave2')}`]).toBeDefined();
    expect(w.hp).toBeGreaterThan(10);
    return;
  }
  throw Error('맑은 샘이 있는 날이 없다');
});
test('일지: 나들이 하나는 다섯 줄을 넘지 않는다', () => {
  const w = inCave(['sera']);
  w.plan.mood = 'rush';
  const before = w.log.length;
  for (const ev of ['fork', 'trap', 'spring'] as Ev[]) { meet(w, 'cave1', ev); w.days = {}; }
  meet(w, 'cave2', 'trapped');
  w.log.unshift({ day: 2, at: '', text: '던전에서 해골을 물리치고 은화 9닢을 주웠다.', ids: ['me'], tone: 1, won: { cave: true, kinds: ['skeleton'] } });
  w.log.unshift({ day: 2, at: '', text: '초원에서 슬라임을 물리치고 은화 3닢을 주웠다.', ids: ['me'], tone: 1, won: { cave: false, kinds: ['slime'] } });
  w.trip = 12;
  w.haul = { scrap: 1 };
  wrap(w);
  expect(w.log.length - before).toBeLessThanOrEqual(5);
  expect(tale(w)).toContain('초원에서 슬라임을, 던전에서 해골을 물리쳤다.');
  expect(tale(w)).toContain('은화 12닢을 벌고 낡은 쇠붙이 1개를 챙겼다.');
});
test('일지: 같은 일의 줄이 사흘 안에 똑같이 되풀이되지 않는다', () => {
  const w = inCave();
  w.plan.mood = 'careful';
  const said: string[] = [];
  for (let d = 0; d < 3; d++) {
    w.days = {};
    meet(w, 'cave1', 'fork');
    wrap(w);
    said.push(w.log[0].text);
    w.day++;
  }
  expect(said[0]).not.toBe(said[1]);
  expect(said[1]).not.toBe(said[2]);
});
test('쓰러져 실려 오면 모은 줄과 일이 다음 나들이로 새지 않는다', () => {
  const w = inCave();
  w.plan.mood = 'rush';
  meet(w, 'cave1', 'fork');
  wrap(w, true);
  expect(w.tale).toEqual([]);
  expect(w.deeds).toEqual([]);
});
