// 2단계: 사이가 나빠지면 동료가 떠난다
import { expect, test } from 'vitest';
import { DRAFT } from '../data/hero';
import { QUIT, SULK } from '../data/lines';
import { run } from './testkit';
import { bond, createWorld, pk, type World } from './world';

function crew(r: number, place: 'village' | 'meadow' = 'village'): World {
  const w = createWorld(1, { ...DRAFT, name: '나린', traits: ['brave', 'kind'] });
  Object.assign(w, { t: 1440 + 600, day: 2, dawn: 1, party: ['dorga', 'sera'], foes: [], rel: { [pk('me', 'dorga')]: r, [pk('me', 'sera')]: 40 } });
  for (const p of w.people) if (['me', 'dorga', 'sera'].includes(p.id)) Object.assign(p, { place, x: 12.5, z: 10.5, hidden: '', steps: [] });
  return w;
}
const dorga = (w: World) => w.people.find((p) => p.id === 'dorga')!;

test('동료와의 사이가 0 아래로 떨어지면 파티를 떠난다', () => {
  const w = crew(5);
  bond(w, 'me', 'dorga', -6);
  expect(w.party).toEqual(['sera']);
  expect(w.log[0].text).toBe('도르가가 정이 떨어져 파티를 떠났다.');
  expect(dorga(w).later?.text).toBe(QUIT.dorga);
});
test('10 아래로 처음 떨어지면 한 번 투덜거리고, 아직은 남는다', () => {
  const w = crew(12);
  bond(w, 'me', 'dorga', -4);
  expect(w.party).toEqual(['dorga', 'sera']);
  expect(dorga(w).later?.text).toBe(SULK.dorga);
  dorga(w).later = null;
  bond(w, 'me', 'dorga', -2);
  expect(dorga(w).later).toBeNull();
});
test('바깥에서 떠나면 혼자 마을로 돌아간다', () => {
  const w = crew(2, 'meadow');
  bond(w, 'me', 'dorga', -5);
  for (let i = 0; i < 80 && dorga(w).place === 'meadow'; i++) run(w, 0.5);
  expect(dorga(w).place).toBe('village');
});
test('동료가 아닌 사람과는 사이가 나빠져도 아무 일 없다', () => {
  const w = crew(5);
  w.party = [];
  bond(w, 'me', 'dorga', -10);
  expect(w.log[0].text).not.toContain('파티를 떠났다');
});
