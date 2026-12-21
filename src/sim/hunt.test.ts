// 놔두면 스스로 초원에 나가 사냥하고 돌아온다
import { expect, test } from 'vitest';
import { DRAFT, type Goal, type Hero, type Trait } from '../data/hero';
import { tick } from './live';
import { reply, until } from './testkit';
import { createWorld, me, type World } from './world';

const hero = (traits: Trait[], goal: Goal = 'master'): Hero => ({ ...DRAFT, name: '나린', traits, goal });
// 하루를 살면서 초원에 있던 시간(틱)과 내가 이긴 싸움 수를 센다(경험치가 오르면 이겼다)
function day(w: World, d: number): { out: number; won: number } {
  const xp = () => w.lv * 1e6 + w.xp;
  let [out, won, last] = [0, 0, xp()];
  const m = me(w)!;
  while (w.day <= d) { tick(w); reply(w); if (m.place === 'meadow') out++; if (xp() > last) won++; last = xp(); }
  return { out, won };
}

test('용감하면 놔둬도 낮에 초원에 나가 괴물을 잡고, 밤에는 집에 있다', () => {
  let won = 0;
  for (let s = 1; s <= 10; s++) {
    const w = createWorld(s, hero(['brave', 'hot']));
    const r = day(w, 2);
    if (r.won) won++;
    until(w, 3, 2);
    expect(me(w)!.place, `시드 ${s}`).toBe('home');
  }
  expect(won).toBeGreaterThanOrEqual(8);
});
test('겁이 많으면 용감한 사람보다 사냥을 덜 나간다', () => {
  const out = (t: Trait[]) => [1, 2, 3, 4, 5, 6].reduce((n, s) => { const w = createWorld(s, hero(t, 'rich')); return n + day(w, 3).out; }, 0);
  const [brave, timid] = [out(['brave', 'greedy']), out(['timid', 'easy'])];
  expect(brave).toBeGreaterThan(0);
  expect(brave).toBeGreaterThan(timid * 2);
});
test('다친 동안에는 사냥을 나가지 않는다', () => {
  for (let s = 1; s <= 5; s++) {
    const w = createWorld(s, hero(['brave', 'hot']));
    w.hurt = 1440 + 18 * 60; // 둘째 날 저녁까지
    expect(day(w, 2).out, `시드 ${s}`).toBe(0);
  }
});
test('혼자 놔두면 3레벨이 될 때까지 대왕슬라임에게 덤비지 않는다', () => {
  for (let s = 1; s <= 10; s++) {
    const w = createWorld(s, hero(['brave', 'hot']));
    w.plan.mood = 'careful'; // 보통이면 다른 파티와 어울려 혼자가 아니다
    while (w.day <= 3) {
      tick(w);
      reply(w);
      if (w.lv < 3) expect(w.foes.some((f) => f.kind === 'king' && f.mad), `시드 ${s}`).toBe(false);
    }
  }
});
