// 내 집 꾸미기: 놓을 수 있는지, 더하기·옮기기·돌리기·치우기, 벽지와 바닥재, 초안. 물건 표는 decor.ts
// 꾸미는 동안 w.furn을 바로 고치고, 연 때의 모습(was)으로 되돌릴 수 있게 들고 있다
import { did } from './aim';
import { COZY, FLOORS, ITEMS, TIERS, WALLS, flat, type Item, type ItemId } from '../data/decor';
import { KINDS } from '../data/furniture';
import { PLACES } from '../data/places';
import { at, stop } from './act';
import { furnish, homeItems, lift, piece, stow, type Floor, type Placed } from './home';
import { J, bedroom, grid, log, ours, sizeOf, slot, type Furn, type World } from './world';

export type Draft = { was: { items: Placed[]; bag: Record<string, number>; wall: string; floor: string }; bought: Partial<Record<ItemId, number>> };
const NO = '여기에는 놓을 수 없어요.';
const BLOCKED = '길이 막혀요.';
const PAINTS = { wall: WALLS, floor: FLOORS };

export const begin = (w: World): Draft => ({ was: { items: homeItems(w), bag: { ...w.home.bag }, wall: w.home.wall, floor: w.home.floor }, bought: {} });
// 산 물건 값 + 연 때 없던 벽지·바닥재 값. 벽지를 여러 번 바꿔 봐도 마지막 것만 낸다
export function cost(w: World, d: Draft): number {
  const items = (Object.entries(d.bought) as [ItemId, number][]).reduce((n, [k, c]) => n + ITEMS[k].price * c, 0);
  const paint = (part: 'wall' | 'floor') => { const id = w.home[part]; return id && !d.was.bag[`${part}:${id}`] ? PAINTS[part][id].price : 0; };
  return items + paint('wall') + paint('floor');
}
const doors = (w: World, place: Floor) => PLACES[place].exits.filter((e) => (e.tier ?? 0) <= w.home.tier).map((e) => e.cell);
const dims = (k: ItemId, r: number): [number, number] => (r % 2 ? [ITEMS[k].d, ITEMS[k].w] : [ITEMS[k].w, ITEMS[k].d]);
const cells = (x: number, z: number, [a, b]: [number, number]) => Array.from({ length: a * b }, (_, i): [number, number] => [x + (i % a), z + Math.floor(i / a)]);
const overlap = (f: Furn, x: number, z: number, [a, b]: [number, number]) => { const [c, d] = dims(f.item!, f.r); return f.x < x + a && x < f.x + c && f.z < z + b && z < f.z + d; };

// 자리와 상관없는 까닭: 단계, 층
function rule(w: World, k: ItemId, place: Floor): string | null {
  const it = ITEMS[k];
  if (it.tier > w.home.tier) return `${TIERS[it.tier - 1].name}부터 놓을 수 있어요.`;
  if (it.sort === 'bed' && place !== bedroom(w)) return w.home.tier >= 3 ? '침대는 2층 침실에 놓아요.' : NO;
  if (it.sort === 'kitchen' && place !== 'home') return '부엌은 1층에 놓아요.';
  return null;
}
// 놓을 수 있으면 null, 아니면 화면에 쓸 까닭. self: 옮기는 중인 가구(자기 자리는 비어 있다고 본다)
export function why(w: World, k: ItemId, place: Floor, x: number, z: number, r: number, self?: Furn): string | null {
  const no = rule(w, k, place);
  if (no) return no;
  const it = ITEMS[k];
  const [sw, sh] = sizeOf(w, place);
  const size = dims(k, r);
  if (x < 0 || z < 0 || x + size[0] > sw || z + size[1] > sh) return NO;
  const others = w.furn.filter((f) => f.place === place && f !== self);
  const solid = [...PLACES[place].solid, ...(place === 'home' ? TIERS[w.home.tier - 1].solid ?? [] : [])];
  const under = (cx: number, cz: number) => solid.some(([sx, sz, a, b]) => cx >= sx && cx < sx + a && cz >= sz && cz < sz + b);
  // 벽걸이: 뒷벽(r 0, z 0)이나 왼벽(r 1, x 0). 문과 막는 칸과 다른 벽걸이 위에는 안 붙는다
  if (it.hang) {
    if (r % 2 ? x !== 0 : z !== 0) return NO;
    if (doors(w, place).some(([dx, dz]) => dx === x && dz === z) || under(x, z)) return NO;
    return others.some((f) => f.item && ITEMS[f.item].hang && f.r % 2 === r % 2 && overlap(f, x, z, size)) ? NO : null;
  }
  if (it.sort === 'rug') return others.some((f) => f.item && ITEMS[f.item].sort === 'rug' && overlap(f, x, z, size)) ? NO : null;
  const g = grid(w, place);
  if (self && !flat(self.item!)) for (const [cx, cz] of cells(self.x, self.z, dims(self.item!, self.r))) g.blocked[cz * g.w + cx] = 0;
  const mine = cells(x, z, size);
  if (mine.some(([cx, cz]) => g.blocked[cz * g.w + cx])) return NO;
  if (mine.some(([cx, cz]) => cz <= 1 && doors(w, place).some(([dx, dz]) => dx === cx && dz === 0))) return '문 앞은 비워 두어야 해요.';
  for (const [cx, cz] of mine) g.blocked[cz * g.w + cx] = 1;
  // 길: 문에서 걸을 수 있는 칸이 모두 닿고, 가구마다 앉거나 서는 칸이 걸을 수 있어야 한다
  const open = (cx: number, cz: number) => cx >= 0 && cz >= 0 && cx < g.w && cz < g.h && !g.blocked[cz * g.w + cx];
  const temp: Furn = { id: -1, place, kind: it.kind, x, z, r, by: [], item: k };
  for (const f of [...others, temp]) for (let i = 0; i < KINDS[f.kind].slots.length; i++) if (!open(...slot(f, i).cell)) return BLOCKED;
  const [d0] = doors(w, place);
  const seen = new Uint8Array(g.w * g.h);
  const todo: [number, number][] = [d0];
  seen[d0[1] * g.w + d0[0]] = 1;
  while (todo.length) {
    const [cx, cz] = todo.pop()!;
    for (const [nx, nz] of [[cx + 1, cz], [cx - 1, cz], [cx, cz + 1], [cx, cz - 1]] as [number, number][]) if (open(nx, nz) && !seen[nz * g.w + nx]) { seen[nz * g.w + nx] = 1; todo.push([nx, nz]); }
  }
  for (let i = 0; i < g.w * g.h; i++) if (!g.blocked[i] && !seen[i]) return BLOCKED;
  return null;
}
// 막힌 칸에 선 사람은 가장 가까운 빈칸으로 비킨다
function shove(w: World, place: Floor): void {
  const g = grid(w, place);
  for (const p of w.people) {
    if (p.place !== place || p.hidden || p.on) continue;
    const [cx, cz] = at(p);
    if (!g.blocked[cz * g.w + cx]) continue;
    let best = -1;
    for (let i = 0; i < g.w * g.h; i++) if (!g.blocked[i] && (best < 0 || Math.hypot((i % g.w) - cx, Math.floor(i / g.w) - cz) < Math.hypot((best % g.w) - cx, Math.floor(best / g.w) - cz))) best = i;
    if (best < 0) continue;
    stop(w, p);
    p.x = (best % g.w) + 0.5;
    p.z = Math.floor(best / g.w) + 0.5;
  }
}
// 방 가운데에서 가까운, 놓을 수 있는 자리
export function spot(w: World, k: ItemId, place: Floor): [x: number, z: number, r: number] | null {
  const [sw, sh] = sizeOf(w, place);
  let best: [number, number, number, number] | null = null;
  for (let r = 0; r < 2; r++)
    for (let z = 0; z < sh; z++)
      for (let x = 0; x < sw; x++) {
        const [a, b] = dims(k, r);
        const far = Math.hypot(x + a / 2 - sw / 2, z + b / 2 - sh / 2);
        if ((!best || far < best[3]) && !why(w, k, place, x, z, r)) best = [x, z, r, far];
      }
  return best && [best[0], best[1], best[2]];
}
// 창고에 있으면 꺼내고 없으면 산다. 방 가운데에서 가까운 빈자리에 놓는다
export function add(w: World, d: Draft, k: ItemId, place: Floor): Furn | string {
  const no = rule(w, k, place);
  if (no) return no;
  const best = spot(w, k, place);
  if (!best) return '놓을 자리가 없어요.';
  if (w.home.bag[k]) w.home.bag[k]--;
  else if ((ITEMS[k] as Item).gift) return '받아야 생기는 물건이에요.';
  else d.bought[k] = (d.bought[k] ?? 0) + 1;
  const f = piece(w, { k, place, x: best[0], z: best[1], r: best[2] });
  shove(w, place);
  return f;
}
export function move(w: World, f: Furn, x: number, z: number, r: number): string | null {
  const no = why(w, f.item!, f.place as Floor, x, z, r, f);
  if (no) return no;
  for (const id of f.by) { const q = id && w.people.find((p) => p.id === id); if (q) stop(w, q); }
  Object.assign(f, { x, z, r });
  shove(w, f.place as Floor);
  return null;
}
// 돌린다. 벽걸이는 뒷벽과 왼벽을 오간다
export function turn(w: World, f: Furn): string | null {
  if (ITEMS[f.item!].hang) {
    const [sw, sh] = sizeOf(w, f.place);
    const to: [number, number, number] = f.r % 2 ? [Math.min(f.z, sw - 1), 0, 0] : [0, Math.min(f.x, sh - 1), 1];
    if (!move(w, f, ...to)) return null;
  } else for (let k = 1; k < 4; k++) if (!move(w, f, f.x, f.z, (f.r + k) % 4)) return null;
  return '자리가 좁아서 돌릴 수 없어요.';
}
// 창고로 치운다. 이번에 산 것이면 덜 사는 것으로 친다. 침대와 부엌은 하나씩 남긴다
export function remove(w: World, d: Draft, f: Furn): string | null {
  const k = f.item!;
  const sort = ITEMS[k].sort;
  if ((sort === 'bed' || sort === 'kitchen') && w.furn.filter((g) => ours(g.place) && g.item && ITEMS[g.item].sort === sort).length < 2) return sort === 'bed' ? '침대는 하나 있어야 해요.' : '부엌은 하나 있어야 해요.';
  if (d.bought[k]) { d.bought[k]!--; lift(w, f); } else stow(w, f);
  return null;
}
export function paint(w: World, _d: Draft, part: 'wall' | 'floor', id: string): string | null {
  const t = PAINTS[part][id]?.tier ?? 9;
  if (t > w.home.tier) return `${TIERS[Math.min(t, TIERS.length) - 1].name}부터 쓸 수 있어요.`;
  w.home[part] = id;
  return null;
}
export function finish(w: World, d: Draft): string | null {
  const n = cost(w, d);
  if (w.gold < n) return '은화가 모자라요.';
  w.gold -= n;
  if (n > 0) did(w, 'item');
  for (const part of ['wall', 'floor'] as const) if (w.home[part]) w.home.bag[`${part}:${w.home[part]}`] = 1;
  if (JSON.stringify(homeItems(w)) !== JSON.stringify(d.was.items) || w.home.wall !== d.was.wall || w.home.floor !== d.was.floor) log(w, '집을 꾸몄다.', ['me'], 1);
  return null;
}
export function cancel(w: World, d: Draft): void {
  if (JSON.stringify(homeItems(w)) !== JSON.stringify(d.was.items)) { // 바꾼 것이 없으면 쓰던 사람을 일으키지 않는다
    furnish(w, d.was.items);
    shove(w, 'home');
    shove(w, 'upstairs');
  }
  Object.assign(w.home, { bag: { ...d.was.bag }, wall: d.was.wall, floor: d.was.floor });
}
// 서랍 단추 아래에 쓰는 짧은 줄
export function shelf(w: World, k: ItemId): string {
  const it = ITEMS[k];
  if (it.tier > w.home.tier) return `${TIERS[it.tier - 1].name}부터`;
  const n = w.home.bag[k] ?? 0;
  return n ? `창고 ${n}개` : it.price ? `${it.price}닢` : (it as Item).gift ? '받은 것' : '공짜';
}

// ── 효능: 무엇을 가졌는지로만 정한다 ──
const placed = (w: World) => w.furn.filter((f) => ours(f.place) && f.item).map((f) => ITEMS[f.item!]);
// 예쁨 합. 같은 물건은 첫째 1배, 둘째 0.5배, 셋째부터 0. 벽지와 바닥재를 더한다
export function cozy(w: World): number {
  const n: Record<string, number> = {};
  let sum = WALLS[w.home.wall].pretty + FLOORS[w.home.floor].pretty;
  for (const f of w.furn) if (ours(f.place) && f.item) { const c = (n[f.item] = (n[f.item] ?? 0) + 1); sum += ITEMS[f.item].pretty * (c === 1 ? 1 : c === 2 ? 0.5 : 0); }
  return sum;
}
export const rank = (n: number): number => COZY.findLastIndex((c) => n >= c.at);
export const cozyTier = (w: World): number => rank(cozy(w));
// 꾸미기 머리의 한 줄: 다음 아늑함 단계까지 얼마나 남았나
export function cozyNote(w: World): string {
  const next = COZY[cozyTier(w) + 1];
  return next ? `아늑함이 ${Math.ceil(next.at - cozy(w))} 더 모이면 ${J(next.name, '이', '가')} 돼요.` : '가장 아늑한 집이에요.';
}
export const bedRate = (w: World): number => Math.max(1, ...placed(w).map((i) => i.bed ?? 1));
export const cookRate = (w: World): number => Math.max(1, ...placed(w).map((i) => i.cook ?? 1));
