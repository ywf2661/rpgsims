// 마을 살림: 곳간, 단계, 새 건물
import { expect, test } from 'vitest';
import { FOLK } from '../data/folk';
import { DRAFT, type Trait } from '../data/hero';
import { HOPE, RAISE } from '../data/lines';
import { DOORS, GATE, PLACES } from '../data/places';
import { decode, encode } from '../save';
import { stop } from './act';
import { choose, options } from './den';
import { choices, order, type Order } from './orders';
import { findPath } from './path';
import { alone, run, until, watch } from './testkit';
import { NEED, add, phase, status, type Build } from './town';
import { createWorld, grid, hour, me, rel, slot, type World } from './world';

const DAY = 1440;
const fresh = (seed = 1, traits: Trait[] = ['brave', 'greedy'], silver = 200) => { const w = createWorld(seed, { ...DRAFT, name: '나린', traits, silver }); w.t = 600; return alone(w); };
const stand = (w: World) => { const m = me(w)!; stop(w, m); Object.assign(m, { place: 'village', x: 10.5, z: 9.5, food: 100, sleep: 100 }); };
const barn = (w: World) => w.furn.find((f) => f.kind === 'barn')!;
const work = (w: World, o: Order) => { w.note = ''; const no = order(w, o); if (no) return no; for (let i = 0; i < 80 && w.orders.length; i++) run(w, 0.5); return w.orders.length ? '안 끝남' : w.note || null; };
const asked = (w: World, only = false) => { if (w.ask && (only || w.ask !== 'build')) w.ask = null; w.plea = null; return w.ask === 'build'; }; // 다른 물음은 넘긴다
const menu = (w: World) => choices(w, { f: barn(w) }).map((c) => [c.text, c.why]);
// 그 건물을 바로 다 지은 것으로 한다
const build = (w: World, ...ks: Build[]) => { for (const k of ks) { w.town.stage++; w.town.due = w.day; w.ask = 'build'; choose(w, k); } for (const b of w.town.built) b.at -= 2 * DAY; run(w, 0.1); };

// ── 보태기 ──
test('은화 10닢을 보태면 살림이 3 오르고, 하루 30닢까지다', () => {
  const w = fresh();
  stand(w);
  expect(menu(w)).toEqual([['은화 10닢 보태기', null]]);
  for (let i = 0; i < 3; i++) expect(work(w, { k: 'give', f: barn(w).id, what: 'coin' })).toBeNull();
  expect([w.gold, w.town.good]).toEqual([170, 9]);
  expect(w.log[0].text).toBe('곳간에 은화 10닢을 보탰다.');
  expect(order(w, { k: 'give', f: barn(w).id, what: 'coin' })).toBe('은화는 하루에 30닢까지 보탤 수 있어요.');
  w.day++; w.t += DAY;
  expect(menu(w)[0][1]).toBeNull();
  w.gold = 9;
  expect(menu(w)[0][1]).toBe('은화가 모자라요.');
});
test('거둔 것을 모두 보태면 작물마다 정한 만큼 오르고, 팔아도 3분의 1은 오른다', () => {
  const w = fresh();
  stand(w);
  w.farm.bag = { carrot: 1, wheat: 1, pumpkin: 1 };
  expect(menu(w)[1]).toEqual(['거둔 것 모두 보태기', null]);
  expect(work(w, { k: 'give', f: barn(w).id, what: 'crop' })).toBe('마을이 커졌어요! 아침에 모여서 무엇을 지을지 정해요.');
  expect([w.gold, w.town.good, w.farm.bag]).toEqual([200, 42, { carrot: 0, wheat: 0, pumpkin: 0 }]);
  expect(w.log.map((l) => l.text)).toContain('곳간에 당근, 밀, 호박을 보탰다.');
  const v = fresh();
  stand(v);
  v.farm.bag = { carrot: 1, wheat: 1, pumpkin: 1 };
  expect(work(v, { k: 'sell', f: v.furn.find((f) => f.kind === 'stall')!.id })).toBeNull();
  expect([v.gold, v.town.good]).toEqual([337, 14]);
});
test('하다가 그만두면 은화도 살림도 그대로다', () => {
  const w = fresh();
  stand(w);
  order(w, { k: 'give', f: barn(w).id, what: 'coin' });
  while (!me(w)!.on) run(w, 0.1);
  stop(w, me(w)!);
  expect([w.gold, w.town.good]).toEqual([200, 0]);
});

// ── 커지기와 고르기 ──
test('살림이 40이면 마을이 커지고, 다음 날 아침 게시판 앞에 모여 무엇을 지을지 묻는다', () => {
  const w = fresh();
  add(w, NEED[0] - 1);
  expect([w.town.stage, status(w).name, status(w).left]).toEqual([0, '작은 마을', 1]);
  add(w, 1);
  expect([w.town.stage, status(w).name]).toEqual([1, '북적이는 마을']);
  expect(w.log[0].text).toBe('마을이 커져서 제법 북적인다.');
  let gathered = 0;
  while (w.day < 4 && !asked(w)) run(w, 0.1);
  expect([w.ask, w.day]).toEqual(['build', 2]);
  expect(hour(w)).toBeGreaterThanOrEqual(9);
  const m = me(w)!;
  for (const p of w.people) if (p !== m && !p.hidden && p.place === 'village' && Math.hypot(p.x - 10, p.z - 9) < 5.5) gathered++;
  expect(gathered).toBeGreaterThanOrEqual(2);
  expect(options(w)).toEqual({ bakery: '빵집', smithy: '대장간', inn: '여관' });
  expect(choose(w, 'smithy')).toBe(true);
  expect(w.log[0].text).toBe('마을에 대장간을 짓기로 했다.');
  expect([w.town.built.map((b) => b.k), w.town.due]).toEqual([['smithy'], 0]);
  add(w, 200); // 다음 단계에서는 남은 둘 가운데 고른다
  w.ask = 'build';
  expect(options(w)).toEqual({ bakery: '빵집', inn: '여관' });
  expect(choose(w, 'smithy')).toBe(false);
  expect(w.ask).toBe('build');
});
test('모인 날에 안 가면 다음 날 다시 모인다', () => {
  const w = fresh();
  add(w, NEED[0]);
  const hide = () => { const m = me(w)!; stop(w, m); Object.assign(m, { place: 'home', x: 3.5, z: 3.5, food: 100, sleep: 100 }); w.orders = []; w.idle = 0; };
  while (w.day < 4) { hide(); run(w, 0.1); asked(w, true); }
  expect([w.town.built.length, w.town.due > 0]).toEqual([0, true]);
  while (w.day < 6 && !asked(w)) run(w, 0.1);
  expect(w.ask).toBe('build');
});
test('짓는 데 이틀 걸리고, 거들면 더 빨리 끝나고, 다 지으면 알린다', () => {
  const w = fresh();
  add(w, NEED[0]);
  w.ask = 'build';
  choose(w, 'bakery');
  const b = w.town.built[0];
  const site = w.furn.find((f) => f.kind === 'house')!;
  expect([phase(w, b), b.open]).toEqual([0, false]);
  expect(status(w).site).toBe('빵집을 짓는 중이에요. 이틀 뒤면 다 지어요.');
  stand(w);
  expect(choices(w, { f: site }).map((c) => c.text)).toEqual(['한 시간 거들기']);
  const was = b.at;
  expect(work(w, { k: 'use', f: site.id, act: 'help' })).toBeNull();
  expect(was - b.at).toBe(240);
  w.t = b.at + DAY; w.day = Math.floor(w.t / DAY) + 1;
  expect(phase(w, b)).toBe(1);
  w.t = b.at + 2 * DAY; w.day = Math.floor(w.t / DAY) + 1;
  run(w, 0.1);
  expect([phase(w, b), b.open]).toEqual([2, true]);
  expect(w.log.map((l) => l.text)).toContain('빵집이 문을 열었다. 로웬이 일을 맡았다.');
  expect(status(w).site).toBe('');
});
test('이웃들이 짓는 곳에서 망치질을 하고, 다 지으면 맡은 사람이 그 안에서 일한다', () => {
  const w = fresh(3);
  w.ev.next = 1e8; // 불이 나서 쉬는 날이 끼지 않게
  add(w, NEED[0]);
  w.ask = 'build';
  choose(w, 'inn');
  const site = w.furn.find((f) => f.kind === 'house')!;
  const near = (id?: string) => w.people.filter((p) => p.id !== 'me' && (!id || p.id === id) && !p.hidden && p.place === 'village' && p.anim === 'use' && Math.hypot(p.x - site.x - 2, p.z - site.z - 2) < 4).length;
  let [hammer, shop] = [0, 0];
  watch(w, 2, undefined, () => { hammer += near(); });
  watch(w, 8, undefined, () => { if (w.town.built[0].open) shop += w.people.filter((p) => p.id === 'miren' && p.place === 'shop1' && p.anim === 'use').length; });
  expect(hammer).toBeGreaterThan(100);
  expect(shop).toBeGreaterThan(300);
});

// ── 좋은 점 ──
test('빵집이 있으면 빵집 안에서 밀과 호박을 4분의 1 비싸게 팔고, 곳간에도 더 보태진다', () => {
  const w = fresh();
  build(w, 'bakery');
  stand(w);
  w.farm.bag = { carrot: 1, wheat: 2, pumpkin: 0 };
  expect(choices(w, { f: w.furn.find((f) => f.kind === 'stall')! }).map((c) => c.text)).toContain('거둔 것 모두 팔기 · 110닢'); // 노점은 그대로
  Object.assign(me(w)!, { place: 'shop1', x: 5.5, z: 2.5 });
  const shop = w.furn.find((f) => f.place === 'shop1' && f.kind === 'counter')!;
  expect(choices(w, { f: shop }).map((c) => c.text)).toEqual(['빵 사 먹기 · 3닢', '거둔 것 모두 팔기 · 133닢']); // 20 + 2 × 56.25
  stand(w);
  const was = w.town.good;
  expect(work(w, { k: 'give', f: barn(w).id, what: 'crop' })).toBeNull();
  expect(w.town.good - was).toBe(41); // 6 + 2 × 17.5
});
test('대장간이 있으면 대장간 안에서 무기와 갑옷을 5분의 1 싸게 산다', () => {
  const w = fresh();
  build(w, 'smithy');
  stand(w);
  Object.assign(me(w)!, { place: 'shop1', x: 5.5, z: 2.5 });
  const shop = w.furn.find((f) => f.place === 'shop1' && f.kind === 'rack')!;
  expect(choices(w, { f: shop }).map((c) => c.text)).toEqual(['구경하기', '새 무기 사기 · 48닢', '새 갑옷 사기 · 48닢']);
  expect(work(w, { k: 'buy', f: shop.id, item: 'weapon' })).toBeNull();
  expect([w.gold, w.gear.weapon]).toEqual([152, 1]);
  expect(w.log[0].text).toBe('대장간에서 새 무기를 샀다.');
});
test('살림은 날마다 4씩 오르고, 여관이 있으면 6씩 오른다', () => {
  const w = fresh();
  const day = () => { const was = w.town.good; const d = w.day; w.t = d * DAY - 1; while (w.day === d) run(w, 0.1); return w.town.good - was; };
  expect(day()).toBe(4);
  build(w, 'inn');
  expect(day()).toBe(6);
});

// ── 저장 ──
test('살림과 건물은 저장해도 그대로고, 건물이 다시 선다', () => {
  const w = fresh();
  build(w, 'inn', 'bakery');
  w.town.coin = [w.day, 20];
  const v = decode(encode(w))!;
  expect(v.town).toEqual(w.town);
  expect(v.furn.filter((f) => f.kind === 'house').map((f) => [f.x, f.z])).toEqual(w.furn.filter((f) => f.kind === 'house').map((f) => [f.x, f.z]));
});
test('살림이 없던 때의 저장도 열린다', () => {
  const d = JSON.parse(encode(fresh()));
  delete d.town;
  const w = decode(JSON.stringify(d))!;
  expect(w.town).toEqual(fresh().town);
  expect(w.log[0].text).toBe('게시판 옆에 함께 쓰는 곳간이 생겼다.');
});
const ok = { good: 50, stage: 1, due: 0, called: 0, coin: [1, 0], built: [{ k: 'inn', at: 0, open: true }] };
test.each([
  ['0 아래', { ...ok, good: -1 }],
  ['없는 단계', { ...ok, stage: 3 }],
  ['모르는 건물', { ...ok, built: [{ k: 'bank', at: 0, open: true }] }],
  ['단계보다 많은 건물', { ...ok, built: [...ok.built, { k: 'bakery', at: 0, open: true }] }],
  ['같은 건물 둘', { ...ok, stage: 2, built: [...ok.built, ...ok.built] }],
  ['글자', 'town'],
])('이상한 살림은 읽지 않는다: %s', (_, town) => {
  const d = JSON.parse(encode(fresh()));
  expect(decode(JSON.stringify({ ...d, town: ok }))).not.toBeNull();
  expect(decode(JSON.stringify({ ...d, town }))).toBeNull();
});

// ── 마을 전체 ──
test('어느 건물을 지어도 모든 문과 가구에 걸어갈 수 있고, 짓는 칸에 있던 사람이 갇히지 않는다', () => {
  const w = fresh();
  const p = w.people.find((q) => q.id === 'fin')!;
  stop(w, p);
  Object.assign(p, { hidden: '', place: 'village', x: PLACES.village.w / 2 + 5.5, z: 19.5, food: 100 });
  build(w, 'inn', 'smithy');
  const g = grid(w, 'village');
  const must = [...w.furn.filter((f) => f.place === 'village').flatMap((f) => f.by.map((_, i) => slot(f, i).cell)), ...PLACES.village.exits.map((e) => e.cell), ...DOORS, GATE];
  for (const c of must) expect(findPath(g, GATE, c), `${c}`).not.toBeNull();
  expect(g.blocked[Math.floor(p.z) * g.w + Math.floor(p.x)]).toBe(0);
});
test('인심 좋은 성격은 놔두면 거둔 것을 팔지 않고 곳간에 보탠다', () => {
  const said = (traits: Trait[]) => { const w = fresh(2, traits); w.farm.beds[0] = { crop: 'carrot', ripe: w.t, seed: 'carrot' }; const all = new Set<string>(); watch(w, 4, 'me', () => void all.add(w.log[0].text)); return [...all].join(); };
  expect(said(['kind', 'easy'])).toContain('곳간에 당근을 보탰다.');
  expect(said(['greedy', 'easy'])).not.toContain('곳간에');
});
test('놔둬도 12일째 안에 마을이 커지고, 거둔 것을 모두 보태면 3~6일째와 9~14일째에 커진다', () => {
  const [firsts, seconds]: number[][] = [[], []];
  for (const seed of [1, 2, 3, 4, 5]) {
    const idle = fresh(seed);
    watch(idle, 12);
    expect(idle.town.stage, `놔둠 ${seed}`).toBe(1);
    expect(idle.town.built.length, `놔둠 ${seed}`).toBe(1);
    // 저녁마다 그날까지 거둔 것을 보태고, 은화가 되면 밭을 넓히고, 남는 은화를 보탠다
    const w = fresh(seed, ['brave', 'easy'], 60);
    const at: number[] = [];
    w.gold -= 10;
    w.farm.beds[0] = { crop: 'carrot', ripe: w.t + 2 * DAY, seed: 'carrot' };
    for (let d = 2; d <= 16; d++) {
      until(w, d, 19);
      w.farm.beds.forEach((b, i) => {
        if (!b && w.gold >= 50) { w.gold -= 50; w.farm.beds[i] = { crop: 'wheat', ripe: w.t + 4 * DAY, seed: 'wheat' }; }
        else if (b?.crop && w.t >= b.ripe) { w.farm.bag[b.crop as 'carrot']++; b.ripe = w.t + (b.crop === 'carrot' ? 2 : 4) * DAY; }
      });
      add(w, w.farm.bag.carrot * 6 + w.farm.bag.wheat * 14);
      w.farm.bag = { carrot: 0, wheat: 0, pumpkin: 0 };
      if (w.gold >= 30) { w.gold -= 10; add(w, 3); }
      if (w.town.stage > at.length) at.push(w.day);
    }
    firsts.push(at[0]);
    seconds.push(at[1]);
    // 싸움 운(일찍 쓰러지면 은화와 사냥할 날을 잃는다)으로 하루쯤 늦는 판이 있다
    expect(at[0], `첫 단계 ${at}`).toBeGreaterThanOrEqual(3);
    expect(at[0], `첫 단계 ${at}`).toBeLessThanOrEqual(7);
    expect(at[1], `둘째 단계 ${at}`).toBeGreaterThanOrEqual(9);
    expect(at[1], `둘째 단계 ${at}`).toBeLessThanOrEqual(15);
  }
  const mid = (xs: number[]) => [...xs].sort((a, b) => a - b)[2]; // 가운데 판은 3~6일째와 9~14일째
  expect(mid(firsts), `첫 단계 ${firsts}`).toBeLessThanOrEqual(6);
  expect(mid(seconds), `둘째 단계 ${seconds}`).toBeLessThanOrEqual(14);
}, 60_000);
test('다 커진 마을에서 28일: 굶지 않고 멈추지 않고 친구가 생긴다', () => {
  for (const [seed, ks] of [[1, ['bakery', 'smithy']], [2, ['smithy', 'inn']], [3, ['inn', 'bakery']]] as [number, Build[]][]) {
    const w = fresh(seed, ['kind', 'talky']);
    build(w, ...ks);
    let friend = false;
    const { low, stuck } = watch(w, 28, undefined, () => { friend ||= FOLK.some((id) => rel(w, 'me', id) > 25); });
    expect(low, ks.join()).toBeLessThan(0.05);
    expect(stuck, ks.join()).toBeLessThan(30);
    expect(friend, ks.join()).toBe(true);
  }
}, 60_000);
test('모여서 하는 말과 짓기로 한 뒤의 말은 14자를 넘지 않는다', () => { for (const s of [...Object.values(HOPE), ...Object.values(RAISE)]) expect(s.length, s).toBeLessThanOrEqual(14); });
