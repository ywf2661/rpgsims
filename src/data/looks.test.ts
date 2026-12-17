import { expect, test } from 'vitest';
import { until } from '../sim/testkit';
import { createWorld } from '../sim/world';
import { CAST } from './folk';
import { DRAFT, isHero, randomHero, type Hero } from './hero';
import { fixLook, wearOf } from './looks';

// 시험에서만 쓰는 작은 난수
const mulberry = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

test('마을 사람은 원래 그림 그대로', () => expect(wearOf(CAST.sera)).toEqual({ outfit: 'ranger', color: null, hair: 'ranger', hairColor: null, skin: null, arms: 'ranger', weapon: 0, armor: 0 }));
test('새 사람은 정해 둔 겉모습에 종족과 소품 꾸러미를 입는다', () => expect(wearOf(CAST.bram)).toEqual({ outfit: 'cleric', color: null, hair: 'wizard', hairColor: 3, skin: 1, arms: 'warrior', weapon: 0, armor: 0, kit: 'bram', race: 'dwarf' }));
test('나는 고른 대로', () => expect(wearOf({ ...DRAFT, job: 'monk', outfit: 'rogue', hair: 'bald', hairColor: 2, skin: 3 })).toEqual({ outfit: 'rogue', color: 0, hair: 'bald', hairColor: 2, skin: 3, arms: 'monk', weapon: 0, armor: 0 }));
test('무기 종류는 옷이 아니라 직업을 따르고, 장비 단계를 함께 넘긴다', () => expect(wearOf({ ...DRAFT, job: 'warrior', outfit: 'wizard' }, { weapon: 2, armor: 1 })).toMatchObject({ outfit: 'wizard', arms: 'warrior', weapon: 2, armor: 1 }));
test('모르는 값은 직업의 기본 모습', () => {
  const h: Record<string, unknown> = { ...DRAFT, job: 'wizard', hair: 'dragon', skin: 9, outfit: 'king', hairColor: 1.5 };
  fixLook(h);
  expect([h.hair, h.skin, h.outfit, h.hairColor]).toEqual(['wizard', -1, 'wizard', -1]);
  const old: Record<string, unknown> = { ...DRAFT, job: 'rogue' };
  for (const k of ['hair', 'hairColor', 'skin', 'outfit']) delete old[k];
  fixLook(old);
  expect(isHero({ ...old, name: '나린', traits: ['kind', 'talky'] })).toBe(true);
  expect([old.hair, old.outfit]).toEqual(['rogue', 'rogue']);
  expect(wearOf(old as unknown as Hero)).toEqual({ outfit: 'rogue', color: 0, hair: 'rogue', hairColor: null, skin: null, arms: 'rogue', weapon: 0, armor: 0 }); // 예전 저장은 원래 그림 그대로
});
test('고른 값이 이상하면 캐릭터로 치지 않는다', () => {
  const ok: Hero = { ...DRAFT, name: '나린', traits: ['kind', 'talky'] };
  expect(isHero(ok)).toBe(true);
  for (const bad of [{ hair: 'dragon' }, { hairColor: 5 }, { skin: -2 }, { skin: 0.5 }, { outfit: 'king' }]) expect(isHero({ ...ok, ...bad })).toBe(false);
});
test('무작위도 규칙을 지킨다', () => {
  const hairs = new Set<string>();
  for (let i = 0; i < 200; i++) { const h = randomHero(mulberry(i)); expect(isHero(h)).toBe(true); expect(h.outfit).toBe(h.job); hairs.add(h.hair); }
  expect(hairs.size).toBe(7);
});
test('겉모습만 다르면 똑같이 산다', () => {
  const base: Hero = { ...DRAFT, name: '나린', traits: ['kind', 'talky'] };
  const [a, b] = [createWorld(3, base), createWorld(3, { ...base, hair: 'bald', hairColor: 4, skin: 3, color: 2 })];
  until(a, 3, 0);
  until(b, 3, 0);
  expect(b.log).toEqual(a.log);
  expect(b.people.map((p) => [p.place, p.x, p.z])).toEqual(a.people.map((p) => [p.place, p.x, p.z]));
});
