// 동료의 사정: 하루 빠지기
import { expect, test } from 'vitest';
import type { Npc } from '../data/folk';
import { DRAFT } from '../data/hero';
import { CHANCE, GAP, excuse } from './errand';
import { low } from './react';
import type { WishK } from './wish';
import { createWorld, mate, type World } from './world';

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
