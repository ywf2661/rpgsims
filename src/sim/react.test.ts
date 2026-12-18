// 반응: 기분, 낌새, 네 박자, 갈리는 결과
import { expect, test } from 'vitest';
import { FOLK, type Npc } from '../data/folk';
import { DRAFT, type Hero } from '../data/hero';
import type { PlaceId } from '../data/places';
import { decode, encode } from '../save';
import { asleep, stop } from './act';
import { settle } from './deal';
import { sit } from './live';
import { cancel, order } from './orders';
import { feel, hint, mood, roll, type Tier } from './react';
import { run, watch } from './testkit';
import { createWorld, hour, me, pk, rel, type Person, type World } from './world';

const put = (w: World, p: Person, place: PlaceId, x: number, z: number) => { stop(w, p); Object.assign(p, { place, x: x + 0.5, z: z + 0.5, hidden: '' }); };
// 나와 세라가 마주 보고 있다. 내 성격은 세라의 취향과 상관없고 욱하지도 않는다
function meet(o: Partial<Hero> = {}, place: PlaceId = 'village', seed = 1): { w: World; m: Person; q: Person } {
  const w = createWorld(seed, { ...DRAFT, name: '나린', traits: ['brave', 'greedy'], silver: 100, ...o });
  run(w, 1);
  const m = me(w)!;
  const q = w.people.find((p) => p.id === 'sera')!;
  const [a, b] = place === 'tavern' ? [[3, 6], [6, 6]] : place === 'meadow' ? [[6, 6], [9, 6]] : [[12, 10], [15, 10]];
  put(w, m, place, a[0], a[1]);
  put(w, q, place, b[0], b[1]);
  q.steps = [{ k: 'stay', anim: 'idle', dur: 60 }];
  Object.assign(w, { met: {}, rel: {}, fight: null, wish: {}, arcs: [], hurt: 0, foes: [], t: 2 * 1440 + 12 * 60, day: 3 });
  w.ev.next = 1e8; // 광장에 손님이 와서 묻지 않게
  w.hp = 30;
  for (const p of w.people) if (p !== m && p !== q) p.hidden = 'home';
  Object.assign(q, { food: 60, sleep: 60, social: 60 });
  return { w, m, q };
}
// 기분이 보통인 날로 옮긴다
const plain = (w: World) => { while (mood(w, 'sera').v !== 0) w.day++; };
const until = (w: World, ok: () => boolean, sec = 12) => { for (let i = 0; i < sec * 10 && !ok(); i++) run(w, 0.1); return ok(); };
const gift = (w: World) => order(w, { k: 'deal', to: 'sera', d: 'gift' });

test('기분: 까닭마다 글이 나오고, 싸움이 배고픔보다 앞선다', () => {
  const { w, q } = meet();
  plain(w);
  q.food = 50;
  expect(mood(w, 'sera')).toMatchObject({ v: -1, why: 'hungry', text: '😣 배가 고파 보여요.' });
  w.arcs.push({ k: 'feud', a: 'sera', b: 'fin', step: 'fought', day: w.day });
  expect(mood(w, 'sera')).toMatchObject({ v: -1, why: 'feud', text: '😞 핀과 싸워서 시무룩해 보여요.' });
  w.arcs = [];
  Object.assign(q, { food: 80, sleep: 80, social: 80 });
  expect(mood(w, 'sera').v).toBe(1);
});
test('기분: 낮에 나쁜 사람과 좋은 사람이 저마다 20~35%다', () => {
  const n = { bad: 0, good: 0, all: 0 };
  for (let s = 1; s <= 8; s++) {
    const w = createWorld(s, { ...DRAFT, name: '나린', traits: s % 2 ? ['brave', 'hot'] : ['kind', 'easy'], silver: 60 });
    let k = 0;
    watch(w, 14, undefined, () => {
      if (k++ % 50 || hour(w) < 8 || hour(w) > 22) return;
      for (const p of w.people) {
        if (p.id === 'me' || p.hidden || asleep(p)) continue;
        const v = mood(w, p.id as Npc).v;
        n.all++;
        if (v < 0) n.bad++;
        if (v > 0) n.good++;
      }
    });
  }
  expect(n.bad / n.all).toBeGreaterThan(0.2);
  expect(n.bad / n.all).toBeLessThan(0.35);
  expect(n.good / n.all).toBeGreaterThan(0.2);
  expect(n.good / n.all).toBeLessThan(0.35);
}, 120_000);
test('낌새: 매력 5, 사이 0, 보통이면 말 걸기 20. 어제도 선물했으면 5, 사이 −30에 따지기는 −11, 아무리 높아도 60', () => {
  const { w, q } = meet({ stats: { ...DRAFT.stats, cha: 5 } });
  plain(w);
  expect(hint(w, 'sera', 'talk')).toBe(20);
  w.gift.sera = w.day - 1;
  expect(hint(w, 'sera', 'gift')).toBe(5);
  w.rel[pk('me', 'sera')] = -30;
  expect(hint(w, 'sera', 'argue')).toBe(-11);
  const top = meet({ stats: { ...DRAFT.stats, cha: 8 } });
  top.w.rel[pk('me', 'sera')] = 100;
  Object.assign(top.q, { food: 90, sleep: 90, social: 90 });
  expect(hint(top.w, 'sera', 'talk')).toBe(60);
  void q;
});
test('뽑기: 설계 5절의 표와 5%p 안에서 맞는다', () => {
  const TABLE: [cha: number, hungry: boolean, rates: number[]][] = [
    [3, false, [14, 55, 25, 6]], [5, false, [20, 55, 25, 0]], [8, false, [29, 55, 16, 0]],
    [3, true, [0, 54, 25, 21]], [5, true, [5, 55, 25, 15]], [8, true, [14, 55, 25, 6]],
  ];
  for (const [cha, hungry, rates] of TABLE) {
    const { w, q } = meet({ stats: { ...DRAFT.stats, cha } });
    plain(w);
    if (hungry) q.food = 50;
    const n: Record<Tier, number> = { best: 0, good: 0, flat: 0, bad: 0 };
    for (let i = 0; i < 4000; i++) n[roll(w, 'sera', 'talk')]++;
    (['best', 'good', 'flat', 'bad'] as Tier[]).forEach((t, i) => expect(Math.abs((n[t] / 4000) * 100 - rates[i]), `매력 ${cha} ${hungry} ${t}`).toBeLessThan(5));
  }
});
test('낌새 글: 배고픈 사람에게 밥은 느낌이 좋고, 따지기는 느낌이 안 좋다', () => {
  const { w, q } = meet({ stats: { ...DRAFT.stats, cha: 5 } }, 'tavern');
  plain(w);
  q.food = 50;
  expect(feel(w, 'sera', 'meal')).toBe('느낌이 좋아요.');
  w.rel[pk('me', 'sera')] = -30;
  expect(feel(w, 'sera', 'argue')).toBe('느낌이 안 좋아요.');
  Object.assign(q, { food: 60 });
  w.rel = {};
  expect(feel(w, 'sera', 'talk')).toBe('');
});
test('선물: ③ 전에는 아무것도 안 바뀌고, ③에서 은화와 사이가 바뀌며 얼굴이 뜬다', () => {
  const { w, q } = meet();
  const gold = w.gold;
  expect(gift(w)).toBeNull();
  expect(until(w, () => q.say === '…')).toBe(true);
  expect([w.gold, rel(w, 'me', 'sera'), q.face]).toEqual([gold, 0, null]);
  run(w, 3);
  expect(rel(w, 'me', 'sera')).not.toBe(0);
  expect(q.face).not.toBeNull();
  expect(w.gift.sera).toBe(w.day);
});
test('선물: ③ 전에 취소하면 아무것도 안 바뀐다', () => {
  const { w, q } = meet();
  const gold = w.gold;
  gift(w);
  until(w, () => q.say === '…');
  cancel(w, 0);
  run(w, 5);
  expect([w.gold, rel(w, 'me', 'sera'), w.gift.sera]).toEqual([gold, 0, undefined]);
});
test('선물: ③ 전에 싸움이 붙으면 아무것도 안 바뀐다', () => {
  const { w, m, q } = meet({}, 'meadow');
  const gold = w.gold;
  gift(w);
  until(w, () => q.say === '…');
  w.foes = [{ id: 0, kind: 'slime', place: 'meadow', x: m.x + 1.5, z: m.z, hp: 30, dir: 0, home: { x: m.x + 1.5, z: m.z }, to: { x: m.x + 1.5, z: m.z }, cd: 3, hitT: 0, mad: false }];
  run(w, 3);
  expect(w.fight).not.toBeNull();
  expect([w.gold, rel(w, 'me', 'sera')]).toEqual([gold, 0]);
});
test('③ 전에 상대가 다른 장소로 가 버리면 「멀리 가 버렸어요.」만 뜬다', () => {
  const { w, q } = meet();
  const gold = w.gold;
  gift(w);
  until(w, () => q.say === '…');
  put(w, q, 'tavern', 6, 6);
  q.steps = [{ k: 'stay', anim: 'idle', dur: 60 }];
  run(w, 3);
  expect([w.gold, rel(w, 'me', 'sera'), w.note]).toEqual([gold, 0, '멀리 가 버렸어요.']);
});
test('같은 사람에게 선물 둘을 줄 세우면 둘째는 빠진다', () => {
  const { w } = meet();
  gift(w);
  gift(w);
  until(w, () => w.note === '오늘은 이미 선물했어요.', 20);
  expect(w.note).toBe('오늘은 이미 선물했어요.');
  expect(w.orders).toHaveLength(0);
});
test('② 중에 저장하고 열면 반쯤 된 것이 남지 않는다', () => {
  const { w, q } = meet();
  gift(w);
  until(w, () => q.say === '…');
  const b = decode(encode(w))!;
  expect(b.people.every((p) => p.face === null)).toBe(true);
  expect(b.gift.sera).toBeUndefined();
});
test('받지 않은 선물은 은화가 안 들고, 그날은 다시 못 준다', () => {
  const { w, m, q } = meet();
  const gold = w.gold;
  expect(settle(w, m, q, 'gift', 'bad')).toBe(-2);
  expect([w.gold, rel(w, 'me', 'sera'), w.gift.sera]).toEqual([gold, -2, w.day]);
  expect(w.log[0].text).toBe('세라가 선물을 받지 않았다.');
});
test('결과마다 일지의 조사가 맞는다', () => {
  for (const id of FOLK) for (const d of ['meal', 'gift', 'argue'] as const) for (const t of ['best', 'good', 'flat', 'bad'] as Tier[]) {
    const { w, m } = meet();
    const q = w.people.find((p) => p.id === id)!;
    settle(w, m, q, d, t);
    expect(w.log[0].text, `${id} ${d} ${t}`).not.toMatch(/\((이|가|은|는|과|와)\)/);
  }
  const { w, m } = meet();
  settle(w, m, w.people.find((p) => p.id === 'fin')!, 'gift', 'flat');
  expect(w.log[0].text).toBe('핀은 선물을 받고도 시큰둥했다.');
});
test('앉아 있는 사람에게 선물하면 일어서지 않고 결과가 난다', () => {
  const { w, m, q } = meet({}, 'tavern');
  put(w, m, 'tavern', 3, 3);
  q.steps = [];
  sit(w, q);
  expect(until(w, () => !!q.on, 20)).toBe(true);
  gift(w);
  expect(until(w, () => !!q.face, 20)).toBe(true);
  expect(q.on).toBeTruthy();
});
test('스프를 든 사람에게 말을 걸어도 결과가 나고 스프는 그대로다', () => {
  const { w, q } = meet();
  q.bowl = true;
  order(w, { k: 'talk', to: 'sera' });
  expect(until(w, () => !!q.face, 20)).toBe(true);
  expect(q.bowl).toBe(true);
});
test('말 걸기는 ③에서 사이가 바뀐다', () => {
  const { w, q } = meet();
  order(w, { k: 'talk', to: 'sera' });
  expect(until(w, () => q.say === '…')).toBe(true);
  expect(rel(w, 'me', 'sera')).toBe(0);
  run(w, 3);
  expect(rel(w, 'me', 'sera')).not.toBe(0);
});
test('같이 밥 먹기는 실패가 없다. 나빠도 어색함으로 친다', () => {
  let n = 0;
  for (let s = 0; s < 30; s++) {
    const { w, m, q } = meet({ traits: ['hot', 'greedy'] }, 'tavern', 1 + s);
    w.rel[pk('me', 'sera')] = -12;
    Object.assign(q, { food: 60, sleep: 30 }); // 졸려서 기분이 나쁘다
    order(w, { k: 'deal', to: 'sera', d: 'meal' });
    if (!until(w, () => !!q.face, 20)) continue;
    n++;
    expect(q.face!.e, `시드 ${s}`).not.toBe('😒');
    expect(m.face?.e).not.toBe('😓');
  }
  expect(n).toBeGreaterThan(20);
});
