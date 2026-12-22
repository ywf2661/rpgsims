// 사고 넷: 주점에 술이 떨어졌다, 슬라임이 밭을 먹는다, 불이 났다, 곳간이 털렸다
import { expect, test } from 'vitest';
import type { Npc } from '../data/folk';
import { DRAFT, type Trait } from '../data/hero';
import type { PlaceId } from '../data/places';
import { SAY } from '../data/events';
import { stop } from './act';
import { blocked, choose, hint, options, title } from './den';
import { KINDS, marked, type EvK } from './event';
import { evening } from './mishap';
import { run, watch } from './testkit';
import { choreWhy, tend } from './farm';
import { choices, order } from './orders';
import { label, raise, shop } from './town';
import { createWorld, hour, me, pk, rel, type Person, type World } from './world';

const put = (w: World, p: Person, place: PlaceId, x: number, z: number) => { stop(w, p); Object.assign(p, { place, x: x + 0.5, z: z + 0.5, hidden: '' }); };
const who = (w: World, id: Npc) => w.people.find((p) => p.id === id)!;
// 둘째 날 10시. k가 벌어졌고 나는 그 곁에서 묻는 창을 보고 있다
function asked(k: EvK, traits: Trait[] = ['timid', 'easy'], seed = 1, setup?: (w: World) => void, who?: Npc | 'drifter'): World {
  const w = createWorld(seed, { ...DRAFT, name: '나린', traits });
  Object.assign(w, { t: 1440 + 600, day: 2, gold: 100 });
  for (const p of w.people) Object.assign(p, { food: 100, sleep: 100, social: 100 });
  setup?.(w);
  w.ev.next = w.t + 9999;
  const spot = KINDS[k]!.spot(w)!;
  w.ev.on = { k, step: 'on', t: w.t, ...spot, ...(who ? { who } : {}) };
  put(w, me(w)!, spot.place, Math.floor(spot.x), Math.floor(spot.z));
  run(w, 0.1);
  expect(w.ask).toBe('event');
  return w;
}
// 고르고 수습이 끝날 때까지
function settle(w: World, c: string): void {
  expect(blocked(w, c as never)).toBeNull();
  expect(choose(w, c as never)).toBe(true);
  for (let n = 0; n < 400 && w.ev.on; n++) run(w, 0.1);
  expect(w.ev.on).toBeNull();
}
// 저녁 7시 주점에 있는 사람이 하는 몸짓
function tonight(w: World, id: Npc = 'rowen'): string {
  w.t = (w.day - 1) * 1440 + 19 * 60;
  const p = who(w, id);
  put(w, p, 'tavern', 8, 6);
  const [want] = evening(w, p);
  if (!want) return '';
  want[2]();
  for (let n = 0; n < 200 && p.anim !== 'idle' && p.steps.length && p.steps[0].k === 'walk'; n++) run(w, 0.1);
  run(w, 0.2);
  return p.anim;
}

test('말풍선과 글은 두 벌 이상이고, 말풍선은 14자를 넘지 않는다', () => {
  for (const [k, s] of Object.entries(SAY)) {
    expect(s.cue.length, k).toBeGreaterThanOrEqual(2);
    expect(s.start.length, k).toBeGreaterThanOrEqual(2);
    for (const c of s.cue) expect(c.length, c).toBeLessThanOrEqual(14);
    for (const r of Object.values(s.end)) expect(r.length, k).toBeGreaterThanOrEqual(2);
  }
});

// ── 주점에 술이 떨어졌다 ──
test('술: 주점의 술통 앞에서 벌어지고, 세 답을 묻는다. 밀이 없으면 담그기가 막힌다', () => {
  const w = asked('dry');
  expect(w.ev.on!.place).toBe('tavern');
  expect(title(w)).toEqual(['주점에 술이 떨어졌어요.', '오늘 저녁에 마실 술이 없대요.']);
  expect(options(w)).toEqual({ fetch: '이웃 마을에서 사 온다', brew: '밀로 직접 담근다', tea: '차를 마시자고 한다' });
  expect(blocked(w, 'brew' as never)).toBe('거둔 밀이 없어요.');
  expect(hint(w, 'tea' as never)).toBe('매력이 있으면 쉬워요.');
  w.gold = 5;
  expect(blocked(w, 'fetch' as never)).toBe('은화가 모자라요.');
  w.farm.bag.wheat = 2;
  expect(blocked(w, 'brew' as never)).toBeNull();
});
test('술: 사 오면 은화 20닢이 들고 네 시간이 지나며, 저녁에 다들 앉아 웃는다', () => {
  const w = asked('dry');
  const [gold, t] = [w.gold, w.t];
  settle(w, 'fetch');
  expect(w.gold).toBe(gold - 20);
  expect(w.t - t).toBeGreaterThanOrEqual(240);
  expect(SAY.dry.end.fetch).toContain(w.log[0].text);
  expect(marked(w, 'tavern', (m) => m.v === 'tasty')).toBe(true);
  expect(tonight(w)).toBe('talk');
});
test('술: 밀로 담그면 밀이 하나 줄고, 그날 운에 따라 맛있거나 이상하다', () => {
  const got = new Set<string>();
  for (let s = 1; s <= 12; s++) {
    const w = asked('dry', undefined, s, (v) => { v.farm.bag.wheat = 2; });
    settle(w, 'brew');
    expect(w.farm.bag.wheat).toBe(1);
    const v = w.ev.marks.find((m) => m.k === 'tavern')!.v!;
    got.add(v);
    expect(SAY.dry.end[v === 'tasty' ? 'tasty' : 'odd']).toContain(w.log[0].text);
    expect(v === 'tasty' ? ['talk'] : ['kata', 'lay']).toContain(tonight(w));
  }
  expect(got).toEqual(new Set(['tasty', 'odd']));
});
test('술: 차를 마시자고 하면 매력에 따라 조용히 마시거나 투덜거린다. 이웃이 수습해도 투덜거린다', () => {
  const got = new Set<string>();
  for (let s = 1; s <= 12; s++) {
    const w = asked('dry', undefined, s);
    settle(w, 'tea');
    const v = w.ev.marks.find((m) => m.k === 'tavern')!.v!;
    got.add(v);
    expect(SAY.dry.end[v === 'tea' ? 'tea' : 'sulk']).toContain(w.log[0].text);
    expect(tonight(w)).toBe(v === 'tea' ? 'sit' : 'fold');
  }
  expect(got).toEqual(new Set(['tea', 'sour']));
  const w = asked('dry');
  w.ask = null;
  w.t += 181;
  run(w, 0.1);
  expect(SAY.dry.end.auto).toContain(w.log[0].text);
  expect(marked(w, 'tavern', (m) => m.v === 'sour')).toBe(true);
  expect(tonight(w)).toBe('fold');
  w.t = (w.day - 1) * 1440 + 23 * 60; // 밤이 깊으면 흔적이 사라진다
  run(w, 0.1);
  expect(evening(w, who(w, 'rowen'))).toEqual([]);
  expect(hour(w)).toBeGreaterThanOrEqual(22);
});
test('낌새: 곁에 있는 마을 사람이 한마디 하고, 벌어지면 일지에 적힌다', () => {
  const w = createWorld(3, { ...DRAFT, name: '나린', traits: ['timid', 'easy'] });
  Object.assign(w, { t: 1440 + 600, day: 2 });
  w.ev.next = w.t;
  const m = me(w)!;
  put(w, m, 'village', 10, 12);
  put(w, who(w, 'fin'), 'village', 11, 12);
  run(w, 0.1);
  expect(w.ev.on!.step).toBe('hint');
  const say = KINDS[w.ev.on!.k]!.say; // 첫 일은 손님이다
  expect(say.cue).toContain(who(w, 'fin').say);
  for (let n = 0; n < 200 && w.ev.on!.step === 'hint'; n++) run(w, 0.1);
  expect(say.start).toContain(w.log[0].text);
});

// ── 슬라임이 밭을 먹는다 ──
// 당근이 자라는 뙈기 하나와 빈 뙈기 하나
const fields = (w: World) => { w.farm.beds = [{ crop: 'carrot', ripe: w.t + 2000, seed: 'carrot' }, { crop: null, ripe: 0, seed: null }, null]; };
const plot = (w: World) => w.furn.filter((f) => f.kind === 'plot')[0];
test('슬라임: 일군 뙈기 둘에 자라는 것이 있어야 벌어지고, 자라는 뙈기 앞에서 묻는다', () => {
  const w = createWorld(1, { ...DRAFT, name: '나린' });
  expect(KINDS.slime!.weight(w)).toBe(0);
  w.farm.beds = [{ crop: null, ripe: 0, seed: null }, { crop: null, ripe: 0, seed: null }, null];
  expect(KINDS.slime!.weight(w)).toBe(0);
  fields(w);
  expect(KINDS.slime!.weight(w)).toBe(1);
  const v = asked('slime', undefined, 1, fields);
  expect(v.ev.on).toMatchObject({ place: 'farm', bed: 0 });
  expect(title(v)).toEqual(['슬라임이 밭을 먹고 있어요.', '당근 밭이 위험해요.']);
  expect(options(v)).toEqual({ chase: '직접 쫓아낸다', lure: '거둔 것으로 꾀어낸다', call: '친구를 불러 함께 쫓는다' });
  expect(blocked(v, 'lure' as never)).toBe('거둔 것이 없어요.');
  expect(blocked(v, 'call' as never)).toBe('친구가 없어요.');
  v.rel[pk('me', 'fin')] = 30;
  v.gold = 5;
  expect(blocked(v, 'call' as never)).toBe('은화가 모자라요.');
  v.hero!.stats.dex = 6;
  expect(hint(v, 'chase' as never)).toBe('민첩하면 쉬워요.');
  expect(hint(v, 'call' as never)).toBe('핀이 도와줘요. 저녁값 8닢이 들어요.');
});
test('슬라임: 쫓다가 놓치면 그 뙈기의 작물을 잃고 이틀 동안 못 심는다', () => {
  const got = new Set<boolean>();
  for (let s = 1; s <= 12; s++) {
    const w = asked('slime', undefined, s, fields);
    settle(w, 'chase');
    const kept = !!w.farm.beds[0]!.crop;
    got.add(kept);
    expect(SAY.slime.end[kept ? 'chase' : 'lost']).toContain(w.log[0].text);
    if (kept) continue;
    expect(marked(w, 'dug', (m) => m.bed === 0)).toBe(true);
    expect(choreWhy(w, plot(w), 'wheat')).toBe('슬라임이 파헤쳐서 이틀 동안 못 심어요.');
    w.t += 2 * 1440;
    expect(choreWhy(w, plot(w), 'wheat')).toBeNull();
  }
  expect(got).toEqual(new Set([true, false]));
});
test('슬라임: 거둔 것으로 꾀어내면 하나가 줄고, 친구를 부르면 8닢으로 저녁을 사고 사이가 오른다', () => {
  const w = asked('slime', undefined, 1, (v) => { fields(v); v.farm.bag.pumpkin = 2; });
  settle(w, 'lure');
  expect(w.farm.bag.pumpkin).toBe(1);
  expect(w.farm.beds[0]!.crop).toBe('carrot');
  expect(SAY.slime.end.lure).toContain(w.log[0].text);
  const v = asked('slime', undefined, 1, (x) => { fields(x); x.rel[pk('me', 'fin')] = 30; });
  const gold = v.gold;
  settle(v, 'call');
  expect(v.gold).toBe(gold - 8);
  expect(rel(v, 'me', 'fin')).toBeGreaterThanOrEqual(35.9);
  expect(v.farm.beds[0]!.crop).toBe('carrot');
  expect(SAY.slime.end.call.map((s) => s.replace('{A}', '핀'))).toContain(v.log.find((l) => l.text.includes('핀'))!.text);
});
test('슬라임: 이웃이 수습하면 그 뙈기의 작물을 잃는다. 놔두는 밭일도 파헤친 뙈기는 건너뛴다', () => {
  const w = asked('slime', undefined, 1, fields);
  w.ask = null;
  w.t += 181;
  run(w, 0.1);
  expect(SAY.slime.end.auto).toContain(w.log[0].text);
  expect(w.farm.beds[0]!.crop).toBeNull();
  expect(marked(w, 'dug', (m) => m.bed === 0)).toBe(true);
  expect(tend(w, me(w)!).length).toBe(0);
});

// ── 불이 났다 ──
const bakery = (w: World) => { Object.assign(w.town, { stage: 1, built: [{ k: 'bakery', at: 0, open: true }] }); raise(w); };
const house = (w: World) => w.furn.find((f) => f.kind === 'house')!;
const burnt = (w: World) => w.ev.marks.find((m) => m.k === 'burnt');
// 그을린 날 수: 오늘부터 며칠째 아침 8시에 다 고치나
const days = (w: World) => (burnt(w)!.until - 480) / 1440 - (w.day - 1);
test('불: 문을 연 새 건물이 있어야 벌어지고, 빵집이나 대장간이면 잘 난다', () => {
  const w = createWorld(1, { ...DRAFT, name: '나린' });
  expect(KINDS.fire!.weight(w)).toBe(0);
  Object.assign(w.town, { stage: 1, built: [{ k: 'inn', at: 0, open: false }] });
  expect(KINDS.fire!.weight(w)).toBe(0);
  w.town.built[0].open = true;
  expect(KINDS.fire!.weight(w)).toBe(1);
  w.town.built[0].k = 'smithy';
  expect(KINDS.fire!.weight(w)).toBe(2);
  const v = asked('fire', undefined, 1, bakery);
  expect(v.ev.on).toMatchObject({ place: 'village', lot: 0 });
  expect(title(v)).toEqual(['빵집에 불이 났어요!', '로웬이 안에서 일하고 있었대요.']);
  expect(options(v)).toEqual({ water: '물을 나른다', save: '사람부터 구한다', hire: '은화로 일손을 산다' });
  expect(hint(v, 'water' as never)).toBe('체력이 좋으면 쉬워요. 곁에 친구가 있으면 더 쉬워요.');
  v.gold = 20;
  expect(blocked(v, 'hire' as never)).toBe('은화가 모자라요.');
});
test('불: 물 나르기가 되거나 일손을 사면 이틀, 물 나르기가 안 되거나 사람부터 구하면 사흘, 이웃이 수습하면 나흘 그을린다', () => {
  const got = new Set<number>();
  for (let s = 1; s <= 12; s++) {
    const w = asked('fire', undefined, s, bakery);
    settle(w, 'water');
    got.add(days(w));
    expect(w.log.some((l) => SAY.fire.end[days(w) === 2 ? 'water' : 'soaked'].includes(l.text))).toBe(true);
  }
  expect(got).toEqual(new Set([2, 3]));
  const a = asked('fire', undefined, 1, bakery);
  const gold = a.gold;
  settle(a, 'hire');
  expect([days(a), a.gold]).toEqual([2, gold - 30]);
  const b = asked('fire', undefined, 1, bakery);
  const r = rel(b, 'me', 'rowen');
  settle(b, 'save');
  expect(days(b)).toBe(3);
  expect(rel(b, 'me', 'rowen')).toBeGreaterThanOrEqual(r + 14.9);
  const c = asked('fire', undefined, 1, bakery);
  c.ask = null;
  c.t += 181;
  run(c, 0.1);
  expect(days(c)).toBe(4);
  expect(SAY.fire.end.auto).toContain(c.log[0].text);
});
test('불: 그을린 동안 좋은 점이 없고 메뉴에 이유가 보인다. 다 고친 날 저녁에 이웃들이 주점에 모인다', () => {
  const w = asked('fire', undefined, 1, bakery);
  settle(w, 'hire');
  expect(shop(w, 'bakery')).toBe(false);
  expect(label(w, house(w))).toEqual(['빵집', '그을려서 쓸 수 없어요.']);
  w.farm.bag.wheat = 3;
  const menu = choices(w, { exit: 'shop1' }); // 가게 안에 들어갈 수 없다
  expect(menu.map((c) => c.why)).toEqual(['그을려서 들어갈 수 없어요.']);
  w.t = burnt(w)!.until;
  run(w, 0.1);
  expect(shop(w, 'bakery')).toBe(true);
  expect(w.log.some((l) => SAY.fire.end.mend.map((s) => s.replace('{B}', '빵집을')).includes(l.text))).toBe(true);
  expect(marked(w, 'tavern', (m) => m.v === 'mend')).toBe(true);
  w.t = (w.day - 1) * 1440 + 18.5 * 60;
  const p = who(w, 'dorga');
  put(w, p, 'village', 12, 12);
  const [want] = evening(w, p);
  expect(want).toBeDefined();
  want[2]();
  for (let n = 0; n < 300 && p.place !== 'tavern'; n++) run(w, 0.1);
  expect(p.place).toBe('tavern');
  expect(tonight(w, 'dorga')).toBe('talk');
});

// ── 곳간이 털렸다 ──
const busy = (w: World) => { w.town.stage = 1; w.town.good = 60; };
const robbed = (seed: number, thief?: Npc | 'drifter', more?: (w: World) => void) => asked('theft', ['timid', 'kind'], seed, (w) => { busy(w); more?.(w); }, thief);
test('도둑: 북적이는 마을부터 벌어지고, 여관이 있으면 잘 난다. 벌어질 때 살림이 8 준다', () => {
  const w = createWorld(1, { ...DRAFT, name: '나린' });
  expect(KINDS.theft!.weight(w)).toBe(0);
  w.town.stage = 1;
  expect(KINDS.theft!.weight(w)).toBe(1);
  w.town.built = [{ k: 'inn', at: 0, open: true }];
  expect(KINDS.theft!.weight(w)).toBe(2);
  const v = createWorld(2, { ...DRAFT, name: '나린', traits: ['timid', 'easy'] });
  Object.assign(v, { t: 1440 + 600, day: 2 });
  busy(v);
  v.ev.next = v.t + 9999;
  v.ev.on = { k: 'theft', step: 'hint', t: v.t - 20, ...KINDS.theft!.spot(v)! };
  run(v, 0.1);
  expect(v.ev.on.step).toBe('on');
  expect(v.town.good).toBe(52);
  expect(v.ev.on.who).toBeDefined();
  const r = robbed(1);
  expect(title(r)).toEqual(['곳간이 털렸어요.', '발자국이 어딘가로 이어져 있어요.']);
  expect(options(r)).toEqual({ track: '발자국을 쫓는다', guard: '밤새 곳간을 지킨다', let: '눈감아 준다' });
  expect(hint(r, 'track' as never)).toBe('지혜로우면 쉬워요.');
  me(r)!.sleep = 30;
  expect(blocked(r, 'guard' as never)).toBe('기운이 모자라요.');
});
test('도둑: 범인은 반은 떠돌이, 반은 마을 사람이고 욕심 많은 사람이 더 자주 범인이다', () => {
  const n: Record<string, number> = {};
  for (let s = 1; s <= 400; s++) {
    const w = createWorld(s, { ...DRAFT, name: '나린' });
    busy(w);
    w.ev.on = { k: 'theft', step: 'on', t: 0, ...KINDS.theft!.spot(w)! };
    KINDS.theft!.begin!(w);
    n[w.ev.on.who!] = (n[w.ev.on.who!] ?? 0) + 1;
  }
  expect(n.drifter / 400).toBeGreaterThan(0.4);
  expect(n.drifter / 400).toBeLessThan(0.6);
  expect(n.fin).toBeGreaterThan(n.sera * 1.8); // 핀은 욕심이 많다
});
test('도둑: 떠돌이를 잡으면 살림이 돌아오고, 못 잡거나 눈감아 주거나 이웃이 수습하면 안 돌아온다', () => {
  const got = new Set<boolean>();
  for (let s = 1; s <= 12; s++) {
    const w = robbed(s, 'drifter');
    const good = w.town.good;
    settle(w, 'track');
    const caught = w.log.some((l) => SAY.theft.end.drifter.includes(l.text));
    got.add(caught);
    expect(w.town.good).toBe(good + 5 + (caught ? 8 : 0));
    if (!caught) expect(w.log.some((l) => SAY.theft.end.lost.includes(l.text))).toBe(true);
  }
  expect(got).toEqual(new Set([true, false]));
  const g = robbed(1, 'drifter');
  const [good, sleep] = [g.town.good, me(g)!.sleep];
  settle(g, 'guard');
  expect(g.town.good).toBe(good + 5 + 8);
  expect(me(g)!.sleep).toBeLessThanOrEqual(sleep - 39);
  const l = robbed(1, 'drifter');
  const was = l.town.good;
  settle(l, 'let');
  expect(l.town.good).toBe(was + 5);
  expect(SAY.theft.end.let).toContain(l.log[0].text);
  const a = robbed(1, 'drifter');
  const before = a.town.good;
  a.ask = null;
  a.t += 181;
  run(a, 0.1);
  expect(a.town.good).toBe(before);
  expect(SAY.theft.end.auto).toContain(a.log[0].text);
});
test('도둑: 마을 사람을 잡으면 한 번 더 묻는다. 알리면 살림이 돌아오고 사이가 25 떨어지며 소문이 난다. 타이르면 사이가 오른다', () => {
  const w = robbed(1, 'fin');
  w.rel[pk('me', 'fin')] = 40;
  const good = w.town.good;
  choose(w, 'guard' as never);
  for (let n = 0; n < 400 && w.ask !== 'thief'; n++) run(w, 0.1);
  expect(w.ask).toBe('thief');
  expect(title(w)).toEqual(['핀의 짓이었어요.', '어떻게 할까요?']);
  expect(options(w)).toEqual({ tell: '모두에게 알린다', hush: '조용히 타이른다' });
  expect(choose(w, 'tell' as never)).toBe(true);
  expect(w.ask).toBeNull();
  expect(w.ev.on).toBeNull();
  expect(w.town.good).toBe(good + 5 + 8);
  expect(rel(w, 'me', 'fin')).toBeCloseTo(15, 0);
  expect(w.news.some((n) => n.k === 'thief' && n.a === 'fin')).toBe(true);
  const v = robbed(1, 'fin');
  v.rel[pk('me', 'fin')] = 40;
  const was = v.town.good;
  choose(v, 'guard' as never);
  for (let n = 0; n < 400 && v.ask !== 'thief'; n++) run(v, 0.1);
  choose(v, 'hush' as never);
  expect(v.town.good).toBe(was + 5);
  expect(rel(v, 'me', 'fin')).toBeCloseTo(48, 0);
  expect(v.news.some((n) => n.k === 'thief')).toBe(false);
  expect(SAY.theft.end.hush.map((s) => s.replace('{A을}', '핀을'))).toContain(v.log[0].text);
});
test('도둑: 범인이 내 동료일 때 알리면 사이가 0 아래로 떨어져 떠나고, 일지는 알린 일 다음에 떠난 일이 온다', () => {
  const w = robbed(1, 'dorga', (v) => { v.party = ['dorga']; v.rel[pk('me', 'dorga')] = 10; });
  choose(w, 'guard' as never);
  for (let n = 0; n < 400 && w.ask !== 'thief'; n++) run(w, 0.1);
  choose(w, 'tell' as never);
  expect(w.party).toEqual([]);
  const i = w.log.findIndex((l) => l.text === '도르가가 정이 떨어져 파티를 떠났다.');
  const j = w.log.findIndex((l) => SAY.theft.end.tell.map((s) => s.replace('{A}', '도르가')).includes(l.text));
  expect(i).toBeGreaterThanOrEqual(0);
  expect(j).toBeGreaterThan(i); // 최근 것이 앞에 있다
});

// ── 한턱내기 ──
// 둘째 날 저녁 7시, 나는 주점에 있고 ids가 함께 있다. 나머지는 집에 있다
function pub(ids: Npc[]): World {
  const w = createWorld(1, { ...DRAFT, name: '나린', traits: ['timid', 'kind'] });
  Object.assign(w, { t: 1440 + 19 * 60, day: 2, gold: 100 });
  w.ev.next = 1e8;
  for (const p of w.people) { stop(w, p); Object.assign(p, { hidden: p.id === 'me' ? '' : 'home', food: 40, sleep: 100, social: 100 }); }
  put(w, me(w)!, 'tavern', 3, 2);
  ids.forEach((id, i) => { put(w, who(w, id), 'tavern', 4 + i, 6); who(w, id).steps = [{ k: 'stay', anim: 'sit', dur: 99 }]; });
  return w;
}
const counter = (w: World) => w.furn.find((f) => f.kind === 'counter')!;
const treat = (w: World) => choices(w, { f: counter(w) }).find((c) => c.text.startsWith('한턱내기'));
test('수습하는 30분 사이에 은화나 거둔 것을 써 버려 고른 일을 못 하게 되면, 이웃이 수습한 것으로 끝나고 저장이 열린다', async () => {
  const { encode, decode } = await import('../save');
  const a = asked('fire', undefined, 1, bakery);
  expect(choose(a, 'hire' as never)).toBe(true);
  a.gold = 5; // 그 사이에 써 버렸다
  for (let n = 0; n < 400 && a.ev.on; n++) run(a, 0.1);
  expect(a.ev.on).toBeNull();
  expect(a.gold).toBe(5);
  expect(a.log.at(-1)!.text).not.toMatch(/일손/);
  expect(decode(encode(a))).not.toBeNull();
  const b = asked('slime', undefined, 1, (w) => { fields(w); w.farm.bag.wheat = 1; });
  expect(choose(b, 'lure' as never)).toBe(true);
  b.farm.bag.wheat = 0;
  for (let n = 0; n < 400 && b.ev.on; n++) run(b, 0.1);
  expect(Object.values(b.farm.bag).every((n) => n >= 0)).toBe(true);
  expect(decode(encode(b))).not.toBeNull();
});
test('한턱내기: 주점에 나 말고 둘 이상 있을 때만 고를 수 있고, 값은 사람 수에 따라 오른다', () => {
  expect(treat(pub(['sera']))).toBeUndefined();
  expect(treat(pub(['sera', 'fin']))!.text).toBe('한턱내기 · 12닢');
  expect(treat(pub(['sera', 'fin', 'dorga']))!.text).toBe('한턱내기 · 16닢');
  const w = pub(['sera', 'fin']);
  w.gold = 10;
  expect(treat(w)!.why).toBe('은화가 모자라요.');
});
test('한턱내기: 함께 먹은 사람마다 사이가 4, 배부름이 30 오르고 소문이 난다. 하루 한 번', () => {
  const w = pub(['sera', 'fin']);
  const [a, b] = [rel(w, 'me', 'sera'), rel(w, 'me', 'fin')];
  expect(order(w, treat(w)!.order)).toBeNull();
  for (let n = 0; n < 200 && w.ev.feast !== w.day; n++) run(w, 0.1);
  expect(w.gold).toBe(88);
  expect(rel(w, 'me', 'sera')).toBeCloseTo(a + 4, 0);
  expect(rel(w, 'me', 'fin')).toBeCloseTo(b + 4, 0);
  expect(who(w, 'sera').food).toBeGreaterThan(65);
  expect(who(w, 'fin').food).toBeGreaterThan(65);
  expect(w.log.some((l) => l.text === '주점에서 한턱냈다. 세라, 핀과 함께 먹었다.')).toBe(true);
  expect(w.news.some((n) => n.k === 'treat' && n.a === 'me')).toBe(true);
  expect(treat(w)!.why).toBe('오늘은 벌써 한턱냈어요.');
});

// ── 한 달 ──
test('시드 20개로 28일 놔두면 사고 넷, 손님 넷, 별과 호박이 모두 나오고, 사고가 잇달아 오지 않고, 멈추는 사람이 없고, 은화·살림·체력이 0 아래로 안 간다', () => {
  const seen = new Set<EvK>();
  const PAIRS: Trait[][] = [['timid', 'greedy'], ['brave', 'hot'], ['kind', 'talky'], ['quiet', 'easy']];
  for (let seed = 1; seed <= 20; seed++) {
    const w = createWorld(seed, { ...DRAFT, name: '나린', traits: PAIRS[seed % 4], silver: 60 });
    w.farm.beds = [{ crop: 'carrot', ripe: 2000, seed: 'carrot' }, { crop: 'wheat', ripe: 3000, seed: 'wheat' }, { crop: 'pumpkin', ripe: 9000, seed: 'pumpkin' }]; // 밭 세 뙈기를 놔두고 가꾼다
    let n = 0;
    let was: unknown = null;
    let worst = 0;
    let bad = true; // 처음에는 사고가 아닌 것부터
    const { stuck } = watch(w, 28, undefined, () => {
      const on = w.ev.on;
      if (on && on !== was && on.step === 'hint') {
        seen.add(on.k); n++;
        const now = KINDS[on.k]!.mood === 'bad' && !on.more; // 이어지는 일은 사고 다음에도 온다
        expect(bad && now, `시드 ${seed} ${w.day}일째 ${on.k}`).toBe(false);
        bad = now;
      }
      was = on;
      worst = Math.min(worst, w.gold, w.town.good, w.hp);
    });
    const at = `시드 ${seed}`;
    expect(stuck, at).toBeLessThan(30);
    expect(worst, at).toBeGreaterThanOrEqual(0);
    expect(n, at).toBeGreaterThanOrEqual(5); // 처음에는 올 수 있는 일이 술과 슬라임뿐이고, 같은 일은 이레에 한 번이다
  }
  expect([...seen].sort()).toEqual(['band', 'clerk', 'deal', 'dry', 'fire', 'peddler', 'pumpkin', 'slime', 'star', 'theft']);
}, 600_000); // 다른 시험과 함께 돌면 느린 컴퓨터에서 5분을 넘긴다
