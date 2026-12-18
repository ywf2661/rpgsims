import { expect, test } from 'vitest';
import { DRAFT, TRAITS, isHero, left, problem, randomHero, type Hero, type Trait } from './hero';

const ok: Hero = { ...DRAFT, name: '나린', traits: ['timid', 'greedy'] };
test('점수: 스탯, 은화, 욕구를 함께 나눠 쓴다', () => {
  expect(left(ok)).toBe(12);
  expect(left({ ...ok, stats: { ...ok.stats, dex: 8 }, silver: 80 })).toBe(4);
  expect(left({ ...ok, needs: { food: 1, sleep: -1, social: -1 } })).toBe(11);
});
test('반대 성격은 서로를 가리킨다', () => {
  for (const t of Object.keys(TRAITS) as Trait[]) expect(TRAITS[TRAITS[t].not].not).toBe(t);
});
test('시작할 수 없는 이유를 알려 준다', () => {
  expect(problem(ok)).toBeNull();
  expect(problem({ ...ok, name: '   ' })).toBe('이름을 적어 주세요.');
  expect(problem({ ...ok, name: '🐉🐉🐉🐉🐉🐉' })).toBeNull();
  expect(problem({ ...ok, name: '일곱글자이름임' })).toBe('이름은 여섯 자까지 쓸 수 있어요.');
  expect(problem({ ...ok, traits: ['timid'] })).toBe('성격을 두 가지 골라 주세요.');
  expect(problem({ ...ok, traits: ['timid', 'brave'] })).toBe('함께 고를 수 없는 성격이에요.');
  expect(problem({ ...ok, silver: 200, stats: { ...ok.stats, str: 8 } })).toBe('점수를 너무 많이 썼어요.');
});
test('손댄 값은 걸러 낸다', () => {
  expect(isHero(ok)).toBe(true);
  for (const bad of [null, 'x', {}, { ...ok, name: 3 }, { ...ok, stats: { ...ok.stats, str: 9 } }, { ...ok, stats: null }, { ...ok, silver: 30 }, { ...ok, silver: NaN }, { ...ok, job: 'toString' }, { ...ok, goal: 'x' }, { ...ok, color: 4 }, { ...ok, needs: { food: 2, sleep: 0, social: 0 } }, { ...ok, traits: ['timid', 'timid'] }, { ...ok, traits: ['timid', 'x'] }])
    expect(isHero(bad), JSON.stringify(bad)).toBe(false);
});
test('주사위는 언제나 시작할 수 있는 캐릭터를 준다', () => {
  let s = 1;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 500; i++) { const h = randomHero(r); expect(isHero(h), JSON.stringify(h)).toBe(true); expect(left(h)).toBe(0); }
});
test('무작위 캐릭터는 집 모양 셋이 모두 나온다', () => {
  let s = 1;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const seen = new Set<number>();
  for (let i = 0; i < 200; i++) { const h = randomHero(r); expect(isHero(h)).toBe(true); seen.add(h.house); }
  expect([...seen].sort()).toEqual([0, 1, 2]);
});
