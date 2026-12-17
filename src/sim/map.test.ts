// 지도: 가 본 곳은 지도에서 골라 간다
import { expect, test } from 'vitest';
import { DRAFT } from '../data/hero';
import { decode, encode } from '../save';
import { stop } from './act';
import { atlas, order } from './orders';
import { alone, run } from './testkit';
import { createWorld, me, type World } from './world';

const fresh = () => { const w = createWorld(1, { ...DRAFT, name: '나린', traits: ['brave', 'kind'] }); w.t = 600; return alone(w); };
const why = (w: World) => Object.fromEntries(atlas(w).map((a) => [a.to, a.why]));

test('처음에는 집, 주점, 마을, 내 밭만 안다. 지금 있는 곳과 가 본 적 없는 곳은 못 고른다', () => {
  const w = fresh();
  expect(why(w)).toEqual({ home: null, tavern: null, village: '지금 여기 있어요.', farm: null, meadow: '아직 가 본 적이 없어요.', cave1: '아직 가 본 적이 없어요.', cave2: '아직 가 본 적이 없어요.' });
});
test('걸어서 가 본 곳은 지도에 남고, 저장해도 남는다. 던전 2층은 걸어서만 간다', () => {
  const w = fresh();
  expect(order(w, { k: 'go', to: 'meadow' })).toBeNull();
  for (let i = 0; i < 60 && me(w)!.place !== 'meadow'; i++) run(w, 1);
  expect(w.been).toContain('meadow');
  w.been.push('cave2');
  const b = decode(encode(w))!;
  expect(b.been).toEqual(w.been);
  expect(why(b).cave2).toBe('걸어서만 갈 수 있어요.');
});
test('지도에서 고르면 사이 장소를 지나 걸어간다', () => {
  const w = fresh();
  w.been.push('meadow', 'cave1');
  const m = me(w)!;
  stop(w, m);
  Object.assign(m, { place: 'home', x: 2.5, z: 2.5 });
  w.foes = [];
  expect(why(w).cave1).toBeNull();
  expect(order(w, { k: 'go', to: 'cave1' })).toBeNull();
  const seen: string[] = [];
  for (let i = 0; i < 200 && m.place !== 'cave1'; i++) { run(w, 0.5); if (seen.at(-1) !== m.place) seen.push(m.place); }
  expect(seen).toEqual(['home', 'village', 'meadow', 'cave1']);
});
test('다쳤으면 바깥은 못 고른다', () => {
  const w = fresh();
  w.been.push('meadow');
  w.hurt = w.t + 600;
  expect(why(w).meadow).toBe('다친 데가 나을 때까지는 쉬어야 해요.');
});
