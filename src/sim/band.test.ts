// 2단계: 모험을 떠난 마을 사람들이 바깥에 보이는 파티로 나오고, 마주치면 싸우는 태도대로 한다
import { expect, test } from 'vitest';
import { FOLK, type Npc } from '../data/folk';
import { DRAFT } from '../data/hero';
import { stop, travel } from './act';
import { crew } from './fight';
import { away } from './live';
import { run, until } from './testkit';
import { createWorld, me, pk, rel, type World } from './world';

// 나는 다친 채로 마을에 있어서 바깥에 나가지 않는다
const start = (seed = 1) => { const w = createWorld(seed, { ...DRAFT, name: '나린', traits: ['quiet', 'timid'] }); w.hurt = 1e6; return w; };
const band = (w: World) => FOLK.filter((id) => away(w, id));
const at = (w: World, id: Npc) => w.people.find((p) => p.id === id)!;
// 나를 그 일행 곁에 둔다
function beside(w: World, id: Npc): void {
  const m = me(w)!;
  const q = at(w, id);
  stop(w, m);
  w.hurt = 0;
  Object.assign(m, { place: q.place, x: q.x + 1, z: q.z, steps: [] });
}

test('모험을 떠난 둘은 숨지 않고 초원이나 던전 1층에 나와 있다. 날마다 번갈아 간다', () => {
  for (const day of [2, 3]) {
    const w = start();
    until(w, day, 11.5);
    const ids = band(w);
    expect(ids.length).toBe(2);
    for (const id of ids) expect([at(w, id).hidden, at(w, id).place], `${day}일 ${id}`).toEqual(['', day % 2 ? 'meadow' : 'cave1']);
  }
});
test('하루에 괴물을 둘까지만 잡고, 저녁이면 마을로 돌아온다', () => {
  const w = start();
  until(w, 3, 8.5);
  const n = w.foes.filter((f) => f.place === 'meadow').length;
  until(w, 3, 16);
  expect(n - w.foes.filter((f) => f.place === 'meadow').length).toBe(2);
  until(w, 3, 18.5);
  for (const id of band(w)) expect(at(w, id).place, id).not.toMatch(/meadow|cave/);
});
test('같은 곳에서 마주치면 멈추지 않고, 조심이면 인사만 한다. 하루에 한 번', () => {
  const w = start();
  w.plan.mood = 'careful';
  until(w, 3, 11);
  const [a, b] = band(w);
  w.rel[pk('me', b)] = 0;
  beside(w, a);
  for (let i = 0; i < 20 && w.greet !== w.day; i++) run(w, 0.1);
  expect([w.greet, w.ask, w.guests]).toEqual([w.day, null, []]);
  expect(w.log[0].text).toMatch(/^.+[과와] .+ 일행과 인사를 나눴다\.$/);
  expect(rel(w, 'me', b)).toBeGreaterThan(0);
});
test('함께 싸우면 그곳에 있는 동안 내 편이 되고, 돌아와서 나눌 때 몫을 받는다', () => {
  const w = start();
  until(w, 3, 11);
  const [a, b] = band(w);
  w.rel[pk('me', a)] = 0;
  beside(w, a);
  for (let i = 0; i < 20 && w.greet !== w.day; i++) run(w, 0.1); // 보통이면 함께 싸운다
  expect(w.guests).toEqual([a, b]);
  expect(crew(w).map((p) => p.id)).toEqual(expect.arrayContaining(['me', a]));
  expect(Math.round(rel(w, 'me', a))).toBe(3);
  Object.assign(w, { trip: 40, went: [a, b] });
  travel(w, me(w)!, 'village');
  for (let i = 0; i < 200 && me(w)!.place !== 'village'; i++) run(w, 0.5);
  expect(w.ask).toBeNull();
  expect(w.log.find((l) => l.text.startsWith('번 은화'))!.text).toMatch(/^번 은화 \d+닢을 .+[과와] 똑같이 나눴다\.$/); // 돌아오는 길에 함께 더 벌기도 한다
  expect(w.guests).toEqual([]);
  run(w, 30);
  expect(at(w, a).place, '오늘 모험은 끝났다').not.toMatch(/meadow|cave/);
});
test('몰아치기면 먼저 잡으러 가서 그 일행과 멀어진다', () => {
  const w = start();
  until(w, 3, 11);
  const [a, b] = band(w);
  w.rel[pk('me', a)] = 10;
  w.rel[pk('me', b)] = 0;
  w.plan.mood = 'rush';
  beside(w, a);
  w.calm = 99; // 몰아치면 더 멀리서 덤비니, 마주치기 전에 괴물과 붙지 않게
  for (let i = 0; i < 20 && w.greet !== w.day; i++) run(w, 0.1);
  expect([rel(w, 'me', a), rel(w, 'me', b)].map(Math.round)).toEqual([6, -4]);
});
