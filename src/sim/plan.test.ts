// 던전 작전: 한 번 정하면 던전 안의 고비와 돌아와서 나누기를 작전과 성격이 넘긴다
import { expect, test } from 'vitest';
import { BASE_PLAN, type Plan } from '../data/plan';
import { DRAFT, type Hero } from '../data/hero';
import { spawn } from './fight';
import { run, watch } from './testkit';
import { wild } from '../data/places';
import { createWorld, maxHp, me } from './world';

const hero: Hero = { ...DRAFT, name: '나린', traits: ['kind', 'talky'], silver: 60 };

test('처음 작전은 지금 움직임과 가장 가까운 기본값이다', () => {
  expect(createWorld(1, hero).plan).toEqual(BASE_PLAN);
  expect(BASE_PLAN).toEqual({ mood: 'normal', spot: 'back', back: 'low', potion: 'save', aim: 'weak', share: 'even' });
});

// 둘째 날 아침 10시, 혼자 초원 입구에서 체력을 frac만큼 남기고 놔둔다. 사냥을 이어 가면 'hunt', 마을로 돌아가면 'home'
function trip(back: Plan['back'], frac: number): 'hunt' | 'home' {
  const w = createWorld(3, hero);
  w.t = 1440 + 600;
  w.day = 2;
  w.plan.back = back;
  const m = me(w)!;
  Object.assign(m, { place: 'meadow', x: 1.5, z: 10.5, steps: [], food: 90, sleep: 90 });
  spawn(w);
  w.hp = Math.round(maxHp(w) * frac);
  for (let i = 0; i < 120 && m.place === 'meadow' && !w.fight; i++) run(w, 0.5);
  return w.fight ? 'hunt' : m.place === 'meadow' ? 'hunt' : 'home';
}
test('물러날 때 작전으로 나들이에서 돌아온다: 버틸 때까지면 10분의 3, 반쯤 다치면 5분의 3 아래에서', () => {
  expect([trip('never', 0.35), trip('never', 0.25)]).toEqual(['hunt', 'home']);
  expect([trip('half', 0.55), trip('low', 0.55)]).toEqual(['home', 'hunt']);
});
test('놔둔 채 28일을 살아도 바깥에서는 한 번도 멈추어 묻지 않는다', () => {
  const TOWN = ['event', 'welcome', 'build', 'errand', 'thief']; // 마을 일은 묻는다
  for (let seed = 1; seed <= 8; seed++) {
    const w = createWorld(seed, hero);
    let asked = 0;
    watch(w, 28, 'me', () => { if (wild(me(w)!.place) && ((w.ask && !TOWN.includes(w.ask)) || w.plea)) asked++; });
    expect(asked, `시드 ${seed}`).toBe(0);
  }
}, 300_000);
