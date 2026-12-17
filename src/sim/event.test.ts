// 뜻밖의 일의 뼈대: 언제 오는지, 다섯 걸음, 묻기, 이웃이 수습하기, 모여드는 사람
import { afterEach, beforeEach, expect, test } from 'vitest';
import type { Npc } from '../data/folk';
import { DRAFT, type Trait } from '../data/hero';
import type { PlaceId } from '../data/places';
import { stop } from './act';
import { blocked, choose, hint, options, title } from './den';
import { order } from './orders';
import { KINDS, newEvents, odds, stir, type EvK, type Kind, type Mood } from './event';
import { alone, reply, run } from './testkit';
import { createWorld, grid, hour, log, me, pk, rel, type Person, type World } from './world';

const SPOT = { place: 'village' as PlaceId, x: 10.5, z: 8.5 }; // 게시판 앞
// 가짜 사건. 고르면 일지에 「고른 것: a」, 이웃이 수습하면 「이웃이 수습했다.」
const fake = (mood: Mood = 'bad', spot = SPOT): Kind => ({
  mood, weight: () => 1, spot: () => ({ ...spot }), title: () => ['일이 났어요.', ''], say: { cue: ['어?'], start: ['일이 났다.'], end: {} },
  choices: { a: '하나', b: '둘', c: '셋' }, why: () => null, hint: () => '', pose: () => 'use',
  act: (w, c) => log(w, `고른 것: ${c}`, ['me'], 1), auto: (w) => log(w, '이웃이 수습했다.', ['me'], 0),
});
const clear = () => { for (const k of Object.keys(KINDS)) delete KINDS[k as EvK]; };
beforeEach(clear); // 진짜 사고들은 빼고 가짜 사건으로만 본다
afterEach(clear);

const put = (w: World, p: Person, place: PlaceId, x: number, z: number) => { stop(w, p); Object.assign(p, { place, x: x + 0.5, z: z + 0.5, hidden: '' }); };
function town(traits: Trait[] = ['timid', 'easy'], seed = 1): World {
  const w = createWorld(seed, { ...DRAFT, name: '나린', traits });
  for (const p of w.people) Object.assign(p, { food: 100, sleep: 100, social: 100 });
  put(w, me(w)!, 'village', 3, 20);
  return w;
}
// 게임 시간을 5분씩 흘리며 stir만 부른다. 벌어진 일은 이웃이 수습하게 둔다. 시작된 일을 [종류, 때]로 돌려준다
function drive(w: World, days: number): [EvK, number][] {
  const got: [EvK, number][] = [];
  const end = w.t + days * 1440;
  while (w.t < end) {
    w.t += 5;
    w.day = Math.floor(w.t / 1440) + 1;
    const was = w.ev.on;
    stir(w);
    if (w.ev.on && w.ev.on !== was) got.push([w.ev.on.k, w.t]);
  }
  return got;
}

test('쉬운 정도: 스탯이 3이면 셋에 하나, 8이면 다섯에 넷', () => {
  expect(odds(3)).toBeCloseTo(1 / 3, 2);
  expect(odds(8)).toBeCloseTo(0.8, 2);
  expect(odds(0)).toBe(0.1);
  expect(odds(20)).toBe(0.95);
});
test('첫 일은 이틀째 10시 뒤에 오고, 낌새 20분 뒤에 벌어진다', () => {
  const w = town();
  KINDS.dry = fake();
  expect(w.ev).toEqual(newEvents(1));
  w.t = 1440 + 599;
  stir(w);
  expect(w.ev.on).toBeNull();
  w.t += 1;
  stir(w);
  expect(w.ev.on).toMatchObject({ k: 'dry', step: 'hint', t: w.t, ...SPOT });
  w.t += 19;
  stir(w);
  expect(w.ev.on!.step).toBe('hint');
  w.t += 1;
  stir(w);
  expect(w.ev.on).toMatchObject({ step: 'on', t: w.t });
});
test('작은 마을은 하루 반, 북적이는 마을은 하루에 한 번쯤 온다. 같은 일은 이레 안에 다시 안 온다', () => {
  for (const stage of [0, 1]) {
    const gaps: number[] = [];
    const starts: [EvK, number][] = [];
    for (let s = 1; s <= 5; s++) {
      const w = town(undefined, s);
      w.town.stage = stage;
      for (const k of ['slime', 'fire', 'theft', 'dry'] as EvK[]) KINDS[k] = fake();
      const end = w.t + 28 * 1440;
      while (w.t < end) {
        w.t += 5;
        w.day = Math.floor(w.t / 1440) + 1;
        const was = w.ev.on;
        stir(w);
        if (w.ev.on && w.ev.on !== was) { gaps.push(w.ev.next - w.t); starts.push([w.ev.on.k, w.t]); }
      }
      const one = starts.splice(0);
      for (const [k, t] of one) {
        expect(hour({ t } as World)).toBeGreaterThanOrEqual(9);
        expect(hour({ t } as World)).toBeLessThan(18);
        const again = one.find(([j, u]) => j === k && u > t);
        if (again) expect(again[1] - t).toBeGreaterThanOrEqual(7 * 1440);
      }
      expect(one.length).toBeGreaterThanOrEqual(stage ? 13 : 10);
    }
    const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual((stage ? 1440 : 2160) * 0.8);
    expect(Math.max(...gaps)).toBeLessThanOrEqual((stage ? 1440 : 2160) * 1.2);
    expect(mean).toBeGreaterThan((stage ? 1440 : 2160) * 0.92);
    expect(mean).toBeLessThan((stage ? 1440 : 2160) * 1.08);
  }
});
test('싸우거나 자거나 다쳤거나 바깥에 있거나 묻는 중이면 기다린다', () => {
  const w = town();
  KINDS.dry = fake();
  const m = me(w)!;
  w.t = 1440 + 600;
  const block: [() => void, () => void][] = [
    [() => { w.fight = {} as World['fight']; }, () => { w.fight = null; }],
    [() => { m.steps = [{ k: 'stay', anim: 'lay', dur: Infinity, bed: true, on: true }]; }, () => { m.steps = []; }],
    [() => { w.hurt = w.t + 600; }, () => { w.hurt = 0; }],
    [() => { m.place = 'meadow'; }, () => { m.place = 'village'; }],
    [() => { w.ask = 'chest'; }, () => { w.ask = null; }],
    [() => { w.plea = 'sera'; }, () => { w.plea = null; }],
  ];
  for (const [on, off] of block) {
    on();
    stir(w);
    expect(w.ev.on).toBeNull();
    off();
  }
  w.t = 1440 + 18 * 60; // 저녁에는 시작하지 않는다
  stir(w);
  expect(w.ev.on).toBeNull();
  w.t = 2 * 1440 + 9 * 60;
  stir(w);
  expect(w.ev.on).not.toBeNull();
});
// 둘째 날 10시, 게시판 앞에서 벌어지고 있다
function happening(traits?: Trait[]): World {
  const w = town(traits);
  KINDS.dry = fake();
  Object.assign(w, { t: 1440 + 600, day: 2 });
  w.ev.next = w.t + 9999;
  w.ev.on = { k: 'dry', step: 'on', t: w.t, ...SPOT };
  return w;
}
test('벌어진 곳 4칸 안에 가면 멈추고 묻고, 고르면 30분 수습한 뒤 결과가 적히고 살림이 5 오른다', () => {
  const w = happening();
  const m = me(w)!;
  put(w, m, 'village', 16, 9);
  run(w, 0.1);
  expect(w.ask).toBeNull();
  put(w, m, 'village', 13, 9);
  run(w, 0.1);
  expect(w.ask).toBe('event');
  expect(options(w)).toEqual({ a: '하나', b: '둘', c: '셋' });
  const good = w.town.good;
  expect(choose(w, 'b' as never)).toBe(true);
  expect(w.ask).toBeNull();
  expect(w.ev.on).toMatchObject({ step: 'act', pick: 'b' });
  run(w, 5); // 15분
  expect(m.anim).toBe('use');
  expect(w.ev.on!.step).toBe('act');
  run(w, 6);
  expect(w.ev.on).toBeNull();
  expect(w.log[0].text).toBe('고른 것: b');
  expect(w.town.good).toBe(good + 5);
});
test('세 시간 안 가면 이웃이 수습한다', () => {
  const w = happening();
  const good = w.town.good;
  w.t += 179;
  stir(w);
  expect(w.ev.on).not.toBeNull();
  w.t += 1;
  stir(w);
  expect(w.ev.on).toBeNull();
  expect(w.log[0].text).toBe('이웃이 수습했다.');
  expect(w.town.good).toBe(good);
});
test('사고 다음에는 반가운 일이나 엉뚱한 일이 온다. 그런 일이 하나도 없으면 건너뛴다', () => {
  const w = town();
  KINDS.dry = fake('bad');
  KINDS.slime = fake('good');
  const got = drive(w, 6);
  expect(got.map(([k]) => k)).toEqual(['slime', 'dry']); // 첫 일은 반가운 일, 슬라임은 이레 안에 다시 안 오니 사고 다음은 조용하다
  delete KINDS.slime;
  const v = town();
  const only = drive(v, 20);
  expect(only.map(([k]) => k)).toEqual(['dry', 'dry', 'dry']);
});
test('곁에 있던 마을 사람은 모여들고, 함께 수습한 사람끼리 사이가 3 오른다', () => {
  const w = happening();
  const m = me(w)!;
  const who = (id: Npc) => w.people.find((p) => p.id === id)!;
  put(w, who('dorga'), 'village', 4, 15);
  put(w, who('rowen'), 'village', 18, 14);
  put(w, who('azel'), 'village', 15, 15);
  put(w, who('fin'), 'village', 6, 12);
  w.rel[pk('dorga', 'rowen')] = -50;
  alone(w); // 오늘은 모험을 떠나는 일행이 없다
  run(w, 15);
  const d = (p: Person) => Math.hypot(p.x - SPOT.x, p.z - SPOT.z);
  for (const id of ['dorga', 'rowen', 'azel', 'fin'] as Npc[]) expect(d(who(id)), id).toBeLessThan(4);
  expect(who('dorga').anim).toBe('use');
  expect(who('rowen').anim).toBe('use');
  expect(who('azel').anim).toBe('fold');
  expect(who('fin').anim).toBe('kneel');
  put(w, m, 'village', 13, 9);
  run(w, 0.1);
  expect(w.ask).toBe('event');
  const [a, b, c] = [rel(w, 'me', 'dorga'), rel(w, 'dorga', 'rowen'), rel(w, 'me', 'azel')];
  choose(w, 'a' as never);
  run(w, 11);
  expect(w.ev.on).toBeNull();
  expect(rel(w, 'me', 'dorga')).toBeCloseTo(a + 3, 0);
  expect(rel(w, 'dorga', 'rowen')).toBeCloseTo(b + 3, 0);
  expect(rel(w, 'me', 'azel')).toBeCloseTo(c, 0);
  expect(w.log.some((l) => l.text === '사이가 나쁜 도르가와 로웬도 함께 거들었다.')).toBe(true);
});
test('놔두면 용감한 나는 가 보고 겁 많은 나는 안 간다', () => {
  // 주점 안쪽 빈 칸에서 벌어진다. 낮에는 나도 주점에 갈 일이 없다
  const g = grid(createWorld(1), 'tavern');
  const i = g.blocked.findIndex((b, j) => !b && j % g.w >= 8 && Math.floor(j / g.w) >= 6);
  const spot = { place: 'tavern' as PlaceId, x: (i % g.w) + 0.5, z: Math.floor(i / g.w) + 0.5 };
  for (const [traits, goes] of [[['brave', 'kind'], true], [['talky', 'kind'], true], [['timid', 'easy'], false]] as [Trait[], boolean][]) {
    const w = happening(traits);
    w.ev.on = { k: 'dry', step: 'on', t: w.t, ...spot };
    for (let n = 0; n < 600 && !w.ask; n++) run(w, 0.1);
    expect(w.ask, traits.join()).toBe(goes ? 'event' : null);
  }
});
test('막힌 답은 이유가 붙고 고를 수 없다. 쉬운 정도는 글로 보인다', () => {
  const w = happening();
  KINDS.dry = { ...fake(), title: () => ['술이 떨어졌어요.', '어떻게 할까요?'], why: (_, c) => (c === 'c' ? '은화가 모자라요.' : null), hint: (_, c) => (c === 'a' ? '힘이 세면 쉬워요.' : '') };
  w.ask = 'event';
  expect(title(w)).toEqual(['술이 떨어졌어요.', '어떻게 할까요?']);
  expect([blocked(w, 'a' as never), blocked(w, 'c' as never)]).toEqual([null, '은화가 모자라요.']);
  expect([hint(w, 'a' as never), hint(w, 'b' as never)]).toEqual(['힘이 세면 쉬워요.', '']);
  expect(choose(w, 'c' as never)).toBe(false);
  expect(w.ask).toBe('event');
  reply(w); // 놔두고 돌릴 때는 고를 수 있는 것 가운데 맨 앞의 것
  expect(w.ev.on!.pick).toBe('a');
});
test('가 보기를 시키면 벌어진 곳으로 걸어가 묻는다', () => {
  const w = happening();
  const m = me(w)!;
  put(w, m, 'farm', 4, 4);
  w.ev.on!.step = 'hint';
  expect(order(w, { k: 'look' })).toBe('지금 벌어진 일이 없어요.');
  w.ev.on!.step = 'on';
  expect(order(w, { k: 'look' })).toBeNull();
  for (let n = 0; n < 600 && !w.ask; n++) run(w, 0.1);
  expect(w.ask).toBe('event');
  expect(m.place).toBe('village');
});
