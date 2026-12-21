import { expect, test } from 'vitest';
import { FOLK, type Npc } from '../data/folk';
import { DRAFT, type Hero } from '../data/hero';
import { come } from './comer';
import { decideStay } from './depart';
import { growNests } from './nest';
import { alone } from './testkit';
import { createWorld, living, pk, type World } from './world';

const hero: Hero = { ...DRAFT, name: '나린', traits: ['kind', 'talky'], silver: 40 };
const DAY = 1440;
// id가 첫날 와서 사흘째(셋째 날) 저녁 7시인 마을
const trial = (seed: number, id: Npc = 'bram', welcome = 0) => {
  const w = alone(createWorld(seed, hero));
  w.ev.next = 1e8;
  w.t = 600; come(w, id);
  w.told[`welcome:${id}`] = 1;
  w.rel[pk('me', id)] = welcome;
  w.t = 2 * DAY + 19 * 60; w.day = 3;
  return w;
};

// ── 머물러 보기 ──
test('온 지 사흘째 저녁에 눌러앉을지 정한다. 그 전에는 정하지 않는다', () => {
  const w = trial(1, 'bram', 8);
  w.t -= DAY; w.day = 2;
  decideStay(w);
  expect(w.told['stay:bram']).toBeUndefined();
  expect(w.leave.bram).toBeUndefined();
  w.t += DAY - 3 * 60; w.day = 3; // 사흘째 낮 4시
  decideStay(w);
  expect(w.told['stay:bram']).toBeUndefined();
  w.t += 3 * 60;
  decideStay(w);
  expect(w.told['stay:bram'] !== undefined || w.leave.bram?.why === 'misfit').toBe(true);
});
test('반갑게 맞은 새 사람은 거의 다 눌러앉고, 맞지 않으면 안 눌러앉는 판도 있다', () => {
  let [warm, cold] = [0, 0];
  for (let seed = 1; seed <= 20; seed++) {
    const a = trial(seed, 'rina', 8); decideStay(a); if (a.told['stay:rina'] !== undefined) warm++;
    const b = trial(seed, 'rina', -10); decideStay(b); if (b.told['stay:rina'] !== undefined) cold++;
  }
  expect(warm).toBeGreaterThanOrEqual(18);
  expect(cold).toBeLessThan(20);
});
test('눌러앉지 않으면 「안 맞는다」로 낌새가 시작된다', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const w = trial(seed, 'nia', -40);
    decideStay(w);
    if (w.told['stay:nia'] !== undefined) continue;
    expect(w.leave.nia).toEqual({ day: 3, why: 'misfit' });
    return;
  }
  throw Error('안 눌러앉은 판이 없다');
});
test('집은 눌러앉은 사람에게만 짓는다', () => {
  const w = trial(2, 'bram', 8);
  w.town.stage = 1; w.town.built.push({ k: 'smithy', at: 0, open: true } as World['town']['built'][number]);
  w.t = 3 * DAY + 9 * 60; w.day = 4;
  growNests(w);
  expect(w.nest.bram).toBeUndefined();
  w.told['stay:bram'] = 3;
  growNests(w);
  expect(w.nest.bram).toBeDefined();
});
test('예전 저장처럼 온 지 오래된 새 사람은 묻지 않고 눌러앉는다', () => {
  const w = trial(3, 'bram', -40);
  w.t += 5 * DAY; w.day += 5;
  decideStay(w);
  expect(w.told['stay:bram']).toBe(w.day);
  expect(w.leave.bram).toBeUndefined();
});
test('떠난 사람은 마을 사람이 아니다', () => {
  const w = trial(1);
  expect(living(w)).toEqual([...FOLK, 'bram']);
  w.gone.bram = { day: 4, why: 'call' };
  w.gone.sera = { day: 4, why: 'call' };
  expect(living(w)).toEqual(FOLK.filter((id) => id !== 'sera'));
});
