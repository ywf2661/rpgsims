// 2단계: 함께 번 은화를 나눈다. 묻지 않고 작전(은화 나누기)대로
import { expect, test } from 'vitest';
import type { Npc } from '../data/folk';
import { DRAFT } from '../data/hero';
import type { Plan } from '../data/plan';
import { travel } from './act';
import { run } from './testkit';
import { createWorld, me, pk, rel, type World } from './world';

// 둘째 날 낮, 나와 동료가 초원 입구에 있고 이번 나들이에 함께 싸워 trip닢을 벌었다
function back(mates: Npc[], fought: Npc[] = mates, trip = 60, share: Plan['share'] = 'even'): World {
  const w = createWorld(1, { ...DRAFT, name: '나린', traits: ['brave', 'kind'] });
  Object.assign(w, { t: 1440 + 600, day: 2, dawn: 1, party: mates, foes: [], trip, gold: 100 + trip, went: fought, rel: {} });
  w.plan.share = share;
  for (const id of mates) w.rel[pk('me', id)] = 30;
  for (const p of w.people) if (p.id === 'me' || mates.includes(p.id as Npc)) Object.assign(p, { place: 'meadow', x: 1.5, z: 10.5, hidden: '', steps: [] });
  travel(w, me(w)!, 'village');
  for (let i = 0; i < 100 && me(w)!.place !== 'village'; i++) run(w, 0.5);
  return w;
}

test('함께 싸운 동료와 돌아오면 묻지 않고 작전대로 나눈다', () => {
  const w = back(['dorga', 'sera']);
  expect([w.ask, w.cut]).toEqual([null, null]);
  expect(w.log.map((l) => l.text)).toContain('번 은화 60닢을 도르가, 세라와 똑같이 나눴다.');
});
test('혼자였거나 함께 싸운 동료가 없거나 번 것이 없으면 나누지 않는다', () => {
  for (const w of [back([]), back(['dorga'], []), back(['dorga'], ['dorga'], 0)]) expect([w.ask, w.log.some((l) => l.text.startsWith('번 은화'))]).toEqual([null, false]);
});
test('똑같이 나누면 은화가 줄고 사이가 오른다. 욕심 많은 동료는 더 좋아한다', () => {
  const w = back(['dorga', 'fin']);
  expect(w.ask).toBeNull();
  expect(w.gold).toBe(160 - 40);
  expect([rel(w, 'me', 'dorga'), rel(w, 'me', 'fin')].map(Math.round)).toEqual([35, 38]);
  expect(w.log[0].text).toBe('번 은화 60닢을 도르가, 핀과 똑같이 나눴다.');
});
test('조금씩 주면 열에 하나씩 준다. 욕심 많으면 서운해하고 인심 좋으면 괜찮다', () => {
  const w = back(['fin', 'sera'], undefined, 60, 'some');
  expect(w.gold).toBe(160 - 12);
  expect([rel(w, 'me', 'fin'), rel(w, 'me', 'sera')].map(Math.round)).toEqual([24, 30]);
  expect(w.log.map((l) => l.text)).toContain('번 은화 60닢 가운데 6닢씩 핀, 세라에게 줬다.');
});
test('내가 다 가지면 모두 서운해한다. 욕심 많으면 가장, 인심 좋으면 조금', () => {
  const w = back(['fin', 'sera'], undefined, 60, 'keep');
  expect(w.gold).toBe(160);
  expect([rel(w, 'me', 'fin'), rel(w, 'me', 'sera')].map(Math.round)).toEqual([18, 27]);
  const d = back(['dorga'], undefined, 60, 'keep');
  expect(Math.round(rel(d, 'me', 'dorga'))).toBe(24);
  expect(d.log.map((l) => l.text)).toContain('번 은화 60닢을 내가 다 가졌다.');
});
test('싸움에 든 동료를 기억한다', () => {
  const w = createWorld(1, { ...DRAFT, name: '나린', traits: ['brave', 'kind'] });
  Object.assign(w, { t: 1440 + 600, day: 2, dawn: 1, party: ['dorga'] });
  for (const p of w.people) if (p.id === 'me' || p.id === 'dorga') Object.assign(p, { place: 'meadow', x: 5.5, z: 5.5, hidden: '', steps: [], food: 90, sleep: 90 });
  for (let i = 0; i < 300 && !w.fight; i++) run(w, 0.1);
  run(w, 1);
  expect(w.went).toEqual(['dorga']);
});
