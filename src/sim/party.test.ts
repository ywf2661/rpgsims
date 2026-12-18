// 사람에게 하는 일과 파티
import { expect, test } from 'vitest';
import type { Npc } from '../data/folk';
import { DRAFT, type Hero } from '../data/hero';
import type { PlaceId } from '../data/places';
import { decode, encode } from '../save';
import { asleep, stop } from './act';
import { away } from './live';
import { choices, order, type Deal } from './orders';
import { run, until } from './testkit';
import { createWorld, maxHp, me, pk, rel, type Person, type World } from './world';

const put = (w: World, p: Person, place: PlaceId, x: number, z: number) => { stop(w, p); Object.assign(p, { place, x: x + 0.5, z: z + 0.5, hidden: '' }); };
// 둘째 날 정오, 나와 q가 한곳에 있다. q는 가만히 서 있고, 아직 누구와도 사이가 없다
function meet(id: Npc = 'sera', place: PlaceId = 'village', o: Partial<Hero> = {}, seed = 1): { w: World; m: Person; q: Person } {
  const w = createWorld(seed, { ...DRAFT, name: '나린', traits: ['brave', 'kind'], silver: 100, ...o });
  w.ev.next = 1e8; // 뜻밖의 일이 끼어들지 않게
  until(w, 2, 12);
  const m = me(w)!;
  const q = w.people.find((p) => p.id === id)!;
  const [a, b] = place === 'tavern' ? [[3, 6], [6, 6]] : [[12, 10], [15, 10]];
  put(w, m, place, a[0], a[1]);
  put(w, q, place, b[0], b[1]);
  q.steps = [{ k: 'stay', anim: 'idle', dur: 60 }];
  w.met = {};
  w.rel = {}; // 아직 아무와도 사이가 없다
  w.fight = null;
  w.wish = {}; // 아침에 생긴 바람이 따로 움직이지 않게
  Object.assign(w, { hurt: 0, hp: maxHp(w) / 2 }); // 사냥하러 나가지도, 쉬러 들어가지도 않는다
  if (w.mates[id]) w.mates[id]!.hurt = 0;
  q.hidden = '';
  return { w, m, q };
}
const deal = (w: World, to: Npc, d: Deal) => { const r = order(w, { k: 'deal', to, d }); run(w, 12); return r; };
const why = (w: World, q: Person, d: Deal) => choices(w, { p: q }).find((c) => c.order.k === 'deal' && c.order.d === d)?.why;

test('사람을 누르면 말 걸기, 같이 밥 먹기, 선물하기, 파티 제안이 뜨고, 못 하는 일은 이유가 붙는다', () => {
  const { w, q } = meet();
  expect(choices(w, { p: q }).map((c) => c.text)).toEqual(['말 걸기', '같이 밥 먹기 · 8닢', '선물하기 · 10닢', '파티 제안']);
  expect(why(w, q, 'meal')).toBe('주점에서만 할 수 있어요.');
  w.rel[pk('me', q.id)] = -20;
  expect(choices(w, { p: q }).map((c) => c.text)).toContain('따지기');
  expect(why(w, q, 'ask')).toBe('아는 사이가 되면 할 수 있어요.');
});
test('선물하면 결과에 따라 사이가 12, 6, 2 오르거나 2 내려간다. 안 받으면 은화가 안 든다. 한 사람에게 하루 한 번', () => {
  const { w, q } = meet();
  const gold = w.gold;
  expect(deal(w, q.id as Npc, 'gift')).toBeNull();
  const r = Math.round(rel(w, 'me', q.id));
  expect([12, 6, 2, -2]).toContain(r);
  expect(gold - w.gold).toBe(r === -2 ? 0 : 10);
  expect(why(w, q, 'gift')).toBe('오늘은 이미 선물했어요.');
});
test('주점에서 같이 밥을 먹으면 내가 8닢을 내고, 둘 다 배가 부르고, 사이가 오른다', () => {
  const { w, m, q } = meet('sera', 'tavern');
  [m.food, q.food] = [40, 40];
  const gold = w.gold;
  expect(deal(w, 'sera', 'meal')).toBeNull();
  run(w, 20);
  expect(gold - w.gold).toBe(8);
  expect(rel(w, 'me', 'sera')).toBeGreaterThanOrEqual(2);
  expect(m.food).toBeGreaterThan(80);
  expect(q.food).toBeGreaterThan(80);
  expect(w.log.some((l) => /^세라와 (즐겁게|같이|어색하게) 밥을 먹었다\.$/.test(l.text))).toBe(true);
});
test('사이가 좋으면 파티에 들어오고, 나쁘면 거절하고 그날은 다시 못 묻는다', () => {
  const yes = meet('dorga');
  yes.w.rel[pk('me', 'dorga')] = 40;
  expect(deal(yes.w, 'dorga', 'ask')).toBeNull();
  expect(yes.w.party).toEqual(['dorga']);
  expect(yes.w.log[0].text).toBe('도르가가 파티에 들어왔다.');
  expect(choices(yes.w, { p: yes.q }).map((c) => c.text)).toContain('파티에서 헤어지기');

  const no = meet('dorga', 'village', { stats: { ...DRAFT.stats, cha: 3 } });
  expect(deal(no.w, 'dorga', 'ask')).toBeNull();
  expect(no.w.party).toEqual([]);
  expect(why(no.w, no.q, 'ask')).toBe('오늘은 거절당했어요. 내일 다시 물어봐요.');
});
test('동료는 둘까지이고, 헤어지면 사이가 5 내려간다', () => {
  const { w, q } = meet('dorga');
  w.party = ['miren', 'fin'];
  w.rel[pk('me', 'dorga')] = 40;
  expect(why(w, q, 'ask')).toBe('파티가 꽉 찼어요.');
  w.party = ['dorga'];
  expect(deal(w, 'dorga', 'part')).toBeNull();
  expect([w.party, Math.round(rel(w, 'me', 'dorga'))]).toEqual([[], 35]);
});
test('따지면 반에 조금 못 미치게 화해하고, 나머지는 흐지부지되거나 더 틀어진다', () => {
  let made = 0;
  for (let s = 0; s < 40; s++) {
    const { w } = meet('fin');
    w.seed += s * 7919;
    w.rel[pk('me', 'fin')] = -30;
    deal(w, 'fin', 'argue');
    const r = Math.round(rel(w, 'me', 'fin'));
    expect([-5, -15, -30, -38]).toContain(r);
    if (r > -30) made++;
  }
  expect(made).toBeGreaterThanOrEqual(10);
  expect(made).toBeLessThanOrEqual(30);
});
test('파티에 든 사람은 모험을 떠나지 않는다', () => {
  const w = createWorld(1, { ...DRAFT, name: '나린', traits: ['brave', 'kind'] });
  const id = (['dorga', 'miren', 'sera', 'fin', 'azel', 'rowen'] as Npc[]).find((n) => away(w, n))!;
  w.party = [id];
  expect(away(w, id)).toBe(false);
});
test('파티와 선물한 날은 저장되고, 예전 저장은 빈 파티로 열린다', () => {
  const { w } = meet('dorga');
  Object.assign(w, { party: ['dorga'], gift: { sera: 2 }, asked: { fin: 2 } });
  const b = decode(encode(w))!;
  expect([b.party, b.gift, b.asked]).toEqual([['dorga'], { sera: 2 }, { fin: 2 }]);
  const old = JSON.parse(encode(w));
  delete old.party; delete old.gift; delete old.asked;
  expect(decode(JSON.stringify(old))!.party).toEqual([]);
  expect(decode(encode({ ...w, party: ['dorga', 'dorga'] }))).toBeNull();
});

// ── 동료가 따라다닌다 ──
const dist = (a: Person, b: Person) => Math.hypot(a.x - b.x, a.z - b.z);
test('낮에 동료는 내가 가는 곳으로 따라온다', () => {
  const { w, m, q } = meet('dorga');
  w.party = ['dorga'];
  order(w, { k: 'go', to: 'tavern' });
  run(w, 10); // 따라온 다음에는 저마다 할 일을 한다
  expect([m.place, q.place]).toEqual(['tavern', 'tavern']);
  Object.assign(w, { hurt: 0, hp: maxHp(w) });
  expect(order(w, { k: 'go', to: 'meadow' })).toBeNull();
  run(w, 30);
  expect([m.place, q.place]).toEqual(['meadow', 'meadow']);
});
test('같은 곳에서는 대개 내 곁에 있다', () => {
  let [near, n] = [0, 0];
  for (const seed of [1, 2, 3]) {
    const { w, m, q } = meet('dorga', 'village', {}, seed);
    w.party = ['dorga'];
    for (const [x, z] of [[24, 17], [3, 8], [20, 11]]) {
      order(w, { k: 'walk', place: 'village', x, z });
      for (let i = 0; i < 300; i++) { run(w, 0.1); n++; if (dist(m, q) < 4.5) near++; }
    }
  }
  expect(near / n).toBeGreaterThan(0.6);
});
test('밤에는 자기 집에서 자고, 내가 집에 있으면 마을에서 지낸다', () => {
  const { w, m, q } = meet('dorga');
  w.party = ['dorga'];
  order(w, { k: 'go', to: 'home' });
  for (let i = 0; i < 300 && m.place !== 'home'; i++) run(w, 0.1); // 집에 닿은 때(놔두면 곧 다시 나갈 수 있다)
  expect([m.place, q.place]).toEqual(['home', 'village']);
  until(w, 3, 4);
  expect([q.place, asleep(q)]).toEqual(['house1', true]);
});
test('동료도 배가 고프면 밥을 먹는다', () => {
  const { w, q } = meet('dorga');
  w.party = ['dorga'];
  q.food = 20;
  run(w, 90);
  expect(q.food).toBeGreaterThan(50);
});
