// 밭: 뙈기마다 하나를 심어 한 번에 거둔다. 물은 안 줘도 되고, 안 거둬도 썩지 않는다
import { did } from './aim';
import { CROPS, ODD, ODD_DAYS, isOdd, type Crop, type Odd } from '../data/crops';
import { find, go, travel } from './act';
import { add, cropGood, give } from './town';
import { isShop } from '../data/places';
import { marked, pal } from './event';
import { mark } from './react';
import { SLIME } from '../data/events';
import { SEASON, seasonOf } from '../data/season';
import { J, bond, has, hour, log, nameOf, openShop, pick, rnd, type Act, type Furn, type Person, type World } from './world';

export type Bed = { crop: Crop | Odd | null; ripe: number; seed: Crop | null }; // ripe: 다 자라는 때(t), seed: 씨를 남긴 작물(다시 심을 때 공짜)
export type Farm = { beds: (Bed | null)[]; bag: Record<Crop, number>; odd?: Odd }; // null: 아직 안 일군 뙈기, bag: 거둬서 들고 있는 뙈기 수, odd: 떠돌이 상인에게 산 수상한 씨앗
export const newFarm = (): Farm => ({ beds: [{ crop: null, ripe: 0, seed: null }, null, null], bag: { carrot: 0, wheat: 0, pumpkin: 0 } });
// 일구기, 거두기만, 거두고 다시 심기, 수상한 씨앗 심기, 그 작물 심기
export type Chore = 'dig' | 'reap' | 'again' | 'odd' | Crop;

const DIG = [0, 40, 80]; // 몇째 뙈기인지에 따라 일구는 값
const MINS = { dig: 60, reap: 30, again: 45, sow: 30 }; // 드는 시간(분)
export const crops = Object.keys(CROPS) as Crop[];

const index = (w: World, f: Furn) => w.furn.filter((q) => q.kind === 'plot').indexOf(f);
export const bedOf = (w: World, f: Furn): Bed | null => w.farm.beds[index(w, f)];
export const ready = (w: World, b: Bed) => !!b.crop && w.t >= b.ripe;
// 그 일에 드는 은화
export const cost = (w: World, f: Furn, d: Chore): number =>
  d === 'dig' ? DIG[w.farm.beds.filter(Boolean).length] : d === 'reap' || d === 'again' || d === 'odd' || bedOf(w, f)?.seed === d ? 0 : CROPS[d].seed;
// 제철 작물. 겨울이면 null
export const inSeason = (w: World) => SEASON[seasonOf(w.day)].crop;
const winter = (w: World) => seasonOf(w.day) === 'winter';
// 자라는 날. 동업하는 동안과 제철이면 하루씩 일찍(하루 아래로는 안 줄어든다)
const grow = (w: World, days: number, c?: Crop) => Math.max(1, days - (pal(w) ? 1 : 0) - (c && c === inSeason(w) ? 1 : 0)) * 1440;
const DAYS = ['', '', '이틀', '사흘', '나흘', '닷새', '엿새'];
function left(w: World, b: Bed): string {
  const n = Math.floor(b.ripe / 1440) - Math.floor(w.t / 1440);
  return n < 1 ? '오늘 안에 다 자라요.' : n === 1 ? '내일이면 다 자라요.' : `${DAYS[n]} 뒤면 다 자라요.`;
}
// 지금 못 하는 이유. 할 수 있으면 null
export function choreWhy(w: World, f: Furn, d: Chore): string | null {
  const b = bedOf(w, f);
  if (d === 'dig' ? b : !b) return d === 'dig' ? '벌써 일군 밭이에요.' : '아직 안 일군 땅이에요.';
  if (b && (d === 'reap' || d === 'again')) return !b.crop ? '거둘 것이 없어요.' : d === 'again' && isOdd(b.crop) ? '다시 심을 수 없어요.' : !ready(w, b) ? left(w, b) : d === 'again' && winter(w) ? '겨울에는 밭을 쉬어요.' : null;
  if (b?.crop) return '벌써 무언가 자라고 있어요.';
  if (d !== 'dig' && winter(w)) return '겨울에는 밭을 쉬어요.';
  if (d === 'odd' && !w.farm.odd) return '수상한 씨앗이 없어요.';
  if (marked(w, 'dug', (m) => m.bed === index(w, f))) return SLIME.dug;
  return w.gold < cost(w, f, d) ? '은화가 모자라요.' : null;
}
// 걸어가서 한다. 은화는 일을 마칠 때 내고, 하다가 그만두면 아무것도 바뀌지 않는다
export function chore(w: World, p: Person, f: Furn, d: Chore): boolean {
  const act: Act = { anim: 'kneel', dur: MINS[d in CROPS || d === 'odd' ? 'sow' : (d as 'dig' | 'reap' | 'again')], mins: true, done() {
    const no = choreWhy(w, f, d);
    if (no) { if (p.id === 'me') w.note = no; return; }
    const by = p.id === 'me' ? '' : `${J(nameOf(p.id), '이', '가')} `; // 동업하는 사람이 했다
    w.gold -= cost(w, f, d);
    if (!by) did(w, d === 'dig' ? 'dig' : d === 'reap' || d === 'again' ? 'reap' : 'sow', d in CROPS ? (d as Crop) : undefined);
    if (d === 'dig') {
      w.farm.beds[index(w, f)] = { crop: null, ripe: 0, seed: null };
      return log(w, '새 밭을 한 뙈기 일궜다.', ['me'], 1);
    }
    const b = bedOf(w, f)!;
    const sow = (c: Crop) => Object.assign(b, { crop: c, seed: c, ripe: w.t + grow(w, CROPS[c].days, c) });
    if (d === 'odd') {
      Object.assign(b, { crop: w.farm.odd, seed: null, ripe: w.t + grow(w, ODD_DAYS) });
      delete w.farm.odd;
      return log(w, '밭에 수상한 씨앗을 심었다.', ['me']);
    }
    if (d !== 'reap' && d !== 'again') {
      sow(d);
      return log(w, `${by}밭에 ${J(CROPS[d].name, '을', '를')} 심었다.`, ['me']);
    }
    const c = b.crop!;
    b.crop = null;
    if (isOdd(c)) {
      w.gold += ODD[c].price;
      return log(w, c === 'gold' ? `황금 당근을 거두어 은화 ${ODD.gold.price}닢을 받았다.` : `${J(ODD[c].name, '을', '를')} 뽑았다.`, ['me'], c === 'gold' ? 1 : 0);
    }
    w.farm.bag[c] += pal(w) ? 2 : 1; // 둘이 돌보면 두 배로 거둔다
    if (d === 'again') sow(c);
    log(w, `${by}${J(CROPS[c].name, '을', '를')} ${d === 'again' ? '거두고 다시 심었다' : '거두었다'}.`, ['me'], 1);
  } };
  return go(w, p, f, 0, act);
}
// ── 팔기 ──
// rich: 빵집 안에서 팔면 밀과 호박이 4분의 1 비싸다
export const worth = (w: World, rich = false) => Math.round(crops.reduce((n, c) => n + w.farm.bag[c] * CROPS[c].price * (rich && c !== 'carrot' ? 1.25 : 1), 0));
// 들고 있는 작물의 이름
export function list(w: World): string {
  const had = crops.filter((c) => w.farm.bag[c]).map((c) => CROPS[c].name);
  return had.length === 2 ? `${J(had[0], '과', '와')} ${had[1]}` : had.join(', ');
}
// 시장 노점이나 빵집 계산대에서 판다
export function sell(w: World, p: Person, f?: Furn): boolean {
  const rich = isShop(p.place);
  const s = find(w, p.place, f?.kind ?? (rich ? 'counter' : 'stall')).filter(([q]) => !f || q === f);
  return s.length > 0 && go(w, p, ...pick(w, s), { anim: 'use', dur: 2, icon: '🧺', done() {
    const n = worth(w, rich);
    if (!n) return mark(p, '😥');
    mark(p, '💰');
    const all = list(w);
    const good = Math.round(cropGood(w) / 3); // 팔아도 마을에 조금은 보탬이 된다
    const o = pal(w);
    const cut = o ? Math.round(n * o.cut) : 0; // 동업하는 사람의 몫
    w.gold += n - cut;
    for (const c of crops) w.farm.bag[c] = 0;
    did(w, 'sell');
    log(w, `${J(all, '을', '를')} 팔아 은화 ${n}닢을 받았다.`, ['me'], 1);
    if (o && cut) { bond(w, 'me', o.id, 1); log(w, `${nameOf(o.id)}에게 몫으로 ${cut}닢을 나눠 주었다.`, ['me', o.id], 1); }
    add(w, good);
  } });
}
// ── 놔두면 하는 밭일 ──
// 낮이면 다 자란 것을 거두고 남긴 씨로 다시 심는다. 거둔 것은 마을에서 팔고, 인심이 좋으면 곳간에 보탠다. 새 씨앗을 사거나 땅을 일구지는 않는다
export function tend(w: World, p: Person): [score: number, name: string, act: () => boolean][] {
  const h = hour(w);
  const bake = openShop(w, 'bakery'); // 빵집이 있으면 빵집에 판다
  if ((p.place === 'village' || (bake && p.place === bake)) && worth(w)) return [[50, '', () => (has(w, p, 'kind') ? (p.place === 'village' ? give(w, p, 'crop') : travel(w, p, 'village')) : bake && p.place !== bake ? travel(w, p, bake) : sell(w, p))]];
  if (h < 8 || h >= 17) return [];
  const todo = chores(w);
  if (!todo.length) return [];
  if (p.place !== 'farm') return [[45 + rnd(w) * 15, '', () => travel(w, p, 'farm')]];
  return [[70, '', () => chore(w, p, ...todo[0])]];
}
// 놔두면 할 밭일: 다 자란 것은 거두고 다시 심고(수상한 씨앗에서 난 것은 거두기만), 빈 뙈기에는 남긴 씨를 심는다. 빛나는 꽃은 둔다
export function chores(w: World): [Furn, Chore][] {
  return w.furn.flatMap((f): [Furn, Chore][] => {
    const b = f.kind === 'plot' && bedOf(w, f);
    if (!b) return [];
    if (b.crop) return ready(w, b) && b.crop !== 'glow' ? [[f, choreWhy(w, f, 'again') ? 'reap' : 'again']] : [];
    return b.seed && !choreWhy(w, f, b.seed) ? [[f, b.seed]] : [];
  });
}
