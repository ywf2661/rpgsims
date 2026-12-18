// 사이의 갈래: 마을 사람끼리 사이가 아주 나쁘거나 아주 좋아지면 한 번뿐인 일이 여러 날에 걸쳐 이어진다
import { expect, test } from 'vitest';
import type { Npc } from '../data/folk';
import { DRAFT } from '../data/hero';
import type { PlaceId } from '../data/places';
import { decode, encode } from '../save';
import { asleep, stop } from './act';
import { LINES, arcOf } from './arc';
import { choices, order } from './orders';
import { alone, reply, run, settled, until } from './testkit';
import { createWorld, hour, mate, pk, rel, type Id, type Person, type World } from './world';

const fresh = (seed = 1) => settled(createWorld(seed, { ...DRAFT, name: '나린', traits: ['quiet', 'easy'], silver: 100 }));
const at = (w: World, id: Id) => w.people.find((p) => p.id === id)!;
const put = (w: World, p: Person, place: PlaceId, x: number, z: number) => { stop(w, p); Object.assign(p, { place, x: x + 0.5, z: z + 0.5, hidden: '' }); };
const texts = (w: World) => w.log.map((l) => l.text.replace('다고 한다.', '다.'));
// h시에 둘이 한곳에 있고, 아침에 생긴 바람과 다른 일행은 끼어들지 않는다
function two(a: Npc, b: Npc, r: number, place: PlaceId = 'tavern', h = 18, seed = 1): World {
  const w = fresh(seed);
  until(w, 2, h);
  alone(w);
  w.wish = {};
  w.hurt = 1e6; // 나는 집에서 쉰다
  for (const id of [a, b]) { w.rel[pk('me', id)] = 1; if (w.mates[id]) w.mates[id]!.hurt = 0; } // 아는 사람의 일만 일지에 남는다
  w.rel[pk(a, b)] = r;
  const [p, q] = place === 'tavern' ? [[3, 6], [6, 6]] : [[12, 10], [15, 10]];
  put(w, at(w, a), place, p[0], p[1]);
  put(w, at(w, b), place, q[0], q[1]);
  return w;
}
// 다음 날 h시까지 놔둔다(묻는 것에는 알아서 답한다)
const nextDay = (w: World, h: number) => { const d = w.day + 1; while (w.day < d || hour(w) < h) { run(w, 0.1); reply(w); } };

test('사이가 아주 나쁜 둘이 한곳에 있으면 크게 싸운다. 말이 오가고 일지와 소문에 남는다. 한 번뿐이다', () => {
  const w = two('dorga', 'sera', -40);
  run(w, 1);
  expect(texts(w)).toContain('도르가와 세라가 주점에서 크게 싸웠다.');
  expect(LINES.OPEN.ban).toContain(at(w, 'dorga').say); // 욱하는 쪽이 먼저 언성을 높인다
  expect(at(w, 'sera').later?.text).toBe(LINES.BACK.yo);
  expect(w.news.some((n) => n.k === 'brawl' && n.a === 'dorga' && n.b === 'sera')).toBe(true);
  expect(rel(w, 'dorga', 'sera')).toBeLessThan(-40);
  expect(arcOf(w, 'feud', 'dorga', 'sera')?.step).toBe('fought');
  w.rel[pk('dorga', 'sera')] = -40;
  run(w, 20);
  expect(texts(w).filter((s) => s.includes('크게 싸웠다')).length).toBe(1);
});
test('이튿날 착하거나 느긋한 쪽이 먼저 찾아가 사과하면 풀린다', () => {
  let n = 0;
  for (let seed = 1; seed <= 10; seed++) { // 모험을 나가거나 엇갈리면 그날 못 만나기도 한다
    const w = two('dorga', 'sera', -40, 'tavern', 18, seed);
    run(w, 1);
    nextDay(w, 12);
    if (!texts(w).includes('세라가 도르가에게 어제 일을 사과했다.')) continue;
    n++;
    expect(rel(w, 'dorga', 'sera')).toBeGreaterThanOrEqual(-12);
    expect(w.news.some((n) => n.k === 'sorry' && n.a === 'sera' && n.b === 'dorga')).toBe(true);
    expect(arcOf(w, 'feud', 'dorga', 'sera')?.step).toBe('done');
  }
  expect(n).toBeGreaterThanOrEqual(6);
});
test('둘 다 사과할 사람이 아니면 이튿날부터 서로 피한다', () => {
  let far = 0;
  for (let seed = 1; seed <= 6; seed++) { // 곁에 세우고 4초 뒤 5칸 넘게 떨어졌나. 서른 번에 스물네 번쯤이고, 사이가 보통이면 열네 번쯤이다
    const w = two('dorga', 'azel', -40, 'tavern', 18, seed);
    run(w, 1);
    nextDay(w, 9);
    alone(w); // 모험이나 대왕슬라임을 잡으러 어귀로 걷는 사람은 피하는 것과 상관없이 멀어진다
    w.wish = {};
    expect(texts(w)).toContain('도르가와 아젤은 서로 피한다.');
    expect(arcOf(w, 'feud', 'dorga', 'azel')?.step).toBe('shun');
    for (let i = 0; i < 5; i++) {
      put(w, at(w, 'dorga'), 'village', 12, 10);
      put(w, at(w, 'azel'), 'village', 15, 10);
      run(w, 4);
      const [p, q] = [at(w, 'dorga'), at(w, 'azel')];
      if (p.place !== q.place || Math.hypot(p.x - q.x, p.z - q.z) > 5) far++;
    }
  }
  expect(far).toBeGreaterThanOrEqual(19);
});
test('싸운 둘 가운데 한 사람과 내가 친구면 달래서 화해시킬 수 있다', () => {
  const w = two('dorga', 'azel', -40, 'village', 12);
  run(w, 1);
  const m = at(w, 'me');
  w.hurt = 0;
  put(w, m, 'village', 13, 12);
  const az = at(w, 'azel');
  stop(w, az);
  az.steps = [{ k: 'stay', anim: 'idle', dur: 60 }];
  const c = () => choices(w, { p: az }).find((x) => x.order.k === 'deal' && x.order.d === 'soothe');
  expect(c()?.text).toBe('도르가와 화해시키기');
  expect(c()?.why).toBe('더 친해지면 달랠 수 있어요.');
  w.rel[pk('me', 'azel')] = 30;
  expect(c()?.why).toBeNull();
  expect(order(w, c()!.order)).toBeNull();
  for (let i = 0; i < 120 && !texts(w).includes('내 말에 도르가와 아젤이 화해했다.'); i++) run(w, 0.1);
  expect(texts(w)).toContain('내 말에 도르가와 아젤이 화해했다.');
  expect(rel(w, 'dorga', 'azel')).toBeGreaterThanOrEqual(-12); // 화해한 때. 그 뒤로 말을 섞다 틀어질 수는 있다
  run(w, 12);
  expect(w.news.some((n) => n.k === 'calm' && n.a === 'me')).toBe(true);
  expect(arcOf(w, 'feud', 'dorga', 'azel')?.step).toBe('done');
  expect(choices(w, { p: az }).some((x) => x.order.k === 'deal' && x.order.d === 'soothe')).toBe(false);
});
test('아주 친한 둘은 붙어 다니고 일지에 남는다', () => {
  const w = two('sera', 'rowen', 55, 'village', 10);
  run(w, 0.5);
  expect(texts(w)).toContain('세라와 로웬은 요즘 늘 붙어 다닌다.');
  // 둘 다 나와 있는 동안 가까이 있는 비율: 붙어 다니는 둘과 그냥 아는 둘
  const near = (r: number) => {
    let [k, n] = [0, 0];
    for (const seed of [1, 2, 3]) {
      const w = fresh(seed);
      until(w, 2, 10);
      alone(w);
      w.wish = {};
      w.hurt = 1e6;
      w.rel[pk('sera', 'rowen')] = r;
      const [p, q] = [at(w, 'sera'), at(w, 'rowen')];
      for (const id of ['sera', 'rowen'] as Npc[]) if (w.mates[id]) w.mates[id]!.hurt = 0;
      put(w, p, 'village', 4, 4);
      put(w, q, 'village', 22, 16);
      for (let i = 0; i < 2400; i++) {
        run(w, 0.1);
        if (p.hidden || q.hidden || asleep(p) || asleep(q)) continue; // 깨어 있는 동안만 센다
        n++;
        if (p.place === q.place && Math.hypot(p.x - q.x, p.z - q.z) < 5) k++;
      }
    }
    return k / n;
  };
  const [pal, just] = [near(55), near(20)];
  expect(pal).toBeGreaterThan(0.5);
  expect(pal - just).toBeGreaterThan(0.12);
}, 60_000);
test('붙어 다니는 둘 가운데 한 사람이 다치면 다른 사람이 스프를 들고 간다. 한 번뿐이다', () => {
  const w = two('sera', 'rowen', 55, 'village', 10);
  run(w, 0.5);
  mate(w, 'rowen').hurt = w.t + 600;
  Object.assign(at(w, 'rowen'), { hidden: 'home' });
  run(w, 60);
  expect(texts(w)).toContain('세라가 다친 로웬에게 스프를 가져다줬다.');
  expect(w.news.some((n) => n.k === 'soup' && n.a === 'sera' && n.b === 'rowen')).toBe(true);
  w.mates.rowen!.hurt = w.t + 600;
  run(w, 60);
  expect(texts(w).filter((s) => s.includes('스프를 가져다줬다')).length).toBe(1);
});
test('말은 모두 14자에 든다', () => {
  for (const set of Object.values(LINES)) for (const s of Object.values(set)) expect(s.length, s).toBeLessThanOrEqual(14);
});
test('갈래는 저장된다', () => {
  const w = two('dorga', 'azel', -40);
  run(w, 1);
  w.hurt = 0;
  const back = decode(encode(w))!;
  expect(back.arcs).toEqual(w.arcs);
});
