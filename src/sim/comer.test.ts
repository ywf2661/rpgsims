import { expect, test } from 'vitest';
import { CAST, COMERS, FOLK, POST, type Npc } from '../data/folk';
import { DRAFT, type Hero } from '../data/hero';
import { decode, encode } from '../save';
import { arrive, come, due, newly, welcomeTitle } from './comer';
import { choose } from './den';
import { tick } from './live';
import { scenes } from './scene';
import { alone, run, settled, until, watch } from './testkit';
import { away } from './band';
import { dealWhy } from './deal';
import { hope } from './wish';
import { keeper } from './town';
import { GATE } from '../data/places';
import { createWorld, homeOf, hour, living, me, pk, type World } from './world';

const hero: Hero = { ...DRAFT, name: '나린', traits: ['kind', 'talky'], silver: 40 };
const bram = (w: World) => w.people.find((p) => p.id === 'bram');

test('새 사람은 오기 전에는 마을에 없다', () => {
  const w = createWorld(3, hero);
  until(w, 2, 23.9); // 사흘째 아침에는 내가 초원에 나가며 시간을 건너뛰어 9시를 넘길 수 있다
  expect(bram(w)).toBeUndefined();
  expect(living(w)).toEqual(FOLK);
});

test('오면 마을 사람이 되고, 밤에는 주점 다락방에 들어갔다가 아침에 나온다', () => {
  const w = createWorld(3, hero);
  until(w, 2, 12);
  come(w, 'bram');
  expect(bram(w)).toMatchObject({ place: 'village', hidden: '' });
  expect(living(w)).toEqual([...FOLK, 'bram']);
  expect(w.came.bram).toBe(2);
  until(w, 3, 2);
  const b = bram(w)!;
  expect(b.hidden).toBe('home');
  expect([Math.floor(b.x), Math.floor(b.z)]).toEqual(homeOf(w, 'bram'));
  until(w, 3, 11);
  expect(bram(w)!.hidden).toBe('');
});

test('새 사람이 살아도 다들 멈추지 않고 굶지 않는다', () => {
  const w = createWorld(5, hero);
  until(w, 2, 10);
  come(w, 'bram');
  const { low, stuck } = watch(w, 8);
  expect(low).toBeLessThan(0.05);
  expect(stuck).toBeLessThan(60);
});

test('저장하고 열어도 새 사람이 그대로 있다', () => {
  const w = createWorld(3, hero);
  until(w, 2, 12);
  come(w, 'bram');
  until(w, 2, 15);
  const v = decode(encode(w))!;
  expect(v).not.toBeNull();
  expect(v.came).toEqual({ bram: 2 });
  expect(bram(v)).toMatchObject({ place: bram(w)!.place });
  expect(living(v)).toEqual([...FOLK, 'bram']);
});

test('새 사람이 없던 저장도 열리고, 오지 않은 사람이 저장에 있으면 열지 않는다', () => {
  const w = createWorld(3, hero);
  until(w, 2, 12);
  const old = JSON.parse(encode(w));
  delete old.came;
  expect(decode(JSON.stringify(old))).not.toBeNull();
  come(w, 'bram');
  const bad = JSON.parse(encode(w));
  delete bad.came;
  expect(decode(JSON.stringify(bad))).toBeNull();
  const gone = JSON.parse(encode(w));
  gone.people = gone.people.filter((p: { id: string }) => p.id !== 'bram');
  expect(decode(JSON.stringify(gone))).toBeNull();
});

// 새 사람이 나타날 때까지 돌린다. 묻는 것에는 답하지 않는다
const wait = (w: World) => { while (!bram(w) && w.day < 9) { tick(w); w.ask = null; } return bram(w)!; };

test('사흘째 낮에 마을 어귀로 걸어 들어와 자기소개를 하고, 일지와 알림에 남는다', () => {
  const w = createWorld(3, hero);
  const b = wait(w);
  expect(w.day).toBe(3);
  expect(hour(w)).toBeGreaterThanOrEqual(9);
  expect(hour(w)).toBeLessThan(18);
  expect(Math.hypot(b.x - GATE[0] - 0.5, b.z - GATE[1] - 0.5)).toBeLessThan(1);
  expect(w.log[0].text).toBe('떠돌던 대장장이 브람이 마을에 왔다.');
  let said = false;
  for (let i = 0; i < 600 && !said; i++) { tick(w); if (w.ask) w.ask = null; said = b.say === '브람이다. 쇠를 다룬다'; }
  expect(said).toBe(true);
  expect(b.x).toBeLessThan(GATE[0] - 3); // 광장 쪽으로 걸어왔다
});

test('그날 사고가 났으면 오지 않고 다음 날 온다', () => {
  const w = createWorld(3, hero);
  until(w, 3, 1);
  w.ev.last.fire = w.t;
  wait(w);
  expect(w.day).toBe(4);
});

test('가까이 가면 어떻게 맞을지 묻고, 고른 대로 사이가 오른다. 한 번만 묻는다', () => {
  for (const [c, d] of [['warm', 8], ['tour', 12], ['nod', 2]] as const) {
    const w = createWorld(3, hero);
    const b = wait(w);
    const m = me(w)!;
    Object.assign(m, { place: b.place, x: b.x + 1, z: b.z, steps: [{ k: 'stay', anim: 'idle', dur: 999 }] });
    run(w, 1);
    expect(w.ask as string | null).not.toBe('welcome'); // 걸어 들어와 자기소개를 마칠 때까지는 묻지 않는다
    for (let i = 0; i < 1500 && (w.ask as string) !== 'welcome'; i++) { if (!b.steps.length) Object.assign(m, { x: b.x + 1, z: b.z }); tick(w); if (w.ask && (w.ask as string) !== 'welcome') w.ask = null; }
    expect(w.ask as string).toBe('welcome');
    const [r, t] = [w.rel[pk('me', 'bram')] ?? 0, w.t];
    choose(w, c);
    expect((w.rel[pk('me', 'bram')] ?? 0) - r).toBeCloseTo(d, 0);
    if (c === 'tour') expect(w.t - t).toBe(30);
    for (let i = 0; i < 300; i++) { tick(w); expect(w.ask as string).not.toBe('welcome'); w.ask = null; }
  }
});

test('새 사람이 온 날 이웃은 그 이야기를 하고, 온 사람은 하지 않는다', () => {
  const w = createWorld(3, hero);
  const b = wait(w);
  const dorga = w.people.find((p) => p.id === 'dorga')!;
  expect(scenes(w, dorga, me(w)!)).toContain('came');
  expect(scenes(w, b, dorga)).not.toContain('came');
});

// ── 마을 일 ──
const lived = () => { const w = createWorld(3, hero); w.t = 600; return settled(alone(w)); };
// 대장간을 바로 다 지은 것으로 한다
const smithy = (w: World) => { w.town.stage++; w.town.due = w.day; w.ask = 'build'; choose(w, 'smithy'); w.town.built[0].at -= 2 * 1440; run(w, 0.1); };

test('브람은 모험을 떠나지 않고, 무기나 대왕슬라임을 바라지 않고, 파티 제안은 막힌다', () => {
  const w = lived();
  for (let d = 1; d <= 30; d++) expect(away({ ...w, day: d }, 'bram')).toBe(false);
  const ks = new Set<string>();
  for (let i = 0; i < 200; i++) { delete w.wish.bram; delete w.wished.bram; hope(w, 'bram'); const h = w.wish.bram as { k: string } | undefined; if (h) ks.add(h.k); }
  expect([...ks].filter((k) => k === 'buy' || k === 'slay')).toEqual([]);
  w.rel[pk('me', 'bram')] = 60;
  expect(dealWhy(w, me(w)!, bram(w)!, 'ask')).toBe('마을 일을 하는 사람이라 함께 다니지 않아요.');
});

test('대장간은 원래 도르가가 맡고, 브람이 살면 브람이 맡아 대장간 안에서 일한다', () => {
  expect(keeper(createWorld(3, hero), 'smithy')).toBe('dorga');
  const w = lived();
  expect(keeper(w, 'smithy')).toBe('bram');
  w.ev.next = 1e8; // 불이 나서 이웃이 고치러 오는 날이 끼지 않게
  smithy(w);
  const at = (id: string) => w.people.filter((p) => p.id === id && !p.hidden && p.place === 'shop1' && p.anim === 'use').length;
  let [b, d] = [0, 0];
  watch(w, w.day + 4, undefined, () => { b += at('bram'); d += at('dorga'); });
  expect(b).toBeGreaterThan(300);
  expect(d).toBe(0);
});

test('대장간이 없으면 브람은 낮에 마을 곳곳을 무릎 꿇고 고친다', () => {
  const w = lived();
  let n = 0;
  watch(w, w.day + 3, 'bram', () => { const b = bram(w)!; if (!b.hidden && b.place === 'village' && b.anim === 'kneel') n++; });
  expect(n).toBeGreaterThan(300);
});

test('누르면 새로 온 지 며칠째인지 사흘 동안 보인다', () => {
  const w = createWorld(3, hero);
  expect(newly(w, 'dorga')).toBe('');
  until(w, 2, 12);
  come(w, 'bram');
  expect([2, 3, 4, 5].map((d) => newly({ ...w, day: d }, 'bram'))).toEqual(['오늘 마을에 새로 왔어요.', '마을에 온 지 이틀째예요.', '마을에 온 지 사흘째예요.', '']);
});

// ── 아홉: 오는 차례와 흔들림 ──
// 오늘 오기로 한 날 낮 10시로 옮겨 마을 어귀에 오게 한다. 묻는 창은 닫아 둔다
const next = (w: World) => { w.t = (due(w) - 1) * 1440 + 600; w.day = due(w); w.ask = null; w.orders = []; arrive(w); };
test('첫 새 사람은 늘 브람이고, 둘째부터는 판마다 다른 사람이 온다', () => {
  const second = new Set<string>();
  for (let seed = 1; seed <= 10; seed++) {
    const w = alone(createWorld(seed, hero));
    w.town.stage = 1;
    next(w);
    expect(Object.keys(w.came)).toEqual(['bram']);
    next(w);
    const ids = Object.keys(w.came);
    expect(ids).toHaveLength(2);
    second.add(ids[1]);
  }
  expect(second.size).toBeGreaterThan(2);
});
test('오는 간격은 마을 단계의 간격에서 30% 안으로 흔들리고, 판마다 다르다', () => {
  for (const [stage, gap] of [[0, 6], [1, 4], [2, 3]]) {
    const gaps = new Set<number>();
    for (let seed = 1; seed <= 12; seed++) {
      const w = alone(createWorld(seed, hero));
      w.town.stage = stage;
      come(w, 'bram');
      const g = due(w) - w.day;
      expect(g).toBeGreaterThanOrEqual(Math.round(gap * 0.7));
      expect(g).toBeLessThanOrEqual(Math.round(gap * 1.3));
      gaps.add(g);
    }
    expect(gaps.size).toBeGreaterThan(1);
  }
});
test('함께 살 수 있는 수를 넘게 오지 않는다', () => {
  const w = alone(createWorld(4, hero));
  w.town.stage = 1;
  for (let i = 0; i < 6; i++) next(w);
  expect(Object.keys(w.came)).toHaveLength(3);
  w.town.stage = 2;
  for (let i = 0; i < 6; i++) next(w);
  expect(Object.keys(w.came)).toHaveLength(5);
  expect(new Set(living(w)).size).toBe(11);
});
test('이미 사는 마을(settled)은 지금 단계에서 함께 살 수 있는 만큼이다', () => {
  expect(Object.keys(settled(createWorld(3, hero)).came)).toEqual(['bram']);
  const w = createWorld(3, hero);
  w.town.stage = 2;
  expect(Object.keys(settled(w).came)).toHaveLength(5);
});

// ── 아홉: 자기 일 ──
const with_ = (id: Npc, seed = 3) => { const w = createWorld(seed, hero); w.t = 600; w.ev.next = 1e8; alone(settled(w)); come(w, id); w.told[`welcome:${id}`] = w.told[`stay:${id}`] = w.day; return w; };
test('일꾼은 정해 둔 때에 자기 자리에서 일한다', () => {
  for (const id of ['rina', 'osk', 'nia', 'god', 'mora', 'isol', 'bern'] as Npc[]) {
    const w = with_(id);
    const post = POST[id]!;
    let n = 0;
    watch(w, w.day + 3, id, () => {
      const p = w.people.find((q) => q.id === id)!;
      if (!p.hidden && p.place === post.place && p.anim === post.anim && post.at.some(([c]) => Math.hypot(p.x - c[0] - 0.5, p.z - c[1] - 0.5) < 0.8)) n++;
    });
    expect(n, id).toBeGreaterThan(200);
  }
});
test('빵집이 있으면 오스크가 빵집을 맡는다', () => {
  const w = with_('osk');
  expect(keeper(w, 'bakery')).toBe('osk');
  expect(keeper(createWorld(3, hero), 'bakery')).toBe('rowen');
});
test('싸우는 셋(테오, 고드, 카일)은 모험을 떠나는 날이 있고, 일꾼은 없다', () => {
  const w = createWorld(3, hero);
  for (const id of COMERS) {
    const days = Array.from({ length: 9 }, (_, d) => away({ ...w, day: d + 1 }, id)).filter(Boolean).length;
    expect(days > 0, id).toBe(!CAST[id].worker);
  }
});
test('열 명이 모두 사는 큰 마을을 놔둬도 멈추지 않고 굶지 않는다', () => {
  const w = createWorld(6, hero);
  w.t = 600; w.ev.next = 1e8;
  w.town.stage = 2;
  alone(settled(w));
  for (const id of COMERS) if (w.came[id] === undefined) { come(w, id); w.told[`welcome:${id}`] = w.told[`stay:${id}`] = w.day; }
  expect(living(w)).toHaveLength(16);
  const { low, stuck } = watch(w, 8);
  expect(low).toBeLessThan(0.05);
  expect(stuck).toBeLessThan(60);
});
test('맞이하기 창의 「~래요」는 직함의 받침에 맞는다', () => {
  const said: string[] = [];
  for (const id of COMERS) {
    const w = createWorld(3, hero);
    come(w, id);
    said.push(welcomeTitle(w)[1]);
  }
  expect(said).toContain('은퇴한 용병이래요. 어떻게 맞을까요?');
  expect(said).toContain('초원의 사냥꾼이래요. 어떻게 맞을까요?');
  expect(said).toContain('약초를 캐는 엘프래요. 어떻게 맞을까요?');
  expect(said).toContain('떠돌던 대장장이래요. 어떻게 맞을까요?');
});
