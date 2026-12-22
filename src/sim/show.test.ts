// 무엇을 하는지 보이기: 하는 동안 머리 위에 하는 일의 그림과 동작, 끝나면 결과 이모지
import { expect, test } from 'vitest';
import { DRAFT } from '../data/hero';
import { stop } from './act';
import { choose } from './den';
import { spawn } from './fight';
import { chestOf } from './floor';
import { order } from './orders';
import { alone, run, settled } from './testkit';
import type { Build } from './town';
import { createWorld, me, type Furn, type Person, type World } from './world';

const DAY = 1440;
const fresh = (seed = 1) => { const w = createWorld(seed, { ...DRAFT, name: '나린', traits: ['brave', 'kind'], silver: 200 }); w.t = 600; w.gold = 400; w.ev.next = 1e8; return alone(settled(w)); };
const built = (w: World, k: Build) => { w.town.stage = 1; w.town.due = w.day; w.ask = 'build'; choose(w, k); w.town.built[0].at -= 3 * DAY; run(w, 0.2); return w; };
const stand = (w: World) => { const m = me(w)!; stop(w, m); Object.assign(m, { place: 'village', x: 19.5, z: 22.5, food: 100, sleep: 100 }); return m; };
const stall = (w: World) => w.furn.find((f) => f.kind === 'stall')!;
const icon = (p: Person) => { const s = p.steps[0]; return s && 'icon' in s && s.on ? s.icon : undefined; };
// 하는 일이 시작될 때까지 돌리고, 그때의 모습을 적은 뒤 끝날 때까지 돌린다
function watch(w: World, m: Person): { icon?: string; anim: string; hold: string | null } {
  for (let i = 0; i < 400 && !icon(m); i++) run(w, 0.1);
  const seen = { icon: icon(m), anim: m.anim, hold: m.hold };
  for (let i = 0; i < 100 && icon(m); i++) run(w, 0.1);
  return seen;
}

test('대장간에서 고칠 때는 무기를 내밀고, 다 고치면 반짝인다', () => {
  const w = built(fresh(), 'smithy');
  const m = stand(w);
  expect(order(w, { k: 'go', to: 'shop1' })).toBeNull();
  for (let i = 0; i < 400 && m.place !== 'shop1'; i++) run(w, 0.1);
  Object.assign(w, { gear: { weapon: 2, armor: 2 }, worn: { weapon: 1, armor: 1 }, gold: 100 });
  const rack = w.furn.find((f: Furn) => f.place === 'shop1' && f.kind === 'rack')!;
  expect(order(w, { k: 'fix', f: rack.id })).toBeNull();
  expect(watch(w, m)).toEqual({ icon: '🔨', anim: 'use', hold: 'weapon' });
  expect(m.face?.e).toBe('✨');
});

test('시장에서 준비를 사면 가방이 뜨고, 은화가 모자라면 아쉬운 얼굴이 뜬다', () => {
  const w = fresh();
  const m = stand(w);
  expect(order(w, { k: 'prep', f: stall(w).id, pack: { lunch: 1, potion: 1, fix: false } })).toBeNull();
  expect(watch(w, m).icon).toBe('🛒');
  expect([m.face?.e, w.potion]).toEqual(['🎒', 1]);

  const v = fresh(2);
  const n = stand(v);
  expect(order(v, { k: 'prep', f: stall(v).id, pack: { lunch: 1, potion: 1, fix: false } })).toBeNull();
  for (let i = 0; i < 400 && !icon(n); i++) run(v, 0.1);
  v.gold = 0; // 가는 사이에 은화를 다 썼다
  for (let i = 0; i < 100 && icon(n); i++) run(v, 0.1);
  expect([n.face?.e, v.potion]).toEqual(['😥', 0]);
});

test('상자 곁에 가면 무릎을 꿇고 열고, 열고 나면 찾은 것이 뜬다', () => {
  const w = createWorld(1, { ...DRAFT, name: '나린', traits: ['brave', 'kind'] });
  Object.assign(w, { t: 1440 + 600, day: 2, dawn: 1 });
  spawn(w);
  alone(w);
  const m = me(w)!;
  const [sx, sz] = chestOf(w)!.stand;
  Object.assign(m, { place: 'cave1', x: sx + 0.5, z: sz + 0.5, hidden: '', steps: [], food: 90, sleep: 90 });
  w.foes = w.foes.filter((f) => f.place !== 'cave1');
  const hp = w.hp;
  expect(watch(w, m)).toMatchObject({ icon: '📦', anim: 'kneel' });
  expect(w.loot).toBe(w.dawn);
  expect(m.face?.e).toBe(w.hp < hp ? '💥' : '💰');
});
