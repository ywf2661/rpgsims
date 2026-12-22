// 시킨 일. 줄을 세워 하나씩 하고, 다 끝나면 잠시 뒤에 스스로 움직인다
import { did } from './aim';
import { note } from './news';
import { depthOf, isCave, type Cave } from './floor';
import { feudOf } from './arc';
import type { Npc } from '../data/folk';
import { FOES } from '../data/foes';
import { JOBS, keys, type Job } from '../data/hero';
import { OUTFIT } from '../data/looks';
import type { Kind } from '../data/furniture';
import { BRING, DEAL } from '../data/lines';
import { PLACES, isHouse, isShop, wild, type PlaceId } from '../data/places';
import { BREAD } from '../data/shops';
import { asleep, go, stop, travel, walkTo } from './act';
import { MEAL, WAGE, approach, browse, busy, canWork, metLately, serve, sleep, train, work } from './live';
import { ASLEEP, cheer, feel, greet, mark } from './react';
import { GIFT, TREAT, dealt, dealWhy } from './deal';
import { CROPS, ODD, isOdd } from '../data/crops';
import { bedOf, chore, choreWhy, cost, crops, inSeason, ready, sell, worth, type Chore } from './farm';
import { nestOf, pitch } from './nest';
import { builtOf, give, giveWhy, help, label, scorched, type Gift } from './town';
import { FIRE } from '../data/events';
import { walkable } from './path';
import { look } from './event';
import { POTION, POTIONS, buy, fixCost, mend, mendWhy, pack, packWhy, prepWhy } from './kit';
import { DT, J, bond, gearOf, grid, homeOf, hpOf, placeName, residents, shopAt, shut, log, mate, maxHpOf, me, nameOf, rel, say, setHp, slot, type Foe, type Id, type Furn, type Pack, type Person, type World } from './world';

export type UseAct = 'sit' | 'eat' | 'sleep' | 'train' | 'work' | 'browse' | 'help';
export type Order =
  | { k: 'walk'; place: PlaceId; x: number; z: number }
  | { k: 'go'; to: PlaceId }
  | { k: 'use'; f: number; act: UseAct } // f: 가구의 id
  | { k: 'talk'; to: Npc }
  | { k: 'deal'; to: Npc; d: Deal }
  | { k: 'fight'; foe: number }
  | { k: 'buy'; f: number; item: Item; for?: Npc } // for: 장비를 사 줄 동료
  | { k: 'robe'; f: number; job: Job } // 옷 사기(겉모습)
  | { k: 'farm'; f: number; d: Chore } // 밭일
  | { k: 'sell'; f: number } // 거둔 것 모두 팔기
  | { k: 'give'; f: number; what: Gift } // 곳간에 보태기
  | { k: 'pack'; f: number } // 거둔 것으로 도시락 싸기
  | { k: 'prep'; f: number; pack: Pack } // 시장에서 던전 준비하기
  | { k: 'fix'; f: number } // 대장간에서 장비 고치기(절반 값)
  | { k: 'soup'; to: Npc } // 다친 동료에게 스프 가져다주기
  | { k: 'look' } // 뜻밖의 일이 벌어진 곳에 가 보기
  | { k: 'feast'; f: number; n: number }; // 주점에서 한턱내기. n: 값
export type Item = 'potion' | 'weapon' | 'armor';
export type Deal = 'meal' | 'gift' | 'ask' | 'argue' | 'part' | 'soothe' | 'hold'; // 사람에게 하는 일
export type Target = { p: Person } | { f: Furn } | { exit: PlaceId } | { foe: Foe };

const MAX = 4;
const PRICE = [60, 150]; // 장비 단계마다
const GOODS = { weapon: '무기', armor: '갑옷' };
const GOT = { weapon: '⚔️', armor: '🛡️', potion: '🧪' }; // 사고 나서 머리 위에 뜨는 것
// 대장간 안(무기 걸이)에서 사면 5분의 1 싸다
const price = (w: World, item: Item, id: Id = 'me', f?: Furn) => (item === 'potion' ? POTION : PRICE[gearOf(w, id, item)] * (f?.kind === 'rack' ? 0.8 : 1));
const goods = (w: World, item: Item, id: Id = 'me') => (item === 'potion' ? '물약' : `${gearOf(w, id, item) ? '최고급' : '새'} ${GOODS[item]}`);
// 동료에게 다음에 사 줄 것. 무기부터, 그다음 모자란 쪽
const nextFor = (w: World, id: Npc): 'weapon' | 'armor' | null => {
  const [a, b] = [gearOf(w, id, 'weapon'), gearOf(w, id, 'armor')];
  return a <= b && a < PRICE.length ? 'weapon' : b < PRICE.length ? 'armor' : null;
};
const REST = 8; // 시킨 일이 끝나고 스스로 움직이기까지(실제 초)
const SIT = 30;
const FIGHTING = '싸우는 중이에요. 물러나려면 후퇴를 누르세요.';
const FAR = '멀리 가 버렸어요.';
const SHUT = '다들 자고 있어요.';
const ACT: Record<Kind, UseAct | null> = { bed: 'sleep', long: 'sit', small: 'sit', bench: 'sit', pot: 'eat', counter: 'eat', dummy: 'train', stall: 'browse', board: 'work', keg: null, plot: null, barn: null, house: null, cottage: null, deco: null, oven: null, anvil: null, rack: 'browse', desk: null };
const NAME: Record<UseAct, string> = { sit: '앉아 있기', eat: '밥 먹기', sleep: '잠자기', train: '훈련하기', work: '일하기', browse: '구경하기', help: '짓는 일 거들기' };
const GO: Record<PlaceId, string> = { home: '집에 들어가기', upstairs: '2층으로 올라가기', tavern: '주점에 들어가기', village: '마을로 나가기', farm: '밭으로 나가기', meadow: '초원으로 나가기', cave1: '던전에 들어가기', cave2: '2층으로 내려가기', cave3: '3층으로 내려가기', cave4: '4층으로 내려가기', cave5: '5층으로 내려가기', house1: '들어가기', house2: '들어가기', house3: '들어가기', nest1: '들어가기', nest2: '들어가기', nest3: '들어가기', nest4: '들어가기', nest5: '들어가기', shop1: '들어가기', shop2: '들어가기' };

const furn = (w: World, id: number) => w.furn.find((f) => f.id === id);
const other = (w: World, id: Npc) => w.people.find((p) => p.id === id)!;
const open = (f: Furn) => f.by.some((b) => !b || b === 'me'); // 내가 쓰던 자리는 다시 쓸 수 있다

// 지금 못 하는 이유. 할 수 있으면 null
function why(w: World, o: Order): string | null {
  const m = me(w)!;
  if (o.k === 'look') return w.ev.on?.step === 'on' ? null : '지금 벌어진 일이 없어요.';
  if (o.k === 'go') {
    if (wild(o.to) && w.hurt) return '다친 데가 나을 때까지는 쉬어야 해요.';
    if (isCave(o.to) && shut(w, o.to)) return CLOSED;
    if (isShop(o.to) && shut(w, o.to)) return shopAt(w, o.to)?.open ? FIRE.shut : '아직 문을 열지 않았어요.';
    const r = isHouse(o.to) ? residents(w, o.to).filter((q) => !q.hidden) : [];
    return r.length && r.every(asleep) ? SHUT : null;
  }
  if (o.k === 'fight') return w.foes.some((f) => f.id === o.foe && f.place === m.place) ? null : '이미 없어졌어요.';
  if (o.k === 'soup') { const q = w.mates[o.to]; return !q?.hurt ? '다치지 않았어요.' : q.soup === q.hurt ? '벌써 다녀왔어요.' : null; }
  if (o.k === 'walk') return m.place === o.place && walkable(grid(w, o.place), o.x, o.z) ? null : '거기로는 갈 수 없어요.';
  if (o.k === 'talk' || o.k === 'deal') {
    if (w.gone[o.to]) return '마을을 떠났어요.'; // 어귀로 걷는 중이거나 이미 없다
    const q = other(w, o.to);
    if (o.k === 'deal' && o.d === 'part') return w.party.includes(o.to) ? null : '동료가 아니에요.';
    if (q.hidden || q.place !== m.place) return FAR;
    if (asleep(q)) return ASLEEP;
    if (busy(q)) return '지금은 바빠 보여요.';
    if (o.k === 'deal') return dealWhy(w, m, q, o.d);
    return metLately(w, m, q) ? '방금 이야기했어요.' : null;
  }
  const f = furn(w, o.f);
  if (!f || f.place !== m.place) return '여기서는 할 수 없어요.';
  if (scorched(w, f)) return FIRE.burnt;
  if (o.k === 'feast') return w.ev.feast === w.day ? '오늘은 벌써 한턱냈어요.' : w.gold < o.n ? '은화가 모자라요.' : null;
  if (o.k === 'farm') return choreWhy(w, f, o.d);
  if (o.k === 'give') return giveWhy(w, o.what) ?? (open(f) ? null : '다른 사람이 쓰고 있어요.');
  if (o.k === 'prep') return prepWhy(w, o.pack) ?? (open(f) ? null : '다른 사람이 쓰고 있어요.');
  if (o.k === 'pack') return packWhy(w) ?? (open(f) ? null : '다른 사람이 쓰고 있어요.');
  if (o.k === 'sell') return !worth(w) ? '팔 것이 없어요.' : open(f) ? null : '다른 사람이 쓰고 있어요.';
  if (o.k === 'fix') return mendWhy(w) ?? (open(f) ? null : '다른 사람이 쓰고 있어요.');
  if (o.k === 'robe') return w.closet.includes(o.job) ? '이미 있는 옷이에요.' : w.gold < OUTFIT ? '은화가 모자라요.' : open(f) ? null : '다른 사람이 쓰고 있어요.';
  if (o.k === 'buy' && o.for) {
    if (!w.party.includes(o.for)) return '동료가 아니에요.';
    if (o.item === 'potion' || gearOf(w, o.for, o.item) >= PRICE.length) return '이미 가장 좋은 것을 사 줬어요.';
    return w.gold < price(w, o.item, o.for, f) ? '은화가 모자라요.' : open(f) ? null : '다른 사람이 쓰고 있어요.';
  }
  if (o.k === 'buy') {
    if (o.item === 'potion' ? w.potion >= POTIONS : w.gear[o.item] >= PRICE.length) return o.item === 'potion' ? '물약은 세 병까지 들 수 있어요.' : '이미 가장 좋은 것을 샀어요.';
    return w.gold < price(w, o.item, 'me', f) ? '은화가 모자라요.' : open(f) ? null : '다른 사람이 쓰고 있어요.';
  }
  if (o.act === 'work' && m.jobs >= 2) return '오늘 일거리는 다 했어요.';
  if (o.act === 'work' && !canWork(w, m)) return '일거리는 낮에만 있어요.';
  if (f.kind === 'counter' && w.gold < (isShop(f.place) ? BREAD : MEAL)) return '은화가 모자라요.';
  if (o.act === 'help') return null;
  return open(f) ? null : o.act === 'sit' ? '자리가 없어요.' : '다른 사람이 쓰고 있어요.';
}
export const orderWhy = why;
// 줄에 넣지 않고 바로 한다(놔두면 이루는 바람)
export const attempt = (w: World, p: Person, o: Order) => !why(w, o) && begin(w, p, o);
export function nameOfOrder(w: World, o: Order): string {
  if (o.k === 'fight') return `${J(FOES[w.foes.find((f) => f.id === o.foe)?.kind ?? 'slime'].name, '과', '와')} 싸우기`;
  if (o.k === 'soup') return `${nameOf(o.to)}에게 스프 가져다주기`;
  if (o.k === 'look') return '가 보기';
  if (o.k === 'feast') return '한턱내기';
  if (o.k === 'give') return o.what === 'coin' ? '곳간에 은화 보태기' : '곳간에 거둔 것 보태기';
  if (o.k === 'sell') return '거둔 것 모두 팔기';
  if (o.k === 'fix') return '장비 고치기';
  if (o.k === 'pack') return '도시락 싸기';
  if (o.k === 'prep') return '던전 준비하기';
  if (o.k === 'robe') return `${JOBS[o.job].name} 옷 사기`;
  if (o.k === 'farm') { const b = furn(w, o.f) && bedOf(w, furn(w, o.f)!); const c = b && b.crop; return o.d === 'dig' ? '밭 일구기' : o.d === 'again' ? '거두고 다시 심기' : o.d === 'odd' ? '수상한 씨앗 심기' : o.d === 'reap' ? (c && isOdd(c) ? (ready(w, b) ? ODD[c].pull : '거두기') : `${c ? `${CROPS[c].name} ` : ''}거두기`) : `${CROPS[o.d].name} 심기`; } // 수상한 씨앗은 다 자라기 전에는 무엇인지 모른다
  if (o.k === 'buy' && o.for && o.item !== 'potion') return `${nameOf(o.for)}에게 ${GOODS[o.item]} 사 주기`;
  if (o.k === 'buy') return `${o.item === 'potion' ? '물약' : GOODS[o.item]} 사기`;
  if (o.k === 'go' && o.to === 'village' && wild(me(w)!.place)) return '마을로 돌아가기';
  if (o.k === 'go' && o.to === 'meadow' && me(w)!.place === 'cave1') return '던전에서 나가기';
  if (o.k === 'go' && isCave(o.to) && isCave(me(w)!.place) && depthOf(o.to) < depthOf(me(w)!.place as Cave)) return `${depthOf(o.to)}층으로 올라가기`;
  if (o.k === 'go' && o.to === 'home' && me(w)!.place === 'upstairs') return '1층으로 내려가기';
  if (o.k === 'deal') {
    const n = nameOf(o.to);
    return { meal: `${J(n, '과', '와')} 같이 밥 먹기`, gift: `${n}에게 선물하기`, ask: `${n}에게 파티 제안하기`, argue: `${n}에게 따지기`, part: `${J(n, '과', '와')} 헤어지기`, soothe: `${J(n, '을', '를')} 달래기`, hold: `${J(n, '을', '를')} 붙잡기` }[o.d];
  }
  return o.k === 'walk' ? '걸어가기' : o.k === 'go' ? GO[o.to] : o.k === 'talk' ? `${nameOf(o.to)}에게 말 걸기` : NAME[o.act];
}
// 사람에게 하는 일의 낌새. 나머지는 ''
const sense = (w: World, o: Order) => (o.k === 'farm' ? (o.d === inSeason(w) ? '제철이라 하루 일찍 자라요.' : '') : o.k === 'talk' ? feel(w, o.to, 'talk') : o.k === 'deal' && o.d !== 'part' && o.d !== 'soothe' && o.d !== 'hold' ? feel(w, o.to, o.d) : '');
// 누른 것에 할 수 있는 일
export function choices(w: World, t: Target): { text: string; order: Order; why: string | null; feel: string }[] {
  const add = (o: Order, text = nameOfOrder(w, o)) => { const no = why(w, o); return [{ text, order: o, why: no, feel: no ? '' : sense(w, o) }]; };
  if ('exit' in t) return add({ k: 'go', to: t.exit });
  if ('foe' in t) return add({ k: 'fight', foe: t.foe.id }, w.fight ? '이 녀석부터 치기' : '싸우기');
  if ('p' in t) {
    if (t.p.id === 'me' || w.gone[t.p.id as Npc]) return []; // 떠나는 사람에게는 시킬 일이 없다
    const to = t.p.id;
    const deal = (d: Deal, text: string) => add({ k: 'deal', to, d }, text);
    const feud = feudOf(w, to); // 싸우고 안 푼 사람이 있다
    return [
      ...add({ k: 'talk', to }, '말 걸기'),
      ...deal('meal', `같이 밥 먹기 · ${TREAT}닢`),
      ...deal('gift', `선물하기 · ${GIFT}닢`),
      ...(w.party.includes(to) ? deal('part', '파티에서 헤어지기') : deal('ask', '파티 제안')),
      ...(rel(w, 'me', to) < -12 ? deal('argue', '따지기') : []),
      ...(w.leave[to as Npc] ? deal('hold', '떠나지 말라고 붙잡기') : []),
      ...(feud ? deal('soothe', `${J(nameOf(feud.a === to ? feud.b : feud.a), '과', '와')} 화해시키기`) : []),
    ];
  }
  if (t.f.kind === 'plot') {
    const f = t.f;
    const b = bedOf(w, f);
    const can = (d: Chore, text?: string) => add({ k: 'farm', f: f.id, d }, text);
    if (!b) return can('dig', `밭 일구기 · ${cost(w, f, 'dig')}닢`);
    if (b.crop) return choreWhy(w, f, 'again') ? can('reap') : [...can('again'), ...can('reap', '거두기만 하기')];
    return [...(w.farm.odd ? can('odd') : []), ...crops.flatMap((c) => can(c, cost(w, f, c) ? `${CROPS[c].name} 심기 · ${cost(w, f, c)}닢` : `${CROPS[c].name} 다시 심기 · 공짜`))];
  }
  if (t.f.kind === 'barn') return [...add({ k: 'give', f: t.f.id, what: 'coin' }, '은화 10닢 보태기'), ...(worth(w) ? add({ k: 'give', f: t.f.id, what: 'crop' }, '거둔 것 모두 보태기') : [])];
  const n = nestOf(w, t.f);
  if (t.f.kind === 'cottage') return n && !n[1].in ? add({ k: 'use', f: t.f.id, act: 'help' }, '한 시간 거들기') : [];
  const b = builtOf(w, t.f);
  if (b && !b.open) return add({ k: 'use', f: t.f.id, act: 'help' }, '한 시간 거들기');
  const f = t.f;
  const rich = isShop(f.place); // 빵집 계산대에서 팔면 더 받는다
  const sells = worth(w) ? add({ k: 'sell', f: f.id }, `거둔 것 모두 팔기 · ${worth(w, rich)}닢`) : [];
  const buys = (items: Item[]) => [...items.filter((item) => item === 'potion' || w.gear[item] < PRICE.length).flatMap((item) => add({ k: 'buy', f: f.id, item }, `${goods(w, item)} 사기 · ${price(w, item, 'me', f)}닢`)),
    ...w.party.flatMap((id) => { const item = nextFor(w, id); return item ? add({ k: 'buy', f: f.id, item, for: id }, `${nameOf(id)}에게 ${goods(w, item, id)} 사 주기 · ${price(w, item, id, f)}닢`) : []; })];
  if (f.kind === 'rack') return [...add({ k: 'use', f: f.id, act: 'browse' }), ...buys(['weapon', 'armor']), ...(fixCost(w, true) ? add({ k: 'fix', f: f.id }, `장비 고치기 · ${fixCost(w, true)}닢`) : [])];
  if (f.kind === 'counter' && rich) return [...add({ k: 'use', f: f.id, act: 'eat' }, `빵 사 먹기 · ${BREAD}닢`), ...sells];
  const act = ACT[t.f.kind];
  if (!act || (act === 'sleep' && (isHouse(t.f.place) || isShop(t.f.place)))) return []; // 남의 집 침대는 집주인 자리, 여관 침대는 묵는 사람 자리다
  const o: Order = { k: 'use', f: t.f.id, act };
  const robes = keys(JOBS).filter((job) => !w.closet.includes(job)).flatMap((job) => add({ k: 'robe', f: t.f.id, job }, `${JOBS[job].name} 옷 사기 · ${OUTFIT}닢`));
  if (t.f.kind === 'stall') return [...add(o), ...sells, ...buys(['potion', 'weapon', 'armor']), ...robes];
  if (t.f.kind === 'pot' && crops.some((c) => w.farm.bag[c])) return [...add(o, '스프 떠먹기'), ...add({ k: 'pack', f: t.f.id }, '거둔 것으로 도시락 싸기')];
  if (t.f.kind === 'counter' && guests(w).length >= 2) { const n = FEAST * (guests(w).length + 1); return [...add(o, `밥 사 먹기 · ${MEAL}닢`), ...add({ k: 'feast', f: t.f.id, n }, `한턱내기 · ${n}닢`)]; }
  return add(o, t.f.kind === 'counter' ? `밥 사 먹기 · ${MEAL}닢` : t.f.kind === 'board' ? `두 시간 일하고 ${WAGE}닢 받기` : t.f.kind === 'pot' ? '스프 떠먹기' : undefined);
}

// ── 한턱내기 ──
const FEAST = 4; // 한 사람 몫
const FED = 30;
// 주점에 나 말고 있는 사람
const guests = (w: World) => { const m = me(w)!; return m.place === 'tavern' ? w.people.filter((p) => p.id !== 'me' && !p.hidden && p.place === 'tavern') : []; };
function feast(w: World, n: number): boolean {
  const all = guests(w);
  if (all.length < 2) { w.note = '사람들이 다 가 버렸어요.'; return false; }
  w.gold -= n;
  w.ev.feast = w.day;
  const m = me(w)!;
  m.food = Math.min(100, m.food + FED);
  for (const p of all) { p.food = Math.min(100, p.food + FED); bond(w, 'me', p.id, 4); }
  const names = all.map((p) => nameOf(p.id));
  log(w, `주점에서 한턱냈다. ${J(names.join(', '), '과', '와')} 함께 먹었다.`, ['me', ...all.map((p) => p.id)], 1);
  note(w, 'treat', 'me', { b: all[0].id, to: all.map((p) => p.id) });
  did(w, 'feast');
  return true;
}
const CLOSED = '아직 길이 열리지 않았어요.';
// 지도에서 고를 수 있는 곳. 가 본 곳만 가고, 던전 2층부터는 걸어서만 간다. 열리지 않은 층은 지도에 없다
export function atlas(w: World): { to: PlaceId; why: string | null }[] {
  const m = me(w)!;
  return (Object.keys(PLACES) as PlaceId[]).filter((to) => !isHouse(to) && !isShop(to) && to !== 'upstairs' && !(isCave(to) && shut(w, to))).map((to) => ({
    to,
    why: to === m.place ? '지금 여기 있어요.' : !w.been.includes(to) ? '아직 가 본 적이 없어요.' : isCave(to) && to !== 'cave1' ? '걸어서만 갈 수 있어요.' : why(w, { k: 'go', to }),
  }));
}
// 줄에 넣는다. 못 넣으면 이유를 돌려준다
export function order(w: World, o: Order): string | null {
  if (w.fight) {
    const f = o.k === 'fight' && w.foes.find((q) => q.id === o.foe);
    if (!f) return FIGHTING;
    f.mad = true;
    for (const s of Object.values(w.fight.side)) Object.assign(s!, { foe: f.id, pick: true }); // 다 같이 그 녀석부터 친다
    return null;
  }
  if (w.orders.length >= MAX) return '네 가지까지만 시킬 수 있어요.';
  const no = w.orders.length ? null : why(w, o); // 앞에 할 일이 있으면 그때 가서 다시 본다
  if (no) return no;
  if (!w.busy) stop(w, me(w)!); // 스스로 하던 일은 그만둔다
  w.orders.push(o);
  return null;
}
// 땅을 누르면 걷는다. 거듭 누르면 쌓지 않고 마지막에 누른 곳으로 바꾸되, 못 가는 곳이면 가던 길을 그대로 간다
export function walkHere(w: World, x: number, z: number): string | null {
  if (w.fight) return FIGHTING;
  const o: Order = { k: 'walk', place: me(w)!.place, x, z };
  const no = why(w, o);
  if (no) return no;
  const l = w.orders.length - 1;
  if (w.orders[l]?.k === 'walk') cancel(w, l);
  return order(w, o);
}
export function cancel(w: World, i: number): void {
  if (i === 0 && w.busy) { stop(w, me(w)!); w.busy = false; w.idle = 0; }
  w.orders.splice(i, 1);
}

// 할 일이 없을 때마다 부른다. 시킨 일이 있거나 잠시 기다리는 중이면 true
export function next(w: World, p: Person): boolean {
  if (w.busy) { w.orders.shift(); w.busy = false; w.idle = 0; }
  while (w.orders.length) {
    const no = why(w, w.orders[0]) ?? (begin(w, p, w.orders[0]) ? null : '거기로는 갈 수 없어요.');
    if (!no) return (w.busy = true);
    w.note = no;
    w.idle = 0;
    w.orders.shift();
  }
  w.idle += DT;
  return w.idle < REST;
}
// 동료에게 장비를 사 준다. 사이가 6 오르고, 곁에 있으면 고맙다고 한다
function gift(w: World, id: Npc, item: 'weapon' | 'armor', f: Furn): void {
  const what = goods(w, item, id);
  w.gold -= price(w, item, id, f);
  const o = mate(w, id);
  o[item] = gearOf(w, id, item) + 1;
  if (o.worn) o.worn[item] = 0; // 새것이다
  if (item === 'armor') o.hp += 8;
  const q = other(w, id);
  const from = rel(w, 'me', id);
  bond(w, 'me', id, 6);
  cheer(w, q, from);
  if (!q.hidden && q.place === me(w)!.place) q.later = { t: 1.2, text: DEAL[id].gift, to: 'me', tone: 1 };
  log(w, `${nameOf(id)}에게 ${J(what, '을', '를')} 사 주었다.`, ['me', id], 1);
  note(w, 'gift', 'me', { b: id });
}
// 다친 동료에게 국을 가져다준다. 사이가 10 오르고 조금 낫는다
function bring(w: World, id: Npc): void {
  const o = w.mates[id];
  if (!o?.hurt || o.soup === o.hurt) return;
  o.soup = o.hurt;
  const from = rel(w, 'me', id);
  bond(w, 'me', id, 10);
  cheer(w, other(w, id), from);
  setHp(w, id, hpOf(w, id) + maxHpOf(w, id) / 4);
  log(w, `${nameOf(id)}에게 스프를 가져다주었다.`, ['me', id], 1);
  note(w, 'soup', 'me', { b: id });
}
function begin(w: World, p: Person, o: Order): boolean {
  if (o.k === 'walk') return walkTo(w, p, [o.x, o.z]);
  if (o.k === 'go') return p.place === o.to || travel(w, p, o.to);
  if (o.k === 'look') return look(w, p);
  if (o.k === 'soup') {
    if (p.place !== 'village' && !travel(w, p, 'village')) return false;
    p.steps.push({ k: 'do', run() { // 마을에 닿은 뒤에 동료의 집 문 앞까지 간다
      if (walkTo(w, p, homeOf(w, o.to))) p.steps.push({ k: 'stay', anim: 'talk', dur: 3, icon: '🍲', start: () => say(p, BRING) }, { k: 'do', run() { bring(w, o.to); mark(p, '💖'); } });
    } });
    return true;
  }
  if (o.k === 'fight') { const f = w.foes.find((q) => q.id === o.foe)!; return walkTo(w, p, [Math.floor(f.x), Math.floor(f.z)]); }
  if (o.k === 'talk' || o.k === 'deal') {
    const q = other(w, o.to);
    const lost = () => { w.note = why(w, o) ?? FAR; };
    if (o.k === 'talk') return approach(w, p, q, () => greet(w, p, q), lost);
    if (o.d === 'part') { p.steps.push({ k: 'do', run: () => dealt(w, p, q, 'part') }); return true; }
    return approach(w, p, q, () => { const no = dealWhy(w, p, q, o.d, true); if (no) w.note = no; else dealt(w, p, q, o.d); }, lost);
  }
  const f = furn(w, o.f)!;
  if (o.k === 'farm') return chore(w, p, f, o.d);
  if (o.k === 'give') return give(w, p, o.what);
  if (o.k === 'sell') return sell(w, p, f);
  if (o.k === 'fix') { const i = f.by.findIndex((b) => !b); return i >= 0 && go(w, p, f, i, { anim: 'use', dur: 1.5, hold: 'weapon', icon: '🔨', done: () => mark(p, mend(w) ? '✨' : '😥') }); }
  if (o.k === 'feast') {
    const i = f.by.findIndex((b) => !b || b === 'me');
    return i >= 0 && go(w, p, f, i, { anim: 'use', dur: 2, icon: '🍻', done: () => mark(p, !why(w, o) && feast(w, o.n) ? '🎉' : '😥') });
  }
  if (o.k === 'prep') {
    const i = f.by.findIndex((b) => !b);
    return i >= 0 && go(w, p, f, i, { anim: 'use', dur: 1.5, icon: '🛒', done: () => mark(p, !why(w, o) && buy(w, o.pack) ? '🎒' : '😥') });
  }
  if (o.k === 'pack') {
    const i = f.by.findIndex((b) => !b);
    return i >= 0 && go(w, p, f, i, { anim: 'use', dur: 3, icon: '🍱', done: () => mark(p, !why(w, o) && pack(w) ? '😋' : '😥') });
  }
  if (o.k === 'robe') {
    const i = f.by.findIndex((b) => !b);
    return i >= 0 && go(w, p, f, i, { anim: 'use', dur: 1.5, icon: '🛒', done() {
      if (why(w, o)) return mark(p, '😥');
      mark(p, '👕');
      w.gold -= OUTFIT;
      w.closet.push(o.job);
      w.hero!.outfit = o.job;
      log(w, `${JOBS[o.job].name} 옷을 사 입었다.`, ['me'], 1);
      did(w, 'robe');
    } });
  }
  if (o.k === 'buy') {
    const i = f.by.findIndex((b) => !b);
    return i >= 0 && go(w, p, f, i, { anim: 'use', dur: 1.5, icon: '🛒', done() {
      if (why(w, o)) return mark(p, '😥');
      mark(p, o.for ? '🎁' : GOT[o.item]);
      if (o.for) return gift(w, o.for, o.item as 'weapon' | 'armor', f);
      const what = goods(w, o.item);
      w.gold -= price(w, o.item, 'me', f);
      if (o.item === 'potion') w.potion++; else { w.gear[o.item]++; w.worn[o.item] = 0; } // 새것이다
      if (o.item === 'armor') w.hp += 8;
      log(w, `${isShop(f.place) ? placeName(w, f.place) : label(w, f)?.[0] ?? '시장'}에서 ${o.item === 'potion' ? '물약 한 병을' : J(what, '을', '를')} 샀다.`, ['me'], 1);
    } });
  }
  switch (o.act) {
    case 'sit': {
      const i = f.by.map((b, n) => ({ b, n, s: slot(f, n) })).filter((a) => !a.b).sort((a, b) => Math.hypot(a.s.x - p.x, a.s.z - p.z) - Math.hypot(b.s.x - p.x, b.s.z - p.z))[0]?.n;
      if (i === undefined || !go(w, p, f, i, { anim: 'sit', dur: SIT })) return false;
      p.seat = slot(f, i);
      return true;
    }
    case 'eat': return serve(w, p, false, f);
    case 'sleep': return sleep(w, p);
    case 'train': return train(w, p, f);
    case 'work': return work(w, p, f);
    case 'browse': return browse(w, p, f);
    case 'help': return f.kind === 'cottage' ? pitch(w, p, f) : help(w, p, f);
  }
}
