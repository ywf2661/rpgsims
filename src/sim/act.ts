// 몸을 움직이는 것들: 자리 맡기, 걷기, 장소 옮기기, 멈추기
import { KINDS, type Kind } from '../data/furniture';
import { PLACES, wild, type Exit, type PlaceId } from '../data/places';
import { findPath, type Cell } from './path';
import { wrap, split } from './tale';
import { lair } from './den';
import { meet } from './delve';
import { isCave } from './floor';
import { wear } from './kit';
import { DT, fact, grid, has, rel, shut, rnd, slot, type Act, type Furn, type Person, type World } from './world';

const SPEED = 2.1; // 걷는 속도(칸/초)
const ROAD = 30; // 마을과 초원, 초원과 던전 사이를 걷는 시간(분)

export const at = (p: Person): Cell => [Math.max(0, Math.min(PLACES[p.place].w - 1, Math.floor(p.x))), Math.max(0, Math.min(PLACES[p.place].h - 1, Math.floor(p.z)))];
export const asleep = (p: Person) => { const s = p.steps[0]; return !!s && 'bed' in s && !!s.bed && !!s.on; };
const here = (p: Person, q: Person) => !q.hidden && q.place === p.place;
export const near = (w: World, p: Person, r: number) => w.people.filter((q) => q !== p && here(p, q) && Math.hypot(q.x - p.x, q.z - p.z) < r);
// 빈 자리들
export const find = (w: World, place: PlaceId, kind: Kind): [Furn, number][] =>
  w.furn.filter((f) => f.kind === kind && f.place === place).flatMap((f) => f.by.flatMap((b, i): [Furn, number][] => (b ? [] : [[f, i]])));

export function walkTo(w: World, p: Person, to: Cell): boolean {
  const path = findPath(grid(w, p.place), at(p), to);
  if (path) p.steps.push({ k: 'walk', path });
  return !!path;
}
// 자리를 맡고 걸어가서 쓴다. 길이 없으면 아무것도 안 하고 false
export function go(w: World, p: Person, f: Furn, i: number, act: Act): boolean {
  if (f.place !== p.place || !walkTo(w, p, slot(f, i).cell)) return false;
  f.by[i] = p.id;
  p.steps.push({ k: 'use', f, i, ...act });
  return true;
}
// from에서 to로 가는 길에 차례로 나갈 문들(지도를 넓게 훑는다)
function route(w: World, from: PlaceId, to: PlaceId): Exit[] | null {
  const back: Partial<Record<PlaceId, [PlaceId, Exit]>> = {};
  const q = [from];
  while (q.length) {
    const at = q.shift()!;
    for (const e of PLACES[at].exits) if (e.to !== from && !back[e.to] && (e.tier ?? 0) <= w.home.tier && !shut(w, e.to)) { back[e.to] = [at, e]; q.push(e.to); } // 새 집은 이사한 뒤에, 가게는 문을 연 뒤에 열린다
  }
  if (from !== to && !back[to]) return null;
  const legs: Exit[] = [];
  for (let at = to; at !== from; at = back[at]![0]) legs.unshift(back[at]![1]);
  return legs;
}
// 문으로 걸어가 다른 장소로 간다. 바로 이어지지 않으면 사이의 장소를 거친다
// 마을과 초원, 초원과 던전 사이는 30분이 걸린다. 마을과 바깥을 오가면 이번 나들이의 셈을 비운다
export function travel(w: World, p: Person, to: PlaceId): boolean {
  let [from, cell] = [p.place, at(p)];
  const legs: Person['steps'] = [];
  for (const e of route(w, from, to) ?? []) {
    const path = findPath(grid(w, from), cell, e.cell);
    const was = from;
    if (!path) return false;
    legs.push({ k: 'walk', path }, { k: 'do', to: e.to, run() {
      Object.assign(p, { place: e.to, x: e.arrive[0] + 0.5, z: e.arrive[1] + 0.5 });
      if (p.id !== 'me') return;
      if (!w.been.includes(e.to)) w.been.push(e.to);
      if (was === 'meadow' || e.to === 'meadow') w.t += ROAD;
      if (wild(was) && !wild(e.to) && w.delve) for (const id of w.went) if (w.party.includes(id)) fact(w, `delve:${id}`); // 함께 던전에 다녀온 날
      if (wild(was) && !wild(e.to)) { wrap(w); split(w); if (w.delve) wear(w, 1); w.delve = false; } // 나들이에서 돌아왔다. 던전에 들어갔으면 장비가 닳는다
      if (isCave(e.to)) w.delve = true;
      if (wild(was) !== wild(e.to)) Object.assign(w, { trip: 0, haul: {}, pled: false, seen: [], went: [], guests: [], tale: [], deeds: [], trod: [] });
      if (wild(e.to)) w.calm = 0;
      if (isCave(e.to)) meet(w, e.to); // 그날 그 층의 일
      if (isCave(e.to) && !w.trod.includes(e.to)) { // 2층부터 이번 나들이에 처음 들어서면 주인의 방 앞에서 작전대로 쉬거나 돌아선다
        w.trod.push(e.to);
        if (e.to !== 'cave1' && !(e.to === 'cave2' && w.seen.includes('lair'))) { if (e.to === 'cave2') w.seen.push('lair'); lair(w, e.to); }
      }
    } });
    [from, cell] = [e.to, e.arrive];
  }
  if (from !== to) return false;
  p.steps.push(...legs);
  return true;
}
// 다른 사람 바로 옆 빈 칸까지 가는 길
export function beside(w: World, p: Person, q: Person): Cell[] | null {
  if (!here(p, q)) return null;
  const g = grid(w, p.place);
  const [x, z] = at(q);
  for (const [a, b] of [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [0, 2], [0, -2]]) {
    const path = findPath(g, at(p), [x + a, z + b]);
    if (path) return path;
  }
  return null;
}
// 앉을 자리: 친한 사람 옆이 좋고, 싫은 사람 옆은 피한다. 멀면 덜 좋다
export function seat(w: World, p: Person, table: boolean): [Furn, number] | null {
  let best: [Furn, number] | null = null;
  let top = -Infinity;
  const alone = has(w, p, 'quiet') ? 3 : 0;
  for (const f of w.furn) {
    if (f.place !== p.place || !KINDS[f.kind][table ? 'table' : 'seat']) continue;
    f.by.forEach((b, i) => {
      if (b) return;
      const s = slot(f, i);
      let v = -Math.hypot(s.x - p.x, s.z - p.z) * 0.6 + rnd(w) * 2;
      for (const q of w.people) {
        if (q === p || q.place !== p.place || !q.seat || Math.hypot(q.seat.x - s.x, q.seat.z - s.z) >= 2.5) continue;
        const r = rel(w, p.id, q.id);
        v += (r < -12 ? r * 0.2 : 2 + r * 0.08) * (table ? 1 : 1.6) - alone;
      }
      if (v > top) { top = v; best = [f, i]; }
    });
  }
  return best;
}
// 쓰던 자리에서 내려와 그 앞에 선다
function getOff(p: Person): void {
  if (!p.on) return;
  const [x, z] = slot(p.on.f, p.on.i).cell;
  Object.assign(p, { x: x + 0.5, z: z + 0.5 });
  p.on.f.by[p.on.i] = null;
  p.on = null;
}
// 하던 일을 그만둔다. 다음 틱에 할 일을 새로 고른다
export function stop(w: World, p: Person): void {
  getOff(p);
  for (const f of w.furn) f.by.forEach((b, i) => { if (b === p.id) f.by[i] = null; });
  Object.assign(p, { steps: [], seat: null, anim: 'idle', hold: null, bowl: false });
}

// 지금 하는 일을 한 틱만큼. min: 흐른 게임 시간(분)
export function step(p: Person, min: number): void {
  const s = p.steps[0];
  if (!s) return;
  if (s.k === 'walk') return walk(p, s);
  if (s.k === 'do') { p.steps.shift(); return s.run(); }
  if (!s.on) {
    s.on = true;
    s.left = s.dur;
    if (s.k === 'use') { const q = slot(s.f, s.i); Object.assign(p, { x: q.x, z: q.z, dir: q.dir, on: { f: s.f, i: s.i } }); }
    else if (s.face) p.dir = Math.atan2(s.face.x - p.x, s.face.z - p.z);
    p.hold = s.hold ?? null;
    s.start?.();
  }
  p.anim = s.anim;
  s.left! -= s.mins ? min : DT;
  if (s.left! > 0 || p.steps[0] !== s) return; // 하던 일이 끊겼으면 done을 부르지 않는다
  p.steps.shift();
  if (s.k === 'use') getOff(p);
  Object.assign(p, { seat: null, hold: null, anim: 'idle' });
  s.done?.();
}
function walk(p: Person, s: { path: Cell[]; i?: number }): void {
  s.i ??= 1;
  const c = s.path[s.i];
  if (!c) { p.steps.shift(); p.anim = 'idle'; return; }
  const [tx, tz] = [c[0] + 0.5, c[1] + 0.5];
  const [dx, dz] = [tx - p.x, tz - p.z];
  const d = Math.hypot(dx, dz);
  const m = SPEED * DT;
  p.anim = p.bowl ? 'carry' : 'walk';
  if (d > 0.01) p.dir = Math.atan2(dx, dz);
  if (d <= m) { p.x = tx; p.z = tz; s.i++; } else { p.x += (dx / d) * m; p.z += (dz / d) * m; }
}
