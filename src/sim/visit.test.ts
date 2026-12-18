// 병문안: 다치면 가장 친한 사람이 국을 들고 오고, 다친 동료에게는 내가 국을 가져다준다
import { expect, test } from 'vitest';
import { FOLK, type Npc } from '../data/folk';
import { DRAFT } from '../data/hero';
import { decode, encode } from '../save';
import { stop } from './act';
import { settle } from './home';
import { away } from './live';
import { order } from './orders';
import { run, until } from './testkit';
import { createWorld, hour, maxHp, me, nameOf, J, pk, rel, type World } from './world';

// 둘째 날 아침, 나는 다쳐서 집에 있다. friend와만 친하다
function sick(friend: number | null): { w: World; id: Npc } {
  const w = createWorld(1, { ...DRAFT, name: '나린', traits: ['brave', 'kind'], silver: 100 });
  until(w, 2, 9.5);
  const id = FOLK.find((q) => !away(w, q))!;
  w.rel = {};
  if (friend !== null) w.rel[pk('me', id)] = friend;
  const m = me(w)!;
  stop(w, m);
  Object.assign(m, { place: 'home', x: 2.5, z: 2.5 });
  w.hurt = w.day * 1440 + 18 * 60; // 다음 날 저녁에 낫는다
  w.hp = 10;
  return { w, id };
}
const came = (w: World, id: Npc) => w.log.filter((l) => l.text === `${J(nameOf(id), '이', '가')} 스프를 들고 찾아왔다.`).length;

test('다치면 가장 친한 사람이 스프를 들고 집에 온다. 사이가 10 오르고, 한 번 다친 동안 한 번만 온다', () => {
  const { w, id } = sick(40);
  while (hour(w) < 19 && !came(w, id)) run(w, 1);
  expect(came(w, id)).toBe(1);
  expect(w.people.find((p) => p.id === id)!.place).toBe('home');
  expect(rel(w, 'me', id)).toBeGreaterThanOrEqual(49);
  until(w, 3, 17);
  expect(came(w, id)).toBe(1);
});
test('돌집에서는 2층 침실에서 쉬고, 친구도 2층으로 스프를 들고 온다', () => {
  const { w, id } = sick(40);
  w.home.tier = 3;
  settle(w);
  while (hour(w) < 19 && !came(w, id)) run(w, 1);
  expect(came(w, id)).toBe(1);
  expect([me(w)!.place, w.people.find((p) => p.id === id)!.place]).toEqual(['upstairs', 'upstairs']);
});
test('친구가 없으면 아무도 오지 않는다', () => {
  const { w, id } = sick(10);
  until(w, 2, 20);
  expect(came(w, id)).toBe(0);
});
test('다치면 체력이 다 찰 때까지 집에서 쉬고, 다 차면 나간다', () => {
  const { w } = sick(null);
  let away = 0;
  while (w.hp < maxHp(w) && hour(w) < 19) { run(w, 1); if (me(w)!.place !== 'home') away++; }
  expect([w.hp, away]).toEqual([maxHp(w), 0]);
  run(w, 60);
  expect(me(w)!.place).not.toBe('home');
});

// 둘째 날 낮, 나는 마을에 있고 도르가는 다쳐서 집에서 쉰다
function hurtMate(): World {
  const w = createWorld(1, { ...DRAFT, name: '나린', traits: ['brave', 'kind'], silver: 100 });
  w.ev.next = 1e8; // 뜻밖의 일이 끼어들지 않게
  until(w, 2, 11);
  const m = me(w)!;
  stop(w, m);
  Object.assign(m, { place: 'village', x: 14.5, z: 10.5 });
  w.rel = { [pk('me', 'dorga')]: 30 };
  w.mates.dorga = { lv: 1, xp: 0, hp: 8, hurt: w.t + 1000 };
  const d = w.people.find((p) => p.id === 'dorga')!;
  stop(w, d);
  Object.assign(d, { place: 'village', hidden: 'home' });
  return w;
}
test('다친 동료에게 스프를 가져다주면 사이가 10 오르고 조금 낫는다. 한 번 다친 동안 한 번', () => {
  const w = hurtMate();
  expect(order(w, { k: 'soup', to: 'dorga' })).toBeNull();
  for (let i = 0; i < 40 && !w.log.some((l) => l.text === '도르가에게 스프를 가져다주었다.'); i++) run(w, 1);
  expect(w.log[0].text).toBe('도르가에게 스프를 가져다주었다.');
  expect(rel(w, 'me', 'dorga')).toBeGreaterThanOrEqual(39);
  expect(w.mates.dorga!.hp).toBeGreaterThan(8);
  run(w, 10);
  expect(order(w, { k: 'soup', to: 'dorga' })).toBe('벌써 다녀왔어요.');
  expect(order(w, { k: 'soup', to: 'sera' })).toBe('다치지 않았어요.');
  const b = decode(encode(w))!;
  expect(b.mates.dorga!.soup).toBe(w.mates.dorga!.hurt);
});
test('병문안을 받았는지 저장한다', () => {
  const { w, id } = sick(40);
  while (hour(w) < 19 && !came(w, id)) run(w, 1);
  expect(decode(encode(w))!.soup).toBe(w.hurt);
});
