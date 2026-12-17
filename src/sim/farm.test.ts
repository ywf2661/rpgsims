// 밭: 심고, 거두고, 판다
import { expect, test } from 'vitest';
import { DRAFT } from '../data/hero';
import { decode, encode } from '../save';
import { alone } from './testkit';
import { createWorld } from './world';

const DAY = 1440;
const fresh = (seed = 1) => { const w = createWorld(seed, { ...DRAFT, name: '나린', traits: ['brave', 'kind'], silver: 200 }); w.t = 600; return alone(w); };

test('처음에는 한 뙈기가 비어 있고, 심고 거둔 것은 저장해도 그대로다', () => {
  const w = fresh();
  expect(w.farm).toEqual({ beds: [{ crop: null, ripe: 0, seed: null }, null, null], bag: { carrot: 0, wheat: 0, pumpkin: 0 } });
  w.farm.beds[0] = { crop: 'wheat', ripe: w.t + 4 * DAY, seed: 'carrot' };
  w.farm.bag.carrot = 2;
  expect(decode(encode(w))!.farm).toEqual(w.farm);
});
test('밭이 없던 때의 저장도 열린다', () => {
  const d = JSON.parse(encode(fresh()));
  delete d.farm;
  d.been = ['home', 'tavern', 'village', 'meadow'];
  const w = decode(JSON.stringify(d))!;
  expect(w.farm).toEqual(fresh().farm);
  expect([...w.been].sort()).toEqual(['farm', 'home', 'meadow', 'tavern', 'village']);
});
const bed = { crop: null, ripe: 0, seed: null };
const bag = { carrot: 0, wheat: 0, pumpkin: 0 };
test.each([
  ['뙈기 넷', { beds: [bed, null, null, null], bag }],
  ['첫 뙈기가 없음', { beds: [null, null, null], bag }],
  ['모르는 작물', { beds: [{ ...bed, crop: 'rock' }, null, null], bag }],
  ['너무 먼 날', { beds: [{ ...bed, crop: 'carrot', ripe: 1e8 }, null, null], bag }],
  ['0 아래', { beds: [bed, null, null], bag: { ...bag, wheat: -1 } }],
  ['빠진 작물', { beds: [bed, null, null], bag: { carrot: 0 } }],
  ['글자', 'farm'],
])('이상한 밭은 읽지 않는다: %s', (_, farm) => {
  expect(decode(JSON.stringify({ ...JSON.parse(encode(fresh())), farm }))).toBeNull();
});
