// 밭: 뙈기마다 하나를 심어 한 번에 거둔다. 물은 안 줘도 되고, 안 거둬도 썩지 않는다
import { CROPS, type Crop } from '../data/crops';
import { find, go, travel } from './act';
import { add, cropGood, give } from './town';
import { isShop } from '../data/places';
import { marked } from './event';
import { SLIME } from '../data/events';
import { J, has, hour, log, openShop, pick, rnd, type Act, type Furn, type Person, type World } from './world';

export type Bed = { crop: Crop | null; ripe: number; seed: Crop | null }; // ripe: 다 자라는 때(t), seed: 씨를 남긴 작물(다시 심을 때 공짜)
export type Farm = { beds: (Bed | null)[]; bag: Record<Crop, number> }; // null: 아직 안 일군 뙈기, bag: 거둬서 들고 있는 뙈기 수
export const newFarm = (): Farm => ({ beds: [{ crop: null, ripe: 0, seed: null }, null, null], bag: { carrot: 0, wheat: 0, pumpkin: 0 } });
// 일구기, 거두기만, 거두고 다시 심기, 그 작물 심기
export type Chore = 'dig' | 'reap' | 'again' | Crop;

const DIG = [0, 40, 80]; // 몇째 뙈기인지에 따라 일구는 값
const MINS = { dig: 60, reap: 30, again: 45, sow: 30 }; // 드는 시간(분)
export const crops = Object.keys(CROPS) as Crop[];

const index = (w: World, f: Furn) => w.furn.filter((q) => q.kind === 'plot').indexOf(f);
export const bedOf = (w: World, f: Furn): Bed | null => w.farm.beds[index(w, f)];
export const ready = (w: World, b: Bed) => !!b.crop && w.t >= b.ripe;
// 그 일에 드는 은화
export const cost = (w: World, f: Furn, d: Chore): number =>
  d === 'dig' ? DIG[w.farm.beds.filter(Boolean).length] : d === 'reap' || d === 'again' || bedOf(w, f)?.seed === d ? 0 : CROPS[d].seed;
const DAYS = ['', '', '이틀', '사흘', '나흘', '닷새', '엿새'];
function left(w: World, b: Bed): string {
  const n = Math.floor(b.ripe / 1440) - Math.floor(w.t / 1440);
  return n < 1 ? '오늘 안에 다 자라요.' : n === 1 ? '내일이면 다 자라요.' : `${DAYS[n]} 뒤면 다 자라요.`;
}
// 지금 못 하는 이유. 할 수 있으면 null
export function choreWhy(w: World, f: Furn, d: Chore): string | null {
  const b = bedOf(w, f);
  if (d === 'dig' ? b : !b) return d === 'dig' ? '벌써 일군 밭이에요.' : '아직 안 일군 땅이에요.';
  if (b && (d === 'reap' || d === 'again')) return !b.crop ? '거둘 것이 없어요.' : ready(w, b) ? null : left(w, b);
  if (b?.crop) return '벌써 무언가 자라고 있어요.';
  if (marked(w, 'dug', (m) => m.bed === index(w, f))) return SLIME.dug;
  return w.gold < cost(w, f, d) ? '은화가 모자라요.' : null;
}
// 걸어가서 한다. 은화는 일을 마칠 때 내고, 하다가 그만두면 아무것도 바뀌지 않는다
export function chore(w: World, p: Person, f: Furn, d: Chore): boolean {
  const act: Act = { anim: 'kneel', dur: MINS[d in CROPS ? 'sow' : (d as 'dig' | 'reap' | 'again')], mins: true, done() {
    const no = choreWhy(w, f, d);
    if (no) { w.note = no; return; }
    w.gold -= cost(w, f, d);
    if (d === 'dig') {
      w.farm.beds[index(w, f)] = { crop: null, ripe: 0, seed: null };
      return log(w, '새 밭을 한 뙈기 일궜다.', ['me'], 1);
    }
    const b = bedOf(w, f)!;
    const sow = (c: Crop) => Object.assign(b, { crop: c, seed: c, ripe: w.t + CROPS[c].days * 1440 });
    if (d !== 'reap' && d !== 'again') {
      sow(d);
      return log(w, `밭에 ${J(CROPS[d].name, '을', '를')} 심었다.`, ['me']);
    }
    const c = b.crop!;
    w.farm.bag[c]++;
    b.crop = null;
    if (d === 'again') sow(c);
    log(w, `${J(CROPS[c].name, '을', '를')} ${d === 'again' ? '거두고 다시 심었다' : '거두었다'}.`, ['me'], 1);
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
  return s.length > 0 && go(w, p, ...pick(w, s), { anim: 'use', dur: 2, done() {
    const n = worth(w, rich);
    if (!n) return;
    const all = list(w);
    const good = Math.round(cropGood(w) / 3); // 팔아도 마을에 조금은 보탬이 된다
    w.gold += n;
    for (const c of crops) w.farm.bag[c] = 0;
    log(w, `${J(all, '을', '를')} 팔아 은화 ${n}닢을 받았다.`, ['me'], 1);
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
  const todo = w.furn.filter((f) => { const b = f.kind === 'plot' && bedOf(w, f); return b && (b.crop ? ready(w, b) : b.seed && !choreWhy(w, f, b.seed)); });
  if (!todo.length) return [];
  if (p.place !== 'farm') return [[45 + rnd(w) * 15, '', () => travel(w, p, 'farm')]];
  return [[70, '', () => chore(w, p, todo[0], bedOf(w, todo[0])!.crop ? 'again' : bedOf(w, todo[0])!.seed!)]];
}
