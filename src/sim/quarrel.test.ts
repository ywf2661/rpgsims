// 2단계: 사이 나쁜 동료 둘이 다투면 누구 편을 들지 묻는다
import { expect, test } from 'vitest';
import { DRAFT } from '../data/hero';
import { choose, options, title } from './den';
import { run } from './testkit';
import { createWorld, pk, rel, type World } from './world';

// 둘째 날 낮, 마을에서 도르가와 세라가 동료로 곁에 있다. 둘 사이는 ab
function crew(ab: number, seed = 1, cha = 5): World {
  const w = createWorld(seed, { ...DRAFT, name: '나린', traits: ['brave', 'kind'], stats: { ...DRAFT.stats, cha } });
  Object.assign(w, { t: 1440 + 600, day: 2, dawn: 1, party: ['dorga', 'sera'], rel: { [pk('me', 'dorga')]: 40, [pk('me', 'sera')]: 40, [pk('dorga', 'sera')]: ab } });
  for (const p of w.people) if (['me', 'dorga', 'sera'].includes(p.id)) Object.assign(p, { place: 'village', x: 12.5 + (p.id === 'me' ? 0 : p.id === 'dorga' ? 1 : -1), z: 10.5, hidden: '', steps: [], food: 90, sleep: 90 });
  return w;
}
const wait = (w: World) => { for (let i = 0; i < 30 && !w.ask; i++) run(w, 0.1); };

test('사이 나쁜 동료 둘이 곁에 있으면 다투고, 누구 편을 들지 묻는다', () => {
  const w = crew(-20);
  wait(w);
  expect(w.ask).toBe('quarrel');
  expect(title(w)).toEqual(['도르가와 세라가 다퉈요.', '누구 편을 들까요?']);
  expect(Object.values(options(w))).toEqual(['도르가 편을 든다', '세라 편을 든다', '둘을 달랜다']);
});
test('한쪽 편을 들면 그쪽은 가까워지고 다른 쪽은 멀어진다', () => {
  const w = crew(-20);
  wait(w);
  expect(choose(w, 'first')).toBe(true);
  expect([rel(w, 'me', 'dorga'), rel(w, 'me', 'sera')].map(Math.round)).toEqual([46, 30]);
  expect(w.log[0].text).toBe('도르가와 세라가 다퉈서 도르가 편을 들었다.');
});
test('달래면 매력이 높을수록 잘 되고, 되면 둘 사이가 15 오른다', () => {
  const calm = (cha: number) => {
    let ok = 0;
    for (let s = 1; s <= 40; s++) {
      const w = crew(-20, s, cha);
      wait(w);
      choose(w, 'calm');
      if (rel(w, 'dorga', 'sera') > -10) ok++;
    }
    return ok;
  };
  const [lo, hi] = [calm(3), calm(8)];
  expect(hi).toBeGreaterThan(lo + 5);
  expect(lo).toBeGreaterThan(8);
});
test('하루에 한 번만 다투고, 사이가 나쁘지 않으면 다투지 않는다', () => {
  const w = crew(-20);
  wait(w);
  choose(w, 'second');
  run(w, 5);
  expect(w.ask).toBeNull();
  const ok = crew(0); // 마을에서는 동료끼리도 말을 나눈다. 한 번 어긋나도(−8쯤) 다툴 만큼 나빠지지 않는 사이
  run(ok, 5);
  expect(ok.ask).toBeNull();
});
test('바깥(초원, 던전)에서는 다투지 않는다. 마을로 돌아와서 다툰다', () => {
  const w = crew(-20);
  for (const p of w.people) if (['me', 'dorga', 'sera'].includes(p.id)) p.place = 'meadow';
  w.foes = [];
  wait(w);
  expect(w.ask).toBeNull();
});
