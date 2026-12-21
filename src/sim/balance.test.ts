// 층의 난이도(설계 11절): 층 레벨의 셋이 그 층 주인을 60~85% 이기고, 5층 주인은 물약을 들고 작전에 따라 30~80%
import { expect, test } from 'vitest';
import type { Npc } from '../data/folk';
import { DRAFT } from '../data/hero';
import type { Plan } from '../data/plan';
import { spawn } from './fight';
import { BOSS, CAVES, FLOOR_LV } from './floor';
import { order } from './orders';
import { alone, run } from './testkit';
import { createWorld, maxHpOf, setHp } from './world';

const PAIRS: Npc[][] = [['dorga', 'rowen'], ['miren', 'azel'], ['dorga', 'sera']];
const GEAR: Record<number, number> = { 1: 0, 2: 0, 3: 1, 4: 2, 5: 2 }; // 그 층에 올 즈음의 장비 단계
// 층 레벨의 나와 동료 둘이 주인 곁에서 싸운다. 이겼나, 모두 쓰러졌나
function bout(seed: number, d: number, mates: Npc[], potion = 0, plan: Partial<Plan> = {}): { won: boolean; fell: boolean } {
  const place = CAVES[d - 1];
  const [lv, gear] = [FLOOR_LV[d], GEAR[d]];
  const w = createWorld(seed, { ...DRAFT, name: '나린', traits: ['brave', 'kind'], stats: { str: 6, dex: 6, wis: 6, vit: 6, cha: 3 } });
  Object.assign(w, { t: 1440 + 600, day: 2, dawn: 1, party: mates, lv, gear: { weapon: gear, armor: gear }, potion });
  Object.assign(w.plan, plan);
  w.deep.open = 5;
  spawn(w);
  alone(w);
  const b = w.foes.find((f) => f.place === place && f.kind === BOSS[d])!;
  w.foes = [b];
  for (const id of mates) w.mates[id] = { lv, xp: 0, hp: 0, hurt: 0, weapon: gear, armor: gear };
  w.hp = maxHpOf(w, 'me');
  for (const id of mates) setHp(w, id, maxHpOf(w, id));
  for (const p of w.people) if (p.id === 'me' || mates.includes(p.id as Npc)) Object.assign(p, { place, x: b.x - 3, z: b.z, hidden: '', steps: [], food: 90, sleep: 90 });
  w.seen = ['lair'];
  order(w, { k: 'fight', foe: b.id });
  for (let i = 0; i < 120 && !w.fight; i++) run(w, 0.5);
  for (let i = 0; i < 1200 && w.fight; i++) run(w, 0.5);
  return { won: !w.foes.includes(b), fell: w.log.some((l) => l.text.includes('눈을 떠 보니')) };
}
const tally = (d: number, potion = 0, plan: Partial<Plan> = {}) => {
  let [won, fell] = [0, 0];
  for (const m of PAIRS) for (let s = 1; s <= 7; s++) { const r = bout(s, d, m, potion, plan); won += +r.won; fell += +r.fell; }
  return { won, fell }; // 21판 가운데
};
test.each([1, 2, 3, 4])('%i층 주인: 층 레벨의 셋이 60~85% 이긴다', (d) => {
  const { won } = tally(d);
  expect(won).toBeGreaterThanOrEqual(13);
  expect(won).toBeLessThanOrEqual(18);
}, 120000);
test('5층 주인: 물약 셋을 들면 작전에 따라 30~80% 이기고, 작전이 결과를 바꾼다', () => {
  const careful = tally(5, 3, { mood: 'careful' });
  const rush = tally(5, 3, { mood: 'rush', potion: 'use' });
  for (const r of [careful, rush]) { expect(r.won).toBeGreaterThanOrEqual(6); expect(r.won).toBeLessThanOrEqual(17); }
  expect(rush.won).not.toBe(careful.won);
}, 240000);
test('물러날 때를 「버틸 때까지」로 두면 쓰러지는 판이 는다', () => {
  const half = tally(4, 0, { back: 'half' });
  const never = tally(4, 0, { back: 'never' });
  expect(never.fell).toBeGreaterThan(half.fell);
}, 240000);
