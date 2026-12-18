// 내 집 늘리기: 조건, 맡기기, 집 짓는 날. 단계와 값은 decor.ts, 재료는 mats.ts의 표만 돈다
import type { Npc } from '../data/folk';
import { ITEMS, TIERS, isItem, type ItemId } from '../data/decor';
import { spot } from './deco';
import { KINDS } from '../data/furniture';
import { MATS, type Mat } from '../data/mats';
import type { Cell } from './path';
import { at, stop, travel, walkTo } from './act';
import { away } from './band';
import { PLACES } from '../data/places';
import { J, bond, hour, living, log, names, ours, rel, size, type Furn, type Person, type World } from './world';
import { STAGE } from './town';

export const FRIEND = 25; // 이만큼 가까워야 집 짓는 일을 도우러 온다
// 나와 친구인 사람, 가까운 차례
export const friendsOf = (w: World): Npc[] => living(w).filter((id) => rel(w, 'me', id) >= FRIEND).sort((a, b) => rel(w, 'me', b) - rel(w, 'me', a));
const next = (w: World) => TIERS[w.home.tier];

export type Lack = { text: string; ok: boolean };
// 다음 단계에 드는 것과 가진 것. 다음 단계가 없으면 null
export function lacks(w: World): Lack[] | null {
  const c = next(w)?.cost;
  if (!c) return null;
  const mats = Object.entries(c.mats) as [Mat, number][];
  const pals = friendsOf(w).length;
  return [
    { text: `${STAGE[c.stage]} 되기`, ok: w.town.stage >= c.stage },
    { text: `은화 ${w.gold}/${c.gold}닢`, ok: w.gold >= c.gold },
    ...mats.map(([k, n]) => ({ text: `${MATS[k].name} ${w.mats[k] ?? 0}/${n}${MATS[k].unit}`, ok: (w.mats[k] ?? 0) >= n })),
    { text: `친구 ${pals}/${c.hands}명`, ok: pals >= c.hands },
  ];
}
export const canCommission = (w: World): boolean => !w.home.build && !!lacks(w)?.every((l) => l.ok);
// 은화와 재료를 내고 내일을 집 짓는 날로 잡는다
export function commission(w: World): boolean {
  if (!canCommission(w)) return false;
  const t = next(w);
  const c = t.cost!;
  w.gold -= c.gold;
  for (const [k, n] of Object.entries(c.mats) as [Mat, number][]) w.mats[k] = (w.mats[k] ?? 0) - n;
  w.home.build = w.day + 1;
  log(w, `집을 ${J(t.name, '으로', '로')} 늘리기로 했다. 내일 친구들이 도와주러 온다.`, ['me'], 1);
  return true;
}

// ── 집 짓는 날 ──
export const BUILD: [from: number, to: number] = [9, 12]; // 망치질하는 때(시)
const DOOR: Cell = [4, 16]; // 마을에서 내 집 문
export const SPOTS: Cell[] = [[3, 17], [5, 17], [2, 17], [6, 17]]; // 문 앞에서 망치질하는 칸. 마지막은 내 자리
const today = (w: World) => !!w.home.build && w.day === w.home.build;
// 오늘 와서 도와줄 친구: 오늘 모험을 떠나는 사람과 다친 사람은 빼고, 가까운 차례로 일손 수만큼
export function builders(w: World): Npc[] {
  if (!today(w)) return [];
  const free = (id: Npc) => !w.mates[id]?.hurt && !away(w, id) && w.people.find((p) => p.id === id)?.hidden !== 'away';
  return friendsOf(w).filter(free).slice(0, TIERS[w.home.tier].cost!.hands);
}
// 짓는 날 망치질하러 간다. 친구와 나만. 나는 놔둘 때만(시킨 일이 먼저다)
export function hammer(w: World, p: Person): boolean {
  const h = hour(w);
  if (!today(w) || h < BUILD[0] || h >= BUILD[1]) return false;
  const i = p.id === 'me' ? SPOTS.length - 1 : builders(w).indexOf(p.id as Npc);
  if (i < 0) return false;
  if (p.place !== 'village') return travel(w, p, 'village');
  const c = SPOTS[i];
  if ((at(p)[0] !== c[0] || at(p)[1] !== c[1]) && !walkTo(w, p, c)) return false;
  p.steps.push({ k: 'stay', anim: 'use', dur: 10, mins: true, face: { x: DOOR[0] + 0.5, z: DOOR[1] + 0.5 } });
  return true;
}
// 틱마다: 짓는 날 낮 12시가 지났거나 그날이 지나갔으면(그날 꺼 두었던 저장) 집이 넓어진다
export function raiseHome(w: World): void {
  const b = w.home.build;
  if (!b || w.day < b || (w.day === b && hour(w) < BUILD[1])) return;
  const ids = builders(w);
  w.home.tier++;
  w.home.build = 0;
  settle(w);
  const ps = ids.map((id) => w.people.find((p) => p.id === id)!).filter(Boolean);
  if (ps.length) log(w, `${J(names(ps), '이', '가')} 집 짓는 걸 도와줬다.`, ['me', ...ids], 1);
  for (const id of ids) bond(w, 'me', id, 3);
  log(w, `집을 ${J(TIERS[w.home.tier - 1].name, '으로', '로')} 늘렸다.`, ['me'], 1);
}

// ── 침대 자리 ──
export const UPBED: Cell = [6, 0]; // 돌집에서 침대를 놓는 2층 침실 자리
const DOWN = PLACES.home.furn.find(([k]) => k === 'bed')!;
// 놓인 물건을 저장할 꼴로. 내 집 두 층의 가구가 곧 놓인 물건이다
export type Floor = 'home' | 'upstairs';
export type Placed = { k: ItemId; place: Floor; x: number; z: number; r: number };
export const homeItems = (w: World): Placed[] => w.furn.filter((f) => ours(f.place) && f.item).map((f) => ({ k: f.item!, place: f.place as Floor, x: f.x, z: f.z, r: f.r }));
// 쓰던 사람을 일으키고 가구를 뺀다
export function lift(w: World, f: Furn): void {
  for (const id of f.by) { const q = id && w.people.find((p) => p.id === id); if (q) stop(w, q); }
  w.furn.splice(w.furn.indexOf(f), 1);
}
// 내 집 두 층의 가구를 items로 바꾼다
export function furnish(w: World, items: Placed[]): void {
  for (const f of w.furn.filter((f) => ours(f.place))) lift(w, f);
  for (const p of items) piece(w, p);
}
// 물건 하나를 놓는다(검사 없이)
export function piece(w: World, { k, place, x, z, r }: Placed): Furn {
  const f: Furn = { id: Math.max(0, ...w.furn.map((f) => f.id)) + 1, place, kind: ITEMS[k].kind, x, z, r, by: KINDS[ITEMS[k].kind].slots.map(() => null), item: k };
  w.furn.push(f);
  return f;
}
// 치워서 창고에 넣는다
export function stow(w: World, f: Furn): void {
  lift(w, f);
  if (f.item) w.home.bag[f.item] = (w.home.bag[f.item] ?? 0) + 1;
}
const overlaps = (f: Furn, [x, z, a, b]: [number, number, number, number]) => { const [c, d] = size(f); return f.x < x + a && x < f.x + c && f.z < z + b && z < f.z + d; };
// 단계가 바뀌면:
// 침대는 돌집이면 2층 침실에, 그 밖에는 1층에 하나만 두고 남는 침대는 창고로. 누워 있던 사람은 일으킨다.
// 그 단계의 막는 칸(돌집의 계단)이나 열린 문과 그 앞 두 칸을 덮는 1층 물건은 창고로. 부엌이 창고로 갔으면 1층 빈자리에 다시 놓는다
export function settle(w: World): void {
  const [place, x, z] = w.home.tier >= 3 ? (['upstairs', ...UPBED] as const) : (['home', DOWN[1], DOWN[2]] as const);
  const [b, ...rest] = w.furn.filter((f) => f.kind === 'bed' && ours(f.place) && f.place !== place);
  for (const f of rest) stow(w, f);
  if (b && w.furn.some((f) => f.kind === 'bed' && f.place === place)) stow(w, b);
  else if (b) {
    for (const id of b.by) { const q = id && w.people.find((p) => p.id === id); if (q) stop(w, q); }
    Object.assign(b, { place, x, z });
  }
  const doors = PLACES.home.exits.filter((e) => (e.tier ?? 0) <= w.home.tier).map((e): [number, number, number, number] => [e.cell[0], 0, 1, 2]);
  for (const s of [...(TIERS[w.home.tier - 1].solid ?? []), ...doors]) for (const f of w.furn.filter((f) => f.place === 'home' && f.item && overlaps(f, s))) stow(w, f);
  if (w.furn.some((f) => ours(f.place) && f.kind === 'pot')) return;
  const k = (Object.keys(w.home.bag) as ItemId[]).find((k) => isItem(k) && w.home.bag[k] && ITEMS[k].sort === 'kitchen');
  const at = k && spot(w, k, 'home');
  if (!k || !at) return;
  w.home.bag[k]--;
  piece(w, { k, place: 'home', x: at[0], z: at[1], r: at[2] });
}
