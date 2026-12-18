// 새 사람의 집: 넓어진 땅의 집터에 이웃들이 지어 주고 이사한다
import { expect, test } from 'vitest';
import { DRAFT } from '../data/hero';
import { NESTS, SITES, siteDoor } from '../data/places';
import { decode, encode } from '../save';
import { asleep, stop, travel } from './act';
import { choose } from './den';
import { choices, order } from './orders';
import { alone, run, settled, until } from './testkit';
import { createWorld, homeOf, houseOf, me, placeName, type World } from './world';

const DAY = 1440;
const fresh = (seed = 1) => { const w = createWorld(seed, { ...DRAFT, name: '나린', traits: ['brave', 'kind'], silver: 200 }); w.t = 600; w.ev.next = 1e8; return alone(settled(w)); };
// 동쪽 땅이 이미 열린 마을
const wide = (w: World) => { w.town.stage = 1; w.town.due = w.day; w.ask = 'build'; choose(w, 'smithy'); w.town.built[0].at -= 3 * DAY; return w; };
// d일째 h시로 건너뛴다
const jump = (w: World, d: number, h: number) => { w.t = (d - 1) * DAY + h * 60; run(w, 0.2); };
const bram = (w: World) => w.people.find((p) => p.id === 'bram')!;
const cottage = (w: World, i = 0) => w.furn.find((f) => f.kind === 'cottage' && f.x === SITES[i][0] && f.z === SITES[i][1]);

test('집터가 없으면 집을 짓지 않고 다락방에 묵는다', () => {
  const w = fresh();
  jump(w, 5, 9);
  expect(w.nest.bram).toBeUndefined();
  expect(houseOf(w, 'bram')).toBeNull();
  expect(homeOf(w, 'bram')).toEqual([5, 5]); // 주점 문
});

test('온 지 사흘이 지나고 빈 집터가 있으면 이웃들이 짓기 시작한다', () => {
  const w = wide(fresh());
  jump(w, 3, 9);
  expect(w.nest.bram).toBeUndefined(); // 아직 이틀째
  jump(w, 4, 8.5);
  expect(w.nest.bram).toMatchObject({ site: 0, in: false });
  expect(w.log.map((l) => l.text)).toContain('이웃들이 브람의 집을 짓기 시작했다.');
  expect(cottage(w)).toBeDefined();
  // 낮에 이웃이 망치질한다
  let hammer = 0;
  for (let i = 0; i < 1800 && !hammer; i++) { run(w, 0.1); hammer = cottage(w)!.by.filter((b) => b && b !== 'me').length; }
  expect(hammer).toBeGreaterThan(0);
  // 나도 거들 수 있다
  expect(choices(w, { f: cottage(w)! }).map((c) => c.text)).toEqual(['한 시간 거들기']);
});

test('이틀 뒤 다 지으면 이사하고, 밤에는 새 집 침대에서 잔다', () => {
  const w = wide(fresh());
  jump(w, 4, 8.5);
  const at = w.nest.bram!.at;
  expect(travel(w, me(w)!, NESTS[0])).toBe(false); // 이사 전에는 문이 닫혀 있다
  w.t = at + 2 * DAY + 1;
  run(w, 0.2);
  expect(w.nest.bram!.in).toBe(true);
  expect(w.log.map((l) => l.text)).toContain('브람이 새 집으로 이사했다.');
  expect(w.days.moved).toBe(w.day);
  expect(w.news.some((n) => n.k === 'moved' && n.a === 'bram')).toBe(true);
  expect(houseOf(w, 'bram')).toBe(NESTS[0]);
  expect(homeOf(w, 'bram')).toEqual(siteDoor(0));
  expect(placeName(w, NESTS[0])).toBe('브람의 집');
  // 밤 2시에는 새 집에서 잔다
  until(w, w.day + 1, 2);
  const b = bram(w);
  expect([b.place, b.hidden, asleep(b)]).toEqual([NESTS[0], '', true]);
});

test('이사한 날 이웃들이 집 앞에 와서 한마디 한다', () => {
  const w = wide(fresh());
  jump(w, 4, 8.5);
  w.t = w.nest.bram!.at + 2 * DAY + 1;
  run(w, 0.2);
  const [x, z] = siteDoor(0);
  const came = new Set<string>();
  for (let i = 0; i < 3000; i++) { run(w, 0.1); for (const p of w.people) if (p.id !== 'me' && p.id !== 'bram' && p.place === 'village' && Math.hypot(p.x - x - 0.5, p.z - z - 0.5) < 3 && p.anim === 'talk') came.add(p.id); }
  expect(came.size).toBeGreaterThanOrEqual(2);
});

test('이사한 집에 들어갈 수 있고, 저장을 열어도 그대로다', () => {
  const w = wide(fresh());
  jump(w, 4, 8.5);
  w.t = w.nest.bram!.at + 2 * DAY + 1;
  run(w, 0.2);
  const m = me(w)!;
  stop(w, m);
  Object.assign(m, { place: 'village', x: 30.5, z: 8.5, food: 100, sleep: 100 });
  expect(order(w, { k: 'go', to: NESTS[0] })).toBeNull();
  for (let i = 0; i < 400 && m.place !== NESTS[0]; i++) run(w, 0.1);
  expect(m.place).toBe(NESTS[0]);
  const v = decode(encode(w))!;
  expect(v.nest.bram).toEqual(w.nest.bram);
  expect(cottage(v)).toBeDefined();
  expect(houseOf(v, 'bram')).toBe(NESTS[0]);
});
