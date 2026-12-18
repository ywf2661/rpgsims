import { expect, test } from 'vitest';
import { FOLK } from '../data/folk';
import { DRAFT, type Hero } from '../data/hero';
import { DOORS, type PlaceId } from '../data/places';
import { decode, encode } from '../save';
import { asleep, stop } from './act';
import { HUNGRY, away, bedtime } from './live';
import { order } from './orders';
import { run, until } from './testkit';
import { createWorld, houseOf, me, type Person, type World } from './world';

const hero: Hero = { ...DRAFT, name: '나린', traits: ['easy', 'kind'], silver: 40 };
const who = (w: World, id: string) => w.people.find((p) => p.id === id)!;
const put = (w: World, p: Person, place: PlaceId, x: number, z: number) => { stop(w, p); Object.assign(p, { place, x: x + 0.5, z: z + 0.5, hidden: '' }); };
const world = (seed = 1) => { const w = createWorld(seed, hero); w.ev.next = 1e8; return w; };

test('아침에 일어나 집에서 밥을 먹거나 마을로 나온다', () => {
  const w = world();
  until(w, 2, 6);
  const home = FOLK.filter((id) => !away(w, id));
  const out = new Set<string>();
  let cooked = false;
  while (w.day === 2 && w.t % 1440 < 10 * 60) {
    run(w, 0.1);
    for (const p of w.people) {
      if (p.place === 'village' && !p.hidden) out.add(p.id);
      if (p.on?.f.kind === 'pot' && p.id !== 'me') cooked = true;
    }
  }
  for (const id of home) expect(out.has(id), id).toBe(true);
  expect(cooked || home.every((id) => who(w, id).food >= HUNGRY)).toBe(true);
});
test('동료도 밤에는 자기 집에서 잔다', () => {
  const w = world();
  until(w, 2, 12);
  w.party = ['dorga'];
  until(w, 3, 2);
  const d = who(w, 'dorga');
  expect([d.place, asleep(d)]).toEqual(['house1', true]);
});
test('밤에 다들 자는 집에는 못 들어간다', () => {
  const w = world();
  until(w, 3, 4); // 주점에서 늦게 나선 사람도 이때면 잔다
  put(w, me(w)!, 'village', DOORS[0][0], DOORS[0][1] + 1);
  expect(order(w, { k: 'go', to: 'house1' })).toBe('다들 자고 있어요.');
  until(w, 3, 11);
  w.fight = null;
  put(w, me(w)!, 'village', DOORS[0][0], DOORS[0][1] + 1);
  expect(order(w, { k: 'go', to: 'house1' })).toBeNull();
});
test('자는 사람에게는 말을 걸지 않는다', () => {
  const w = world();
  until(w, 3, 1);
  const d = who(w, 'dorga');
  put(w, d, 'house1', 5, 2);
  bedtime(w, d);
  run(w, 5);
  expect(asleep(d)).toBe(true);
  put(w, me(w)!, 'house1', 5, 3);
  expect(order(w, { k: 'talk', to: 'dorga' })).toBe('자고 있어요.');
});
test('자는 판을 저장하고 열어도 그 집에서 다시 눕는다', () => {
  const w = world();
  until(w, 3, 2);
  const slept = FOLK.filter((id) => asleep(who(w, id)));
  expect(slept.length).toBeGreaterThan(2);
  const b = decode(encode(w))!;
  run(b, 3); // 저장을 열면 침대 앞에 서 있다가 다시 눕는다
  for (const id of slept) { const p = who(b, id); expect([id, p.place, asleep(p)]).toEqual([id, houseOf(id), true]); }
});
test('예전 저장의 숨은 사람은 아침에 문 앞에서 나온다', () => {
  const w = world();
  until(w, 3, 2);
  for (const id of FOLK) { const p = who(w, id); stop(w, p); Object.assign(p, { place: 'village', hidden: 'home' }); }
  until(w, 3, 9);
  for (const id of FOLK) if (!away(w, id)) expect([id, who(w, id).hidden]).toEqual([id, '']);
});
