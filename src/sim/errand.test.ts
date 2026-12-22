// 동료의 사정: 하루 빠지기
import { expect, test } from 'vitest';
import type { Npc } from '../data/folk';
import { DRAFT } from '../data/hero';
import { ERRAND } from '../data/lines';
import type { PlaceId } from '../data/places';
import { decode, encode } from '../save';
import { stop, travel } from './act';
import { feud, options, title } from './den';
import { crew } from './fight';
import { wear } from './kit';
import { order } from './orders';
import { dare } from './wish';
import { CHANCE, GAP, answer, broach, excuse, offToday } from './errand';
import { run, until } from './testkit';
import { low } from './react';
import type { WishK } from './wish';
import { createWorld, mate, me, pk, rel, spawn, type Person, type World } from './world';

// 세라가 동료인 날 아침. wish를 주면 세라에게 그 바람이 하나 있다
export function morning(seed: number, wish?: WishK, day = 2): World {
  const w = createWorld(seed, { ...DRAFT, name: '나린', traits: ['brave', 'kind'] });
  Object.assign(w, { day, t: (day - 1) * 1440 + 8 * 60, party: ['sera'], wish: {} });
  if (wish) w.wish.sera = { k: wish, n: 0, day, ...(wish === 'friend' || wish === 'mend' ? { to: 'fin' as Npc } : {}) };
  return w;
}
// 바람이 없고 컨디션도 나쁘지 않은 날, 나쁜 날
const plain = (seed: number) => { for (let d = 2; ; d++) { const w = morning(seed, undefined, d); if (!low(w, 'sera')) return w; } };
const gloomy = (seed: number) => { for (let d = 2; ; d++) { const w = morning(seed, undefined, d); if (low(w, 'sera')) return w; } };

test('바람이 있는 동료는 아침에 가끔 빠지고 싶어 한다. 사흘 안에는 다시 안 생긴다', () => {
  expect([CHANCE, GAP]).toEqual([0.4, 3]);
  let n = 0;
  for (let s = 1; s <= 200; s++) { const w = morning(s, 'buy'); excuse(w, 'sera'); if (w.mates.sera?.errand) n++; }
  expect(n / 200).toBeGreaterThan(0.3);
  expect(n / 200).toBeLessThan(0.5);
  const w = morning(1, 'buy');
  mate(w, 'sera').errand = { day: 1, k: 'off' };
  for (const day of [2, 3]) { Object.assign(w, { day }); for (let i = 0; i < 30; i++) excuse(w, 'sera'); expect(mate(w, 'sera').errand).toEqual({ day: 1, k: 'off' }); }
  Object.assign(w, { day: 4 });
  for (let i = 0; i < 30 && mate(w, 'sera').errand!.day === 1; i++) excuse(w, 'sera');
  expect(mate(w, 'sera').errand).toEqual({ day: 4, k: 'due' });
});
test('바람이 없으면 컨디션 나쁜 날에만 생긴다', () => {
  for (let s = 1; s <= 40; s++) {
    const a = plain(s);
    excuse(a, 'sera');
    expect(a.mates.sera?.errand, `시드 ${s}`).toBeUndefined();
    const b = gloomy(s);
    excuse(b, 'sera');
    expect(b.mates.sera?.errand).toEqual({ day: b.day, k: 'due' });
  }
});
test('다친 동료, 파티가 아닌 사람, 다른 동료가 이미 빠지려는 날에는 안 생긴다', () => {
  const hurt = gloomy(1);
  mate(hurt, 'sera').hurt = hurt.t + 600;
  excuse(hurt, 'sera');
  expect(hurt.mates.sera!.errand).toBeUndefined();
  const out = gloomy(2);
  out.party = [];
  excuse(out, 'sera');
  expect(out.mates.sera?.errand).toBeUndefined();
  const two = gloomy(3);
  two.party = ['sera', 'dorga'];
  mate(two, 'dorga').errand = { day: two.day, k: 'due' };
  excuse(two, 'sera');
  expect(two.mates.sera?.errand).toBeUndefined();
});

const put = (w: World, p: Person, place: PlaceId, x: number, z: number) => { stop(w, p); Object.assign(p, { place, x: x + 0.5, z: z + 0.5, hidden: '' }); };
// 둘째 날 아침 10시, 세라가 동료이고 오늘 빠지고 싶어 한다. 나와 세라가 place에 떨어져 서 있다
function due(seed = 1, wish: WishK | null = 'buy', place: PlaceId = 'village', cha = 3): { w: World; q: Person } {
  const w = createWorld(seed, { ...DRAFT, name: '나린', traits: ['brave', 'kind'] });
  until(w, 2, 10);
  w.hero!.stats.cha = cha;
  Object.assign(w, { party: ['sera'], wish: {}, rel: {}, foes: [], fight: null, hurt: 0 });
  if (wish) w.wish.sera = { k: wish, n: 0, day: 2, ...(wish === 'friend' || wish === 'mend' ? { to: 'fin' as Npc } : {}) };
  mate(w, 'sera').errand = { day: 2, k: 'due' };
  const q = w.people.find((p) => p.id === 'sera')!;
  if (wish === 'mend') w.rel[pk('sera', 'fin')] = -50; // 화해하고 싶은 사이
  put(w, me(w)!, place, 12, 10);
  if (place === 'village') travel(w, me(w)!, 'meadow'); // 나는 바깥으로 나선다(동료는 마을 어귀에서 말을 꺼낸다)
  else me(w)!.steps = [{ k: 'stay', anim: 'idle', dur: 999 }]; // 나는 그 자리에 있는다
  put(w, q, place, 17, 10);
  Object.assign(q, { food: 100, sleep: 100 });
  return { w, q };
}
const wait = (w: World) => { for (let i = 0; i < 600 && !w.ask; i++) run(w, 0.1); };

test('사정이 있는 동료는 내가 바깥으로 나설 때 마을 어귀에서 말을 꺼내고 멈추고 묻는다', () => {
  const { w, q } = due();
  wait(w);
  expect(w.ask).toBe('errand');
  expect(title(w)).toEqual(['세라가 오늘은 빠지고 싶어 해요.', '새 무기를 사려고 일거리를 하고 싶대요.']);
  expect(options(w)).toEqual({ wave: '다녀와', plead: '오늘은 같이 가자' });
  expect(q.say).toBe(ERRAND.buy);
  for (const [k, more] of [['slay', '대왕슬라임을 혼자 잡아 보고 싶대요.'], ['friend', '핀과 친해지고 싶대요.'], ['mend', '핀과 화해하고 싶대요.'], [null, '컨디션이 안 좋아 쉬고 싶대요.']] as const) {
    const o = due(1, k);
    wait(o.w);
    expect(title(o.w)[1]).toBe(more);
  }
});
test('내가 바깥에 있으면 묻지 않고, 다음 날에는 사정이 남지 않는다', () => {
  const { w, q } = due(1, 'buy', 'meadow');
  run(w, 20);
  expect(w.ask).toBeNull();
  put(w, me(w)!, 'village', 12, 10);
  put(w, q, 'village', 13, 10);
  Object.assign(w, { day: 3, t: w.t + 1440 });
  expect(broach(w, q)).toBe(false);
});
test('다녀와를 고르면 사이가 3 오르고 그날 빠진다', () => {
  const { w, q } = due();
  wait(w);
  answer(w, 'wave');
  expect([w.ask, rel(w, 'me', 'sera'), offToday(w, 'sera'), w.log[0].text]).toEqual([null, 3, true, '세라가 오늘은 볼일을 보러 갔다.']);
  expect(q.say).toBe(ERRAND.wave);
  const b = decode(encode(w))!;
  expect(broach(b, b.people.find((p) => p.id === 'sera')!)).toBe(false);
});
test('붙잡기는 매력이 높으면 잘 되고 낮으면 잘 안 된다', () => {
  const rate = (cha: number) => {
    let n = 0;
    const { w, q } = due(1, 'buy', 'village', cha);
    wait(w);
    for (let s = 1; s <= 100; s++) {
      Object.assign(w, { errand: 'sera', rel: { [pk('me', 'sera')]: 12 }, party: ['sera'] }); // 동료가 된 만큼은 사이가 있다
      mate(w, 'sera').errand = { day: 2, k: 'due' };
      answer(w, 'plead');
      const e = mate(w, 'sera').errand!;
      if (e.k === 'kept') { n++; expect([rel(w, 'me', 'sera'), w.log[0].text, q.say]).toEqual([9, '세라를 붙잡았다. 오늘은 함께 간다.', ERRAND.yes]); }
      else expect([e.k, rel(w, 'me', 'sera'), w.log[0].text, q.say]).toEqual(['off', 6, '세라를 붙잡지 못했다.', ERRAND.no]);
    }
    return n / 100;
  };
  expect(rate(8)).toBeGreaterThan(0.7);
  expect(rate(1)).toBeLessThan(0.5);
});
test('사정 말풍선은 열네 자를 넘지 않는다', () => {
  for (const s of Object.values(ERRAND)) expect([...s].length, s).toBeLessThanOrEqual(14);
});
test('헤어진 동료는 사정을 말하지 않는다', () => {
  const { w, q } = due();
  w.party = [];
  put(w, q, 'village', 13, 10);
  expect(broach(w, q)).toBe(false);
  run(w, 5);
  expect(w.ask).toBeNull();
});

// 세라를 보낸 뒤
const gone = (wish: WishK = 'buy') => { const o = due(1, wish); wait(o.w); answer(o.w, 'wave'); return o; };

test('다녀오게 한 동료는 따라오지 않고 제 바람을 좇는다', () => {
  const { w, q } = gone();
  const m = me(w)!;
  m.steps = [];
  expect(order(w, { k: 'go', to: 'meadow' })).toBeNull();
  let went = false;
  for (let i = 0; i < 3000 && !w.wish.sera?.n; i++) { run(w, 0.1); went ||= m.place === 'meadow'; expect(q.place).not.toBe('meadow'); if (w.ask) w.ask = null; }
  expect(went).toBe(true);
  expect(w.wish.sera!.n).toBeGreaterThan(0);
});
test('빠진 동료는 마주쳐도 내 싸움에 끼지 않고, 다툼에도 안 끼고, 장비도 닳지 않는다', () => {
  const { w, q } = gone();
  const m = me(w)!;
  put(w, m, 'meadow', 5, 5);
  put(w, q, 'meadow', 6, 5);
  expect(crew(w).map((p) => p.id)).toEqual(['me']);
  Object.assign(mate(w, 'sera'), { weapon: 1, worn: { weapon: 0, armor: 0 } });
  w.gear = { weapon: 1, armor: 0 };
  wear(w, 1);
  expect([w.worn.weapon, mate(w, 'sera').worn]).toEqual([1, { weapon: 0, armor: 0 }]);
  const d = w.people.find((p) => p.id === 'dorga')!;
  w.party = ['sera', 'dorga'];
  put(w, d, 'meadow', 5, 6);
  w.rel[pk('sera', 'dorga')] = -50;
  feud(w, m);
  expect(w.ask).toBeNull();
});
test('대왕슬라임을 벼르는 동료를 보내면 혼자 초원에 나간다', () => {
  const kept = due(1, 'slay');
  wait(kept.w);
  spawn(kept.w);
  expect(dare(kept.w, kept.q)).toBe(false); // 아직 동료로 곁에 있다
  const { w, q } = gone('slay');
  spawn(w);
  expect(dare(w, q)).toBe(true);
});
test('빠진 날이 지나면 다음 날 다시 따라온다', () => {
  const { w, q } = gone();
  Object.assign(w, { day: 3, t: w.t + 1440 });
  expect(offToday(w, 'sera')).toBe(false);
  put(w, me(w)!, 'meadow', 5, 5);
  put(w, q, 'meadow', 6, 5);
  expect(crew(w).map((p) => p.id)).toEqual(['me', 'sera']);
});
test('사이가 얕은 동료를 붙잡아 정이 떨어지면 「함께 간다」 없이 떠난 것만 남는다', () => {
  const { w } = due(1, 'buy', 'village', 10);
  wait(w);
  w.rel[pk('me', 'sera')] = 1;
  answer(w, 'plead');
  expect(w.party).toEqual([]);
  expect(w.log.slice(0, 2).map((l) => l.text).some((t) => t.includes('함께 간다'))).toBe(false);
});
