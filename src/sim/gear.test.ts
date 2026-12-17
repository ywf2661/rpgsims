// 동료에게 장비 사 주기
import { expect, test } from 'vitest';
import { DRAFT } from '../data/hero';
import { decode, encode } from '../save';
import { choices, order } from './orders';
import { run } from './testkit';
import { createWorld, maxHpOf, me, rel, type World } from './world';

// 첫날 낮, 세라가 동료다
function shop(): World {
  const w = createWorld(1, { ...DRAFT, name: '나린', traits: ['brave', 'kind'] });
  w.t = 600;
  w.gold = 400;
  w.party = ['sera'];
  return w;
}
const stall = (w: World) => w.furn.find((q) => q.kind === 'stall')!;
const texts = (w: World) => choices(w, { f: stall(w) }).map((c) => c.text);
const buy = (w: World) => { const r = order(w, { k: 'buy', f: stall(w).id, item: 'weapon', for: 'sera' }); for (let i = 0; i < 60 && w.orders.length; i++) run(w, 1); return r; };

test('동료가 있으면 시장에서 동료 장비도 살 수 있다. 무기부터, 그다음 모자란 쪽', () => {
  const w = shop();
  expect(texts(w)).toContain('세라에게 새 무기 사 주기 · 60닢');
  w.party = [];
  expect(texts(w).some((t) => t.includes('사 주기'))).toBe(false);
  w.party = ['sera'];
  w.mates.sera = { lv: 1, xp: 0, hp: 30, hurt: 0, weapon: 1 };
  expect(texts(w)).toContain('세라에게 새 갑옷 사 주기 · 60닢');
  w.mates.sera = { lv: 1, xp: 0, hp: 30, hurt: 0, weapon: 2, armor: 2 };
  expect(texts(w).some((t) => t.includes('세라에게'))).toBe(false);
});
test('사 주면 은화가 들고, 사이가 6 오르고, 갑옷이면 체력이 8 는다. 저장해도 남는다', () => {
  const w = shop();
  const hp = maxHpOf(w, 'sera');
  expect(buy(w)).toBeNull();
  expect([w.gold, w.mates.sera!.weapon, Math.round(rel(w, 'me', 'sera'))]).toEqual([340, 1, 6]);
  expect(w.log[0].text).toBe('세라에게 새 무기를 사 주었다.');
  expect(order(w, { k: 'buy', f: stall(w).id, item: 'armor', for: 'sera' })).toBeNull();
  for (let i = 0; i < 60 && w.orders.length; i++) run(w, 1);
  expect([w.gold, maxHpOf(w, 'sera')]).toEqual([280, hp + 8]);
  expect(w.log[0].text).toBe('세라에게 새 갑옷을 사 주었다.');
  const b = decode(encode(w))!;
  expect([b.mates.sera!.weapon, b.mates.sera!.armor]).toEqual([1, 1]);
  expect(me(w)!.place).toBe('village');
});
test('동료가 아니거나 은화가 모자라면 못 산다', () => {
  const w = shop();
  w.gold = 10;
  expect(order(w, { k: 'buy', f: stall(w).id, item: 'weapon', for: 'sera' })).toBe('은화가 모자라요.');
  w.gold = 400;
  w.party = [];
  expect(order(w, { k: 'buy', f: stall(w).id, item: 'weapon', for: 'sera' })).toBe('동료가 아니에요.');
});

// 옷 사기(겉모습)
const robe = (w: World, job: 'rogue' | 'warrior') => { const r = order(w, { k: 'robe', f: stall(w).id, job }); for (let i = 0; i < 60 && w.orders.length; i++) run(w, 1); return r; };
test('시장에서 옷을 사면 바로 입는다', () => {
  const w = shop();
  w.gold = 100;
  expect(texts(w)).toContain('도적 옷 사기 · 40닢');
  expect(texts(w).some((t) => t.startsWith('전사 옷'))).toBe(false); // 처음부터 있는 내 직업 옷
  expect(robe(w, 'rogue')).toBeNull();
  expect([w.gold, w.closet, w.hero!.outfit, w.log[0].text]).toEqual([60, ['warrior', 'rogue'], 'rogue', '도적 옷을 사 입었다.']);
  expect(texts(w).some((t) => t.startsWith('도적 옷'))).toBe(false);
  expect(decode(encode(w))!.hero!.outfit).toBe('rogue');
});
test('은화가 모자라거나 이미 있는 옷은 못 산다', () => {
  const w = shop();
  w.gold = 39;
  expect(order(w, { k: 'robe', f: stall(w).id, job: 'rogue' })).toBe('은화가 모자라요.');
  w.gold = 100;
  expect(order(w, { k: 'robe', f: stall(w).id, job: 'warrior' })).toBe('이미 있는 옷이에요.');
});
