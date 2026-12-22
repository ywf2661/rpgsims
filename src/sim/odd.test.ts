// 엉뚱한 일 둘(별, 호박)과 이어지는 일(커지는 마을 5)
import { expect, test } from 'vitest';
import { DRAFT } from '../data/hero';
import type { PlaceId } from '../data/places';
import { ODDS, SLIME } from '../data/events';
import { TALK } from '../data/guests';
import { decode, encode } from '../save';
import { stop } from './act';
import { blocked, choose, options, title } from './den';
import { KINDS, marked, stir, type EvK } from './event';
import { names } from './guests';
import { alone, run, settled } from './testkit';
import { createWorld, living, me, rel, type Person, type World } from './world';

const DAY = 1440;
const put = (w: World, p: Person, place: PlaceId, x: number, z: number) => { stop(w, p); Object.assign(p, { place, x: x + 0.5, z: z + 0.5, hidden: '' }); };
const texts = (w: World) => w.log.map((l) => l.text);
const at = (day: number, h: number) => (day - 1) * DAY + h * 60;
function world(day = 3, h = 10, seed = 1): World {
  const w = createWorld(seed, { ...DRAFT, name: '나린', traits: ['timid', 'easy'] });
  Object.assign(w, { t: at(day, h), day, gold: 100 });
  for (const p of w.people) Object.assign(p, { food: 100, sleep: 100, social: 100 });
  w.ev.next = w.t + 99 * DAY;
  return settled(alone(w));
}
function asked(w: World, k: EvK, more: object = {}): World {
  const spot = KINDS[k]!.spot(w)!;
  w.ev.on = { k, step: 'on', t: w.t, ...spot, ...more };
  put(w, me(w)!, spot.place, Math.floor(spot.x), Math.floor(spot.z));
  run(w, 0.1);
  expect(w.ask).toBe('event');
  return w;
}
function settle(w: World, c: string): void {
  expect(blocked(w, c as never)).toBeNull();
  expect(choose(w, c as never)).toBe(true);
  for (let n = 0; n < 400 && w.ev.on; n++) run(w, 0.1);
  expect(w.ev.on).toBeNull();
}
// 이웃이 수습할 때까지(나는 집에 있다)
function wait(w: World): void {
  w.ask = null;
  const m = me(w)!;
  put(w, m, 'home', 3, 3);
  m.steps.push({ k: 'stay', anim: 'idle', dur: 600, mins: true });
  for (let n = 0; n < 3000 && w.ev.on; n++) run(w, 0.1);
  expect(w.ev.on).toBeNull();
}
// 그때로 건너뛰고 한 번 돌린다(이어지는 일이 벌어지는지 볼 때). 나는 광장에 서 있다
function jump(w: World, t: number): void {
  Object.assign(w, { t, day: Math.floor(t / DAY) + 1 });
  put(w, me(w)!, 'village', 20, 20);
  stir(w);
}
const pumpkin = (w: World) => { w.farm.beds[0] = { crop: 'pumpkin', ripe: w.t + DAY, seed: 'pumpkin' }; return w; };

test('글은 두 벌 이상이고, 말풍선은 14자를 넘지 않는다', () => {
  for (const [k, s] of Object.entries(ODDS)) {
    expect(s.cue.length, k).toBeGreaterThanOrEqual(2);
    expect(s.start.length, k).toBeGreaterThanOrEqual(2);
    for (const c of s.cue) expect(c.length, c).toBeLessThanOrEqual(14);
    for (const r of Object.values(s.end)) expect(r.length, k).toBeGreaterThanOrEqual(2);
  }
  for (const l of Object.values(TALK.star)) { expect(l.length).toBeGreaterThanOrEqual(2); for (const s of l) expect(s.length, s).toBeLessThanOrEqual(14); }
  expect(SLIME.again.length).toBeGreaterThanOrEqual(2);
});

// ── 별 ──
test('별: 작은 마을이나 북적이는 마을의 밤(19~21시)에, 사흘째부터 한 판에 한 번', () => {
  const w = world(3, 19);
  expect(KINDS.star!.hours).toEqual([19, 21]);
  expect(KINDS.star!.weight(w)).toBeGreaterThan(0);
  w.town.stage = 1;
  expect(KINDS.star!.weight(w)).toBeGreaterThan(0);
  w.town.stage = 2;
  expect(KINDS.star!.weight(w)).toBe(0);
  w.town.stage = 0;
  w.ev.last.star = w.t - 30 * DAY;
  expect(KINDS.star!.weight(w)).toBe(0);
  expect(KINDS.star!.weight(world(2, 19))).toBe(0);
});
test('별: 캐서 팔면 은화 60닢과 구덩이', () => {
  const w = asked(world(3, 19), 'star');
  expect(title(w)[0]).toBe('광장에 별이 떨어졌어요!');
  settle(w, 'dig');
  expect(w.gold).toBe(160);
  expect(w.ev.star?.c).toBe('pit');
});
test('별: 그대로 두면 살림이 오르고 돌이 남는다. 상인이 더 자주 오고 이틀 뒤에 꼭 온다. 관리의 이름에 별바위골', () => {
  const w = asked(world(3, 19), 'star');
  const good = w.town.good;
  settle(w, 'keep');
  expect(w.town.good - good).toBeGreaterThanOrEqual(10);
  expect(w.ev.star?.c).toBe('stone');
  expect(KINDS.peddler!.weight(w)).toBe(2);
  expect(names(w)).toContain('star');
  // 이틀 뒤 10시에 상인이 이레 규칙과 상관없이 온다
  w.ev.last.peddler = w.t - DAY;
  jump(w, at(5, 10));
  expect(w.ev.on?.k).toBe('peddler');
});
test('별: 아젤이 없으면 맡길 수 없다. 맡기면 사흘 뒤 등불이 서거나 실험이 터진다', () => {
  const gone = asked(world(3, 19), 'star');
  gone.gone.azel = { day: 1, why: 'call' } as never;
  expect(blocked(gone, 'azel' as never)).toBe('아젤이 마을에 없어요.');
  const seen = new Set<string>();
  for (let seed = 1; seed <= 12 && seen.size < 2; seed++) {
    const w = asked(world(3, 19, seed), 'star');
    settle(w, 'azel');
    expect(w.ev.star?.c).toBe('azel');
    expect(w.ev.then?.some((d) => d.k === 'azel' && d.at === at(6, 8))).toBe(true);
    const good = w.town.good;
    jump(w, at(6, 8));
    const c = w.ev.star!.c;
    expect(['lamp', 'boom']).toContain(c);
    if (c === 'lamp') expect(w.town.good - good).toBe(6);
    expect(w.ev.then?.length ?? 0).toBe(0);
    seen.add(c);
  }
  expect(seen.size).toBe(2);
});
test('별: 이웃이 수습하면 그대로 둔다', () => {
  const w = asked(world(3, 19), 'star');
  wait(w);
  expect(w.ev.star?.c).toBe('stone');
});

// ── 호박 ──
test('호박: 다 자라기 하루 전부터 호박 뙈기 앞에서 벌어진다', () => {
  const w = world();
  expect(KINDS.pumpkin!.weight(w)).toBe(0);
  w.farm.beds[0] = { crop: 'pumpkin', ripe: w.t + 2 * DAY, seed: 'pumpkin' };
  expect(KINDS.pumpkin!.weight(w)).toBe(0);
  pumpkin(w);
  expect(KINDS.pumpkin!.weight(w)).toBe(1);
  expect(KINDS.pumpkin!.spot(w)).toMatchObject({ place: 'farm', bed: 0 });
});
test('호박: 나눠 먹으면 모두와 사이가 4 오르고 호박은 없어진다(씨는 남는다)', () => {
  const w = asked(pumpkin(world()), 'pumpkin');
  expect(title(w)[0]).toBe('호박이 사람만 해졌어요!');
  const was = Object.fromEntries(living(w).map((id) => [id, rel(w, 'me', id)]));
  settle(w, 'share');
  expect(w.farm.beds[0]).toMatchObject({ crop: null, seed: 'pumpkin' });
  for (const id of living(w)) expect(rel(w, 'me', id) - was[id], id).toBeGreaterThan(3.9); // 그사이 조금 식는다
});
test('호박: 비싸게 팔면 두 배 값, 호박집은 한 판에 하나', () => {
  const w = asked(pumpkin(world()), 'pumpkin');
  settle(w, 'sell');
  expect(w.gold).toBe(100 + 144);
  const v = asked(pumpkin(world()), 'pumpkin');
  settle(v, 'house');
  expect(v.ev.pump).toBe(3);
  pumpkin(v);
  asked(v, 'pumpkin');
  expect(blocked(v, 'house' as never)).toBe('호박집이 벌써 있어요.');
});
test('호박: 이웃이 수습하면 이웃들이 나눠 먹는다', () => {
  const w = asked(pumpkin(world()), 'pumpkin');
  wait(w);
  expect(w.farm.beds[0]?.crop).toBeNull();
  expect(texts(w).some((s) => ODDS.pumpkin.end.auto.includes(s))).toBe(true);
});

// ── 이어지는 일 ──
test('슬라임을 꾀어내면 나흘 뒤 10시에 더 많이 온다. 이레 규칙과 사고 다음 규칙을 건너뛰고, 다시 잇지는 않는다', () => {
  const w = world(3, 10);
  w.farm.beds = [{ crop: 'carrot', ripe: w.t + 9 * DAY, seed: 'carrot' }, { crop: 'wheat', ripe: w.t + 9 * DAY, seed: 'wheat' }, null];
  w.farm.bag.carrot = 3;
  asked(w, 'slime');
  settle(w, 'lure');
  expect(w.ev.then).toEqual([{ k: 'slime', at: at(7, 10) }]);
  w.ev.bad = true;
  jump(w, at(7, 10));
  expect(w.ev.on).toMatchObject({ k: 'slime', more: true });
  w.ev.on!.step = 'on';
  put(w, me(w)!, w.ev.on!.place, Math.floor(w.ev.on!.x), Math.floor(w.ev.on!.z));
  run(w, 0.1);
  expect(title(w)[0]).toBe('슬라임이 더 많이 몰려왔어요.');
  w.farm.bag.carrot = 1;
  expect(blocked(w, 'lure' as never)).toBe('거둔 것이 둘은 있어야 해요.');
  w.farm.bag.carrot = 2;
  settle(w, 'lure');
  expect(w.farm.bag.carrot).toBe(0);
  expect(w.ev.then ?? []).toEqual([]);
});
test('더 많이 온 슬라임을 이웃이 수습하면 두 뙈기를 잃는다', () => {
  const w = world(3, 10);
  w.farm.beds = [{ crop: 'carrot', ripe: w.t + 9 * DAY, seed: 'carrot' }, { crop: 'wheat', ripe: w.t + 9 * DAY, seed: 'wheat' }, null];
  asked(w, 'slime', { more: true });
  wait(w);
  expect(w.farm.beds.filter((b) => b && !b.crop).length).toBe(2);
  expect(marked(w, 'dug', (m) => m.bed === 0) && marked(w, 'dug', (m) => m.bed === 1)).toBe(true);
});
test('자라는 것이 없으면 다시 온 슬라임은 조용히 지나간다', () => {
  const w = world(3, 10);
  w.ev.then = [{ k: 'slime', at: at(7, 10) }];
  jump(w, at(7, 10));
  expect(w.ev.on).toBeNull();
  expect(w.ev.then).toEqual([]);
});
test('도둑을 눈감아 주면 나흘 뒤 아침 문 앞에 쪽지와 은화 12닢. 마을 사람이면 글씨로 알아보고 사이가 오른다', () => {
  for (const who of ['drifter', 'fin'] as const) {
    const w = world(3, 10);
    w.town.stage = 1;
    asked(w, 'theft', { who });
    settle(w, 'let');
    expect(w.ev.then).toEqual([{ k: 'note', at: at(7, 8), ...(who === 'fin' ? { who } : {}) }]);
    const [gold, r] = [w.gold, rel(w, 'me', 'fin')];
    jump(w, at(7, 8));
    expect(w.gold - gold).toBe(12);
    expect(texts(w).some((s) => s.includes('쪽지') && (who === 'drifter' || s.includes('핀'))), who).toBe(true);
    if (who === 'fin') expect(rel(w, 'me', 'fin') - r).toBe(4);
  }
});
test('술을 직접 담그면 사흘 동안 불이 두 배로 잘 난다', () => {
  const w = world(3, 10);
  w.town.stage = 1;
  w.town.built = [{ k: 'inn', at: 0, open: true }];
  const base = KINDS.fire!.weight(w);
  w.farm.bag.wheat = 1;
  asked(w, 'dry');
  settle(w, 'brew');
  expect(KINDS.fire!.weight(w)).toBe(base * 2);
  w.t += 3 * DAY + 1;
  expect(KINDS.fire!.weight(w)).toBe(base);
});
test('별을 그대로 두면 용사 파티가 별 이야기를 한다', () => {
  expect(Object.keys(TALK.star).sort()).toEqual(['hero', 'mage', 'priest', 'rogue']);
});

// ── 저장 ──
test('별, 호박집, 이어지는 일, 더 많은 슬라임을 저장하고 연다. 그것들이 없는 예전 저장도 열린다', () => {
  const w = world(3, 10);
  w.farm.beds = [{ crop: 'carrot', ripe: w.t + DAY, seed: 'carrot' }, null, null];
  Object.assign(w.ev, { star: { c: 'stone', t: w.t - 60 }, pump: 2, then: [{ k: 'note', at: w.t + DAY, who: 'fin' }] });
  w.ev.on = { k: 'slime', step: 'on', t: w.t, place: 'farm', x: 3, z: 4, bed: 0, more: true };
  w.ev.marks.push({ k: 'brew', until: w.t + DAY });
  const v = decode(encode(w))!;
  expect(v).not.toBeNull();
  expect(v.ev).toMatchObject({ star: { c: 'stone' }, pump: 2, then: [{ k: 'note', who: 'fin' }], on: { more: true } });
  const raw = JSON.parse(encode(w));
  for (const k of ['star', 'pump', 'then']) delete raw.ev[k];
  delete raw.ev.on.more;
  raw.ev.marks = [];
  expect(decode(JSON.stringify(raw))).not.toBeNull();
  const bad = JSON.parse(encode(w));
  bad.ev.then = [{ k: 'dragon', at: 1 }];
  expect(decode(JSON.stringify(bad))).toBeNull();
});
// 묻는 창의 답이 모두 보인다
test('별과 호박의 답은 셋이다', () => {
  expect(Object.keys(options(asked(world(3, 19), 'star')))).toEqual(['dig', 'keep', 'azel']);
  expect(Object.keys(options(asked(pumpkin(world()), 'pumpkin')))).toEqual(['share', 'sell', 'house']);
});
