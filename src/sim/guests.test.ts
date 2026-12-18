// 손님: 용사 파티, 떠돌이 상인, 왕국의 관리, 동업 제안
import { expect, test } from 'vitest';
import type { Npc } from '../data/folk';
import { DRAFT, type Trait } from '../data/hero';
import type { PlaceId } from '../data/places';
import { BAND, LINES, TALK } from '../data/guests';
import { decode, encode } from '../save';
import { stop } from './act';
import { blocked, choose, hint, options, title } from './den';
import { KINDS, stir, type EvK } from './event';
import { bloom, pal } from './guests';
import { tend } from './farm';
import { choices, order } from './orders';
import { alone, run, settled } from './testkit';
import { status } from './town';
import { createWorld, me, pk, placeName, type Furn, type Person, type World } from './world';

const DAY = 1440;
const put = (w: World, p: Person, place: PlaceId, x: number, z: number) => { stop(w, p); Object.assign(p, { place, x: x + 0.5, z: z + 0.5, hidden: '' }); };
const who = (w: World, id: Npc) => w.people.find((p) => p.id === id)!;
const texts = (w: World) => w.log.map((l) => l.text);
// day일 h시. 다른 일은 오지 않는다
function world(day = 2, h = 10, traits: Trait[] = ['timid', 'easy'], seed = 1): World {
  const w = createWorld(seed, { ...DRAFT, name: '나린', traits });
  Object.assign(w, { t: (day - 1) * DAY + h * 60, day, gold: 100 });
  for (const p of w.people) Object.assign(p, { food: 100, sleep: 100, social: 100 });
  w.ev.next = w.t + 99 * DAY;
  return settled(alone(w)); // 새 사람이 와서 묻는 창이 끼어들지 않게
}
// k가 벌어졌고 나는 그 곁에서 묻는 창을 보고 있다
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
// 이웃이 수습할 때까지 둔다(나는 멀리 있다)
function wait(w: World): void {
  w.ask = null;
  const m = me(w)!;
  put(w, m, 'home', 3, 3);
  m.steps.push({ k: 'stay', anim: 'idle', dur: 600, mins: true }); // 집에 머문다
  for (let n = 0; n < 3000 && w.ev.on; n++) run(w, 0.1);
  expect(w.ev.on).toBeNull();
}
const plot = (w: World, i = 0) => w.furn.filter((f) => f.kind === 'plot')[i];
const menu = (w: World, f: Furn) => choices(w, { f }).map((c) => [c.text, c.why]);
const friend = (w: World, id: Npc = 'rowen', n = 30) => { w.rel[pk('me', id)] = n; return w; };
const party = (w: World) => w.vis.filter((g) => ['hero', 'mage', 'priest', 'rogue'].includes(g.id));

test('어떤 손님이 와도 고를 수 있는 답이 하나는 있다', () => {
  const w = world(20, 18);
  Object.assign(w, { gold: 0 });
  w.farm.odd = 'gold';
  w.town.stage = 2;
  for (const k of ['band', 'peddler', 'clerk', 'deal'] as const) {
    friend(w);
    w.ev.on = { k, step: 'on', t: w.t, ...KINDS[k]!.spot(w)! };
    w.ask = 'event';
    expect(Object.keys(options(w)).some((c) => !blocked(w, c as never)), k).toBe(true);
  }
});
test('글은 두 벌 이상이고, 말풍선은 14자를 넘지 않는다', () => {
  for (const [k, s] of Object.entries(LINES)) {
    expect(s.cue.length, k).toBeGreaterThanOrEqual(2);
    expect(s.start.length, k).toBeGreaterThanOrEqual(2);
    for (const c of s.cue) expect(c.length, c).toBeLessThanOrEqual(14);
    for (const r of Object.values(s.end)) expect(r.length, k).toBeGreaterThanOrEqual(2);
  }
  for (const v of Object.values(TALK)) for (const l of Object.values(v)) { expect(l.length).toBeGreaterThanOrEqual(2); for (const s of l) expect(s.length, s).toBeLessThanOrEqual(14); }
});

// ── 사건 틀 ──
test('첫 일은 늘 반가운 일이나 엉뚱한 일이다', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const w = world(2, 10, ['timid', 'easy'], seed);
    w.ev.next = w.t;
    stir(w);
    expect(w.ev.on, `${seed}`).not.toBeNull();
    expect(KINDS[w.ev.on!.k]!.mood, `${seed}`).not.toBe('bad');
  }
});
test('사고 다음에는 반가운 일이나 엉뚱한 일이 오고, 올 것이 없으면 조용한 날이다', () => {
  const w = world(5, 10);
  Object.assign(w.ev, { next: w.t, bad: true });
  stir(w);
  expect(KINDS[w.ev.on!.k]!.mood).not.toBe('bad');
  const v = world(5, 10);
  Object.assign(v.ev, { next: v.t, bad: true, last: { peddler: v.t - DAY, band: v.t - DAY, deal: v.t - DAY } });
  stir(v);
  expect(v.ev.on).toBeNull();
  expect(v.ev.next).toBeGreaterThan(v.t);
});
test('용사 파티는 저녁(17~20시)에만 온다. 저녁에 올 것이 없으면 다음 날 아침을 기다린다', () => {
  const w = world(3, 12);
  Object.assign(w.ev, { next: w.t, last: { peddler: w.t - DAY, deal: w.t - DAY } });
  stir(w);
  expect(w.ev.on).toBeNull(); // 낮에는 올 것이 없어 조용한 날
  const v = world(3, 18);
  Object.assign(v.ev, { next: v.t, last: { peddler: v.t - DAY, deal: v.t - DAY, band: v.t - DAY } });
  stir(v);
  expect([v.ev.on, v.ev.next]).toEqual([null, v.t]); // 기다린다
  delete v.ev.last.band;
  stir(v);
  expect(v.ev.on?.k).toBe('band');
  expect(v.ev.on?.place).toBe('tavern');
});

// ── 용사 파티 ──
test('용사 파티: 넷이 어귀에서 걸어 들어와 주점에 앉고, 세 가지를 묻는다', () => {
  const w = world(3, 17);
  w.ev.next = w.t;
  w.ev.last = { peddler: w.t, deal: w.t };
  for (let n = 0; n < 60 && w.ev.on?.step !== 'on'; n++) { w.t += 1; stir(w); }
  expect(w.ev.on?.k).toBe('band');
  expect(party(w).map((g) => [g.id, g.place])).toEqual([['hero', 'village'], ['mage', 'village'], ['priest', 'village'], ['rogue', 'village']]);
  for (let n = 0; n < 3000 && party(w).some((g) => g.anim !== 'sit'); n++) run(w, 0.1);
  expect(party(w).every((g) => g.place === 'tavern' && g.anim === 'sit')).toBe(true);
  put(w, me(w)!, 'tavern', Math.floor(w.ev.on!.x), Math.floor(w.ev.on!.z));
  run(w, 0.1);
  expect(w.ask).toBe('event');
  expect(title(w)).toEqual(['용사 파티가 주점에 왔어요.', '마왕을 무찌르러 간대요. 지도를 거꾸로 들고 있어요.']);
  expect(options(w)).toEqual({ listen: '이야기를 듣는다', treat: '밥을 산다', follow: '따라가겠다고 한다' });
  expect(hint(w, 'treat' as never)).toBe('은화 16닢이 들어요. 다음에 올 때 기억해요.');
  w.gold = 10;
  expect(blocked(w, 'treat' as never)).toBe('은화가 모자라요.');
});
test('용사 파티: 이야기를 들으면 경험치가 오르고, 밥을 사면 16닢이 들고 기억한다', () => {
  const w = asked(world(3, 18), 'band');
  const xp = w.xp;
  settle(w, 'listen');
  expect(w.xp).toBe(xp + 40);
  expect(w.ev.hero).toEqual({ n: 1, fed: 0 });
  const v = asked(world(3, 18), 'band');
  settle(v, 'treat');
  expect(v.gold).toBe(100 - 16);
  expect(v.ev.hero).toEqual({ n: 1, fed: 1 });
  expect(LINES.band.end.treat1).toContain(v.log[0].text);
  const f = asked(world(3, 18), 'band');
  settle(f, 'follow');
  expect(LINES.band.end.follow1).toContain(f.log[0].text);
});
test('용사 파티: 두 번째는 열쇠 이야기, 세 번째는 앞의 두 번에 따라 갈린다', () => {
  const w = world(20, 18);
  w.ev.hero = { n: 1, fed: 0 };
  asked(w, 'band');
  expect(title(w)[1]).toBe('마왕성 열쇠가 없어서 돌아가는 길이래요. 넷 사이가 서먹해요.');
  // 밥을 두 번 샀으면 마왕과 친구가 되고 기념품을 준다
  const a = world(20, 18);
  a.ev.hero = { n: 2, fed: 2 };
  asked(a, 'band');
  settle(a, 'listen');
  expect(texts(a)).toContain(BAND.friend);
  expect(texts(a)).toContain(BAND.gift);
  expect(a.home.bag.chalice).toBe(1);
  // 한 번도 안 샀으면 무찔렀다. 기념품은 없다
  const b = world(20, 18);
  b.ev.hero = { n: 2, fed: 0 };
  asked(b, 'band');
  wait(b);
  expect(texts(b)).toContain(BAND.slew);
  expect(b.home.bag.chalice).toBeUndefined();
  expect(b.ev.hero).toEqual({ n: 3, fed: 0 });
  expect(KINDS.band!.weight(b)).toBe(0); // 한 판에 세 번
});
test('용사 파티: 여관이 없으면 22시에 떠나고, 있으면 여관에서 자고 아침에 떠난다', () => {
  const w = asked(world(3, 18), 'band');
  settle(w, 'listen');
  for (let n = 0; n < 4000 && w.t < 2 * DAY + 23 * 60; n++) run(w, 1);
  for (let n = 0; n < 3000 && w.vis.length; n++) run(w, 0.1);
  expect(w.vis).toEqual([]);
  expect(w.t).toBeLessThan(3 * DAY + 6 * 60);
  const v = world(3, 18);
  Object.assign(v.town, { stage: 1, due: v.day });
  v.ask = 'build';
  choose(v, 'inn');
  v.town.built[0].at -= 3 * DAY;
  run(v, 0.2);
  asked(v, 'band');
  settle(v, 'listen');
  for (let n = 0; n < 6000 && v.t < 2 * DAY + 23 * 60 + 30; n++) run(v, 1);
  expect(party(v).map((g) => [g.place, g.anim])).toEqual(Array(4).fill(['shop1', 'lay']));
  for (let n = 0; n < 20000 && v.t < 3 * DAY + 9 * 60; n++) run(v, 1);
  for (let n = 0; n < 3000 && v.vis.length; n++) run(v, 0.1);
  expect(v.vis).toEqual([]);
});

// ── 떠돌이 상인 ──
test('상인: 광장에 서서 수상한 씨앗을 판다. 사면 20닢이 들고 씨앗 하나를 든다', () => {
  const w = asked(world(), 'peddler', { seed: 'gold' });
  expect(w.ev.on!.place).toBe('village');
  expect(w.vis.map((g) => g.id)).toEqual(['merchant']);
  expect(title(w)).toEqual(['떠돌이 상인이 왔어요.', '수상한 씨앗을 팔고 있어요.']);
  expect(options(w)).toEqual({ buy: '씨앗을 산다', haggle: '값을 깎는다', probe: '정체를 캐묻는다' });
  expect(hint(w, 'haggle' as never)).toBe('매력이 있으면 쉬워요. 안 되면 상인이 떠나요.');
  expect(hint(w, 'probe' as never)).toBe('지혜로우면 쉬워요. 무슨 씨앗인지 알 수 있어요.');
  settle(w, 'buy');
  expect([w.gold, w.farm.odd]).toEqual([80, 'gold']);
  const v = asked(world(), 'peddler', { seed: 'weed' });
  v.farm.odd = 'glow';
  expect(blocked(v, 'buy' as never)).toBe('수상한 씨앗이 벌써 있어요.');
  expect(KINDS.peddler!.weight(v)).toBe(0); // 들고 있으면 안 온다
  v.farm.odd = undefined;
  v.gold = 5;
  expect(blocked(v, 'buy' as never)).toBe('은화가 모자라요.');
  expect(blocked(v, 'probe' as never)).toBeNull(); // 캐묻기는 언제든 된다
});
test('상인: 깎으면 10닢이거나 토라져 떠나고, 캐물으면 잡초는 안 산다', () => {
  const seen = new Set<string>();
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const w = asked(world(2, 10, ['timid', 'easy'], seed), 'peddler', { seed: 'glow' });
    settle(w, 'haggle');
    if (w.farm.odd) { expect(w.gold).toBe(90); seen.add('cheap'); } else { expect(w.gold).toBe(100); seen.add('sulk'); }
    const v = asked(world(2, 10, ['timid', 'easy'], seed), 'peddler', { seed: 'weed' });
    v.up = { wis: 20 }; // 반드시는 아니지만 거의 된다
    settle(v, 'probe');
    expect(v.farm.odd).toBeUndefined();
    expect(v.gold).toBe(100);
    if (LINES.peddler.end.weed.includes(v.log[0].text)) seen.add('weed');
    const g = asked(world(2, 10, ['timid', 'easy'], seed), 'peddler', { seed: 'gold' });
    g.up = { wis: 20 };
    settle(g, 'probe');
    if (g.farm.odd) { expect(g.gold).toBe(80); seen.add('good'); }
  }
  expect([...seen].sort()).toEqual(['cheap', 'good', 'sulk', 'weed']);
});
test('수상한 씨앗: 빈 뙈기에 심으면 사흘 뒤 정체가 드러난다', () => {
  const w = world();
  w.farm.odd = 'gold';
  put(w, me(w)!, 'farm', 2, 2);
  expect(menu(w, plot(w))).toContainEqual(['수상한 씨앗 심기', null]);
  const f = plot(w);
  w.farm.beds[0] = { crop: 'gold', ripe: w.t + 3 * DAY, seed: null };
  delete w.farm.odd;
  expect(menu(w, f)).toEqual([['거두기', '사흘 뒤면 다 자라요.']]);
  w.t += 3 * DAY;
  expect(menu(w, f).map(([t]) => t)).toEqual(['황금 당근 거두기']);
  w.farm.beds[0] = { crop: 'glow', ripe: w.t, seed: null };
  expect(menu(w, f).map(([t]) => t)).toEqual(['빛나는 꽃 뽑기']);
  w.farm.beds[0] = { crop: 'weed', ripe: w.t, seed: null };
  expect(menu(w, f).map(([t]) => t)).toEqual(['잡초 뽑기']);
});
test('수상한 씨앗: 심고, 황금 당근은 거두면 90닢, 잡초는 아무것도 안 나온다', () => {
  const w = world();
  w.farm.odd = 'gold';
  const m = me(w)!;
  put(w, m, 'farm', 2, 2);
  expect(order(w, { k: 'farm', f: plot(w).id, d: 'odd' })).toBeNull();
  for (let n = 0; n < 2000 && w.orders.length; n++) run(w, 0.5);
  expect(w.farm.beds[0]).toMatchObject({ crop: 'gold', seed: null });
  expect(w.farm.beds[0]!.ripe).toBeGreaterThanOrEqual(w.t + 3 * DAY - 120);
  expect(w.farm.odd).toBeUndefined();
  w.farm.beds[0]!.ripe = w.t;
  const gold = w.gold;
  expect(order(w, { k: 'farm', f: plot(w).id, d: 'reap' })).toBeNull();
  for (let n = 0; n < 2000 && w.orders.length; n++) run(w, 0.5);
  expect(w.gold).toBe(gold + 90);
  expect(w.farm.beds[0]!.crop).toBeNull();
  w.farm.beds[0] = { crop: 'weed', ripe: w.t, seed: null };
  expect(order(w, { k: 'farm', f: plot(w).id, d: 'reap' })).toBeNull();
  for (let n = 0; n < 2000 && w.orders.length; n++) run(w, 0.5);
  expect([w.gold, w.farm.beds[0]!.crop]).toEqual([gold + 90, null]);
  expect(w.log[0].text).toBe('잡초를 뽑았다.');
});
test('빛나는 꽃: 놔두면 하는 밭일은 꽃을 뽑지 않고, 저녁에 이웃들이 구경 온다', () => {
  const w = world(4, 10);
  w.farm.beds[0] = { crop: 'glow', ripe: w.t - 60, seed: null };
  const m = me(w)!;
  put(w, m, 'farm', 2, 2);
  expect(tend(w, m)).toEqual([]);
  w.t = 3 * DAY + 19 * 60;
  const n = w.people.filter((p) => p.id !== 'me' && bloom(w, p).length).length;
  expect(n).toBeGreaterThan(0);
  w.farm.beds[0] = null;
  expect(w.people.filter((p) => p.id !== 'me' && bloom(w, p).length).length).toBe(0);
});

// ── 왕국의 관리 ──
test('관리: 큰 마을이 되어야 오고, 있었던 일에서 이름 셋을 내놓는다', () => {
  const w = world(10, 10);
  expect(KINDS.clerk!.weight(w)).toBe(0);
  w.town.stage = 2;
  expect(KINDS.clerk!.weight(w)).toBeGreaterThanOrEqual(50);
  w.farm.beds = [{ crop: null, ripe: 0, seed: null }, { crop: null, ripe: 0, seed: null }, { crop: null, ripe: 0, seed: null }];
  w.ev.last.fire = w.t - 3 * DAY;
  asked(w, 'clerk');
  expect(w.vis.map((g) => g.id)).toEqual(['clerk']);
  expect(title(w)).toEqual(['왕국의 관리가 장부를 들고 왔어요.', '마을 이름을 무엇으로 적을지 물어요.']);
  expect(options(w)).toEqual({ a: '너른들', b: '그을음골', c: '햇살골' });
  expect(hint(w, 'b' as never)).toBe('불이 났던 일을 잊지 말자고요.');
  settle(w, 'b');
  expect(w.ev.name).toBe('그을음골');
  expect(texts(w)).toContain('왕국의 장부에 우리 마을이 올랐다.');
  expect(placeName(w, 'village')).toBe('그을음골');
  expect(status(w).name).toBe('그을음골 · 큰 마을');
  expect(KINDS.clerk!.weight(w)).toBe(0);
});
test('관리: 안 가면 이웃들이 첫째 이름으로 정한다', () => {
  const w = world(10, 10);
  w.town.stage = 2;
  asked(w, 'clerk');
  expect(options(w)).toEqual({ a: '햇살골', b: '도토리골', c: '바람골' });
  wait(w);
  expect(w.ev.name).toBe('햇살골');
  expect(texts(w)).toContain('왕국의 장부에 우리 마을이 올랐다.');
});

// ── 동업 제안 ──
test('동업: 친구가 있어야 오고, 그 사람이 밭에서 기다린다', () => {
  const w = world(4, 10);
  for (const k of Object.keys(w.rel)) if (k.includes('me')) w.rel[k] = 0;
  expect(KINDS.deal!.weight(w)).toBe(0);
  friend(w, 'miren');
  expect(KINDS.deal!.weight(w)).toBeGreaterThan(0);
  asked(w, 'deal');
  expect(w.ev.on).toMatchObject({ place: 'farm', who: 'miren' });
  expect(title(w)).toEqual(['미렌이 같이 밭을 하자고 해요.', '이레 동안 함께 돌보면 하루 일찍 자라고 두 배로 거둬요.']);
  expect(options(w)).toEqual({ half: '반씩 나눈다', more: '내가 더 갖는다', no: '사양한다' });
  w.ask = null;
  const m = me(w)!;
  put(w, m, 'home', 3, 3);
  m.steps.push({ k: 'stay', anim: 'idle', dur: 600, mins: true }); // 나는 집에 있다
  let saw = false;
  for (let n = 0; n < 2000 && !saw; n++) { run(w, 0.1); const p = who(w, 'miren'); saw = p.place === 'farm' && Math.hypot(p.x - w.ev.on!.x, p.z - w.ev.on!.z) < 4; }
  expect(saw).toBe(true);
});
test('동업: 반씩이면 판 값의 반을, 더 가지면 넷에 하나를 주고 사이가 떨어진다. 사양하면 그대로다', () => {
  const after: number[] = [];
  for (const [c, cut] of [['half', 0.5], ['more', 0.25]] as const) {
    const w = asked(friend(world(4, 10)), 'deal');
    settle(w, c);
    expect(pal(w)).toEqual({ id: 'rowen', until: expect.any(Number), cut });
    expect(w.ev.pal!.until - w.t).toBeGreaterThan(7 * DAY - 60);
    after.push(w.rel[pk('me', 'rowen')]);
  }
  expect(after[0] - after[1]).toBeCloseTo(2, 0); // 4인데 느긋한 나는 반만 서운해한다
  const v = asked(friend(world(4, 10)), 'deal');
  settle(v, 'no');
  expect(pal(v)).toBeNull();
});
test('동업: 하루 일찍 자라고, 두 배로 거두고, 팔면 몫을 나눈다', () => {
  const w = asked(friend(world(4, 10)), 'deal');
  settle(w, 'half');
  const m = me(w)!;
  put(w, m, 'farm', 2, 2);
  expect(order(w, { k: 'farm', f: plot(w).id, d: 'carrot' })).toBeNull();
  for (let n = 0; n < 2000 && w.orders.length; n++) run(w, 0.5);
  expect(w.farm.beds[0]!.ripe - w.t).toBeLessThanOrEqual(DAY);
  w.farm.beds[0]!.ripe = w.t;
  expect(order(w, { k: 'farm', f: plot(w).id, d: 'reap' })).toBeNull();
  for (let n = 0; n < 2000 && w.orders.length; n++) run(w, 0.5);
  expect(w.farm.bag.carrot).toBe(2);
  put(w, m, 'village', 20, 18);
  const stall = w.furn.find((f) => f.kind === 'stall')!;
  const [gold, r] = [w.gold, w.rel[pk('me', 'rowen')]];
  expect(order(w, { k: 'sell', f: stall.id })).toBeNull();
  for (let n = 0; n < 2000 && w.orders.length; n++) run(w, 0.5);
  expect(w.gold).toBe(gold + 20);
  expect(w.rel[pk('me', 'rowen')]).toBeGreaterThan(r);
  expect(texts(w)).toContain('로웬에게 몫으로 20닢을 나눠 주었다.');
});
test('동업: 그 사람이 낮에 다 자란 뙈기를 거두고 다시 심는다', () => {
  const w = asked(friend(world(4, 9)), 'deal');
  settle(w, 'half');
  put(w, me(w)!, 'home', 3, 3);
  w.farm.beds[0] = { crop: 'carrot', ripe: w.t, seed: 'carrot' };
  let done = false;
  for (let n = 0; n < 20000 && !done; n++) { run(w, 0.5); done = w.farm.bag.carrot === 2; }
  expect(done).toBe(true);
  expect(w.farm.beds[0]!.crop).toBe('carrot');
});
test('동업: 이레가 끝나면 일지에 적고, 같은 사람이 다시 하자고 한다', () => {
  const w = asked(friend(world(4, 10)), 'deal');
  settle(w, 'half');
  w.t = w.ev.pal!.until + 1;
  w.day = Math.floor(w.t / DAY) + 1;
  run(w, 0.2);
  expect(pal(w)).toBeNull();
  expect(texts(w)).toContain('로웬과 함께한 동업 이레가 끝났다.');
  friend(w, 'miren', 60);
  expect(KINDS.deal!.weight(w)).toBeGreaterThanOrEqual(50);
  expect(KINDS.deal!.spot(w)).toMatchObject({ who: 'rowen' });
});

// ── 저장 ──
test('손님이 와 있을 때 저장해도 이어지고, 손님은 그 자리에 다시 선다', () => {
  const w = asked(world(3, 18), 'band');
  w.ev.hero = { n: 1, fed: 1 };
  w.ev.pal = { id: 'rowen', until: w.t + DAY, cut: 0.5 };
  w.ev.name = '너른들';
  w.farm.odd = 'glow';
  w.farm.beds[0] = { crop: 'gold', ripe: w.t + DAY, seed: null };
  const v = decode(encode(w))!;
  expect(v).not.toBeNull();
  expect([v.ev.hero, v.ev.pal, v.ev.name, v.farm.odd, v.farm.beds[0]]).toEqual([w.ev.hero, w.ev.pal, w.ev.name, w.farm.odd, w.farm.beds[0]]);
  expect(v.vis).toEqual([]);
  run(v, 0.1);
  expect(party(v).map((g) => g.place)).toEqual(Array(4).fill('tavern'));
});
test('손님이 없던 때의 저장도 열린다', () => {
  const w = world(3, 12);
  const d = JSON.parse(encode(w));
  delete d.ev.hero; delete d.ev.name; delete d.ev.pal; delete d.farm.odd;
  const v = decode(JSON.stringify(d))!;
  expect(v).not.toBeNull();
  expect([v.ev.hero, v.ev.name, pal(v)]).toEqual([undefined, undefined, null]);
});
