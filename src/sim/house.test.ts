import { expect, test } from 'vitest';
import { FOLK } from '../data/folk';
import { DRAFT, type Hero } from '../data/hero';
import { DOORS, isHouse, type PlaceId } from '../data/places';
import { HOMES } from '../data/homes';
import { INVITE } from '../data/lines';
import type { Npc } from '../data/folk';
import { decode, encode } from '../save';
import { asleep, stop } from './act';
import { HUNGRY, away, bedtime, invite } from './live';
import { scenes } from './scene';
import { choices, order } from './orders';
import { alone, run, settled, until, watch } from './testkit';
import { createWorld, hour, houseOf, living, me, pk, rel, type Person, type World } from './world';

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

// ── 집에서 쉬기와 놀러 가기 ──
const inHouse = (w: World) => w.people.filter((p) => p.id !== 'me' && !p.hidden && isHouse(p.place)).length;
test('낮에 가끔 집에 들어가 취미 자리에서 쉬고, 집 안에 사람이 몰리지 않는다', () => {
  let [hobby, ticks, crowded] = [0, 0, 0];
  for (const seed of [1, 2, 3]) {
    const w = world(seed);
    watch(w, 6, undefined, () => {
      const h = hour(w);
      if (h < 9 || h >= 17) return;
      ticks++;
      if (inHouse(w) > Math.ceil(living(w).length / 4)) crowded++;
      for (const p of w.people) {
        const s = isHouse(p.place) ? HOMES[p.place].spots[p.id as Npc] : undefined;
        if (s && Math.floor(p.x) === s.cell[0] && Math.floor(p.z) === s.cell[1] && p.anim === s.anim) hobby++;
      }
    });
  }
  expect(hobby).toBeGreaterThan(0);
  expect(crowded / ticks).toBeLessThan(0.1);
}, 120_000);
function guests(): { w: World; d: Person; s: Person } {
  const w = settled(world());
  until(w, 2, 16);
  alone(w);
  w.wish = {};
  const [d, s] = [who(w, 'dorga'), who(w, 'sera')];
  w.rel[pk('dorga', 'sera')] = 40;
  put(w, d, 'village', 12, 10);
  put(w, s, 'village', 14, 10);
  return { w, d, s };
}
test('친한 이웃을 불러 식탁에서 이야기한다. 하루 한 번', () => {
  const { w, d, s } = guests();
  expect(invite(w, d)).toBe(true);
  expect(INVITE.ban).toContain(d.say);
  let both = false;
  for (let i = 0; i < 400 && !both; i++) { run(w, 0.1); both = d.place === 'house1' && s.place === 'house1' && !!d.seat && !!s.seat; }
  expect(both).toBe(true);
  expect(rel(w, 'dorga', 'sera')).toBeGreaterThan(41); // 놔두면 조금씩 0으로 돌아가서 40보다 낮아진다
  expect(invite(w, d)).toBe(false);
});
test('손님은 잘 시간에 자기 집에 가서 잔다', () => {
  const { w, d, s } = guests();
  invite(w, d);
  until(w, 3, 4);
  expect([s.place, asleep(s)]).toEqual(['house2', true]);
});
test('남의 집에서는 손님다운 말을 한다', () => {
  const { w, s } = guests();
  put(w, s, 'house1', 5, 3);
  expect(scenes(w, s, who(w, 'dorga'))).toContain('guest');
  put(w, s, 'house2', 5, 3);
  expect(scenes(w, s, who(w, 'dorga'))).not.toContain('guest');
});

test('남의 집 침대에서는 잘 수 없다(집주인이 잘 자리가 없어진다)', () => {
  const w = world();
  put(w, me(w)!, 'house1', 5, 3);
  const bed = w.furn.find((f) => f.place === 'house1' && f.kind === 'bed')!;
  expect(choices(w, { f: bed }).map((c) => c.order)).not.toContainEqual(expect.objectContaining({ act: 'sleep' }));
  const pot = w.furn.find((f) => f.place === 'house1' && f.kind === 'pot')!;
  expect(choices(w, { f: pot }).length).toBeGreaterThan(0); // 솥과 식탁은 그대로 쓴다
});
