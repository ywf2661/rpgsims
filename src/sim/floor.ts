// 그날의 던전 층: 방 조각을 왼쪽에서 오른쪽으로 잇는다. 판의 시드(root), 그날(w.dawn), 층 번호의 해시로 정하고 저장하지 않는다
// w.dawn은 내가 바깥에 있는 동안 바뀌지 않으므로, 던전에 있는 동안 층이 바뀌지 않는다
import { DEN, type FoeKind } from '../data/foes';
import { DOOR_Z, FLOOR_H, FLOOR_W, PIECES, type Piece } from '../data/rooms';
import type { Cell } from './path';

export type Cave = 'cave1' | 'cave2' | 'cave3' | 'cave4' | 'cave5';
export const CAVES: Cave[] = ['cave1', 'cave2', 'cave3', 'cave4', 'cave5'];
export const isCave = (p: string | null): p is Cave => CAVES.includes(p as Cave);
export const depthOf = (p: Cave) => CAVES.indexOf(p) + 1;
// 층마다 서는 괴물(여럿 적힌 것이 자주 나온다)과 주인
const MOBS: Record<number, FoeKind[]> = { 1: ['skeleton', 'skeleton', 'bat'], 2: ['skeleton', 'bat', 'slime'], 3: ['moss', 'moss', 'venom', 'skeleton'], 4: ['dark', 'dark', 'venom', 'moss'], 5: ['dark', 'blaze', 'fire', 'fire'] };
export const BOSS: Record<number, FoeKind> = { 1: 'captain', 2: 'dragon', 3: 'mossKing', 4: 'knight', 5: 'red' };
export const FLOOR_LV: Record<number, number> = { 1: 2, 2: 3, 3: 4, 4: 5, 5: 5 }; // 그 층을 셋이 이길 만한 레벨
export const MOB_MAX = 16; // 층마다 괴물 번호 칸. 0~11은 층의 괴물과 주인, 12~14는 그날 일로 덧붙는 괴물
export const EXTRA_AT = 12;
// 던전 괴물 번호: 초원 괴물 다음부터 층과 자리로 매긴다
export const caveId = (place: Cave, i: number) => DEN.length + (depthOf(place) - 1) * MOB_MAX + i;
// 그날만의 일: 갈림길, 갇힌 모험가, 함정, 던전 상인, 맑은 샘
export type Ev = 'fork' | 'trapped' | 'trap' | 'trader' | 'spring';
export const EVENTS: Ev[] = ['fork', 'trapped', 'trap', 'trader', 'spring'];
const ODDS: Record<number, [number, number]> = { 1: [2, 3], 2: [3, 4], 3: [4, 5], 4: [5, 6], 5: [6, 7] }; // 일이 있는 날: 1층 사흘에 둘, 깊을수록 잦게

export type Floor = {
  key: string;
  pieces: string[];
  blocked: Uint8Array; // 1이면 못 걷는다(바위, 기둥, 상자)
  rocks: Cell[]; pillars: Cell[];
  decor: [kind: 'pool' | 'bones', x: number, z: number][];
  foes: [kind: FoeKind, x: number, z: number][]; // 마지막이 주인
  chest: { cell: Cell; stand: Cell } | null;
  event: Ev | null; // 그날의 일. 없으면 null
  extra: [kind: FoeKind, x: number, z: number][]; // 그날 일로 덧붙는 괴물 셋(갈림길은 앞의 둘)
};

export function hash(...xs: (number | string)[]): number {
  let h = 0x811c9dc5;
  for (const c of xs.join(':')) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12;
  return h >>> 0;
}
const width = (p: Piece) => p.map[0].length;
const fits = (ps: Piece[]) => ps.reduce((n, p) => n + width(p), 0) + 2 * (ps.length - 1) <= FLOOR_W; // 굴은 두 칸 넘게
// 맞는 조합 전부. 차례는 늘 같다
export const COMBOS: Piece[][] = (() => {
  const of = (r: Piece['role']) => PIECES.filter((p) => p.role === r);
  const out: Piece[][] = [];
  for (const e of of('entry')) for (const b of of('boss')) {
    for (const m of of('mid')) if (fits([e, m, b])) out.push([e, m, b]);
    for (const m of of('mid')) for (const n of of('mid')) if (m !== n && fits([e, m, n, b])) out.push([e, m, n, b]);
  }
  return out;
})();
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
// 그날의 조합: 보폭이 조합 수와 서로소라 조합 수만큼의 날 동안 겹치지 않는다
export function comboOf(root: number, day: number, depth: number): Piece[] {
  const N = COMBOS.length;
  let step = 1 + (hash(root, depth, 'step') % (N - 1));
  while (gcd(step, N) !== 1) step = (step % (N - 1)) + 1;
  return COMBOS[(hash(root, depth) + day * step) % N];
}

// 그 층의 상자. 오늘 층에 상자가 없으면 null
export const chestOf = (w: { root: number; dawn: number }, place: Cave = 'cave1') => floorOf(w, place).chest;
export const floorKey = (w: { root: number; dawn: number }, place: Cave) => `${w.root}:${w.dawn}:${place}`;
const cache = new Map<string, Floor>();
export function floorOf(w: { root: number; dawn: number }, place: Cave): Floor {
  const key = floorKey(w, place);
  let f = cache.get(key);
  if (!f) {
    if (cache.size > 32) cache.clear();
    f = build(key, w.root, w.dawn, depthOf(place));
    cache.set(key, f);
  }
  return f;
}

function build(key: string, root: number, day: number, depth: number): Floor {
  const pieces = comboOf(root, day, depth);
  const blocked = new Uint8Array(FLOOR_W * FLOOR_H).fill(1);
  const f: Floor = { key, pieces: pieces.map((p) => p.name), blocked, rocks: [], pillars: [], decor: [], foes: [], chest: null, event: null, extra: [] };
  const spots: Cell[] = [];
  const chests: Cell[] = [];
  let boss: Cell = [0, 0];
  const gaps = pieces.length - 1;
  const extra = FLOOR_W - pieces.reduce((n, p) => n + width(p), 0) - 2 * gaps;
  let x0 = 0;
  pieces.forEach((p, i) => {
    p.map.forEach((row, z) => [...row].forEach((ch, x) => {
      const c: Cell = [x0 + x, z];
      if (ch !== '#' && ch !== 'p') blocked[z * FLOOR_W + x0 + x] = 0;
      if (ch === 'p') f.pillars.push(c);
      else if (ch === 'f') spots.push(c);
      else if (ch === 'c') chests.push(c);
      else if (ch === 'B') boss = c;
      else if (ch === 'o') f.decor.push(['pool', ...c]);
      else if (ch === 'x') f.decor.push(['bones', ...c]);
    }));
    x0 += width(p);
    if (i === gaps) return;
    const t = 2 + Math.floor(extra / gaps) + (i < extra % gaps ? 1 : 0); // 남는 너비는 앞 굴부터
    for (let x = x0; x < x0 + t; x++) for (const z of [DOOR_Z, DOOR_Z + 1]) blocked[z * FLOOR_W + x] = 0;
    x0 += t;
  });
  // 괴물: 자리를 해시 차례로 늘어놓고 6~9마리
  const order = spots.map((c, i) => ({ c, k: hash(key, 'spot', i) })).sort((a, b) => a.k - b.k).map((s) => s.c);
  const n = Math.min(order.length, 6 + (hash(key, 'n') % 4));
  const mobs = MOBS[depth];
  for (const [i, [x, z]] of order.slice(0, n).entries()) f.foes.push([mobs[hash(key, 'kind', i) % mobs.length], x, z]);
  f.foes.push([BOSS[depth], ...boss]);
  // 그날의 일과 덧붙는 괴물 자리: 괴물이 서지 않은 자리부터, 모자라면 앞에서 다시
  const [a, b] = ODDS[depth];
  if (hash(key, 'ev') % b < a) f.event = EVENTS[hash(key, 'which') % EVENTS.length];
  const rest = [...order.slice(n), ...order.slice(0, n)];
  for (let j = 0; j < 3; j++) f.extra.push([mobs[hash(key, 'extra', j) % mobs.length], ...rest[j % rest.length]]);
  // 상자는 층마다 가장 앞의 상자 자리. 여는 사람은 곁의 바닥에 선다
  const ok = (x: number, z: number) => x >= 0 && z >= 0 && x < FLOOR_W && z < FLOOR_H && !blocked[z * FLOOR_W + x];
  if (chests.length) {
    const [cx, cz] = chests[0];
    blocked[cz * FLOOR_W + cx] = 1;
    const stand = ([[0, -1], [0, 1], [-1, 0], [1, 0]] as Cell[]).map(([a, b]): Cell => [cx + a, cz + b]).find(([a, b]) => ok(a, b))!;
    f.chest = { cell: [cx, cz], stand };
  } // 다른 상자 자리는 바닥으로 둔다
  for (let z = 0; z < FLOOR_H; z++) for (let x = 0; x < FLOOR_W; x++) if (blocked[z * FLOOR_W + x] && !f.pillars.some((p) => p[0] === x && p[1] === z) && !(f.chest && f.chest.cell[0] === x && f.chest.cell[1] === z)) f.rocks.push([x, z]);
  return f;
}
