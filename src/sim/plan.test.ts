// 던전 작전: 한 번 정하면 던전 안의 고비와 돌아와서 나누기를 작전과 성격이 넘긴다
import { expect, test } from 'vitest';
import { BASE_PLAN } from '../data/plan';
import { DRAFT, type Hero } from '../data/hero';
import { createWorld } from './world';

const hero: Hero = { ...DRAFT, name: '나린', traits: ['kind', 'talky'], silver: 60 };

test('처음 작전은 지금 움직임과 가장 가까운 기본값이다', () => {
  expect(createWorld(1, hero).plan).toEqual(BASE_PLAN);
  expect(BASE_PLAN).toEqual({ mood: 'normal', spot: 'back', back: 'low', potion: 'save', aim: 'weak', share: 'even' });
});
