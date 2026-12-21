// 그날의 던전 층: 방 조각을 잇는다
import { expect, test } from 'vitest';
import { DOOR_Z, FLOOR_H, FLOOR_W, PIECES } from '../data/rooms';
import { COMBOS, CAVES, depthOf, floorOf, type Floor } from './floor';

const BOSSES = ['captain', 'dragon', 'mossKing', 'knight', 'red'];
import { findPath, type Cell, type Grid } from './path';

const grid = (f: Floor): Grid => ({ w: FLOOR_W, h: FLOOR_H, blocked: f.blocked });
const open = (f: Floor, [x, z]: Cell) => f.blocked[z * FLOOR_W + x] === 0;
const steps = (g: Grid, a: Cell, b: Cell) => findPath(g, a, b)?.length ?? Infinity;

test('조각은 모두 14줄이고 너비가 같고, 6·7번째 줄 양 끝이 문이다', () => {
  for (const p of PIECES) {
    expect(p.map.length, p.name).toBe(FLOOR_H);
    expect(new Set(p.map.map((r) => r.length)).size, p.name).toBe(1);
    for (const z of [DOOR_Z, DOOR_Z + 1]) expect([p.map[z][0], p.map[z].at(-1)], p.name).not.toContain('#');
    expect(p.map.join('').match(/B/g)?.length ?? 0, p.name).toBe(p.role === 'boss' ? 1 : 0);
    expect(p.map.join('').match(/c/g)?.length ?? 0, p.name).toBe(p.role === 'mid' ? 1 : 0);
  }
  expect(COMBOS.length).toBeGreaterThanOrEqual(7);
  expect(COMBOS.some((c) => c.length === 4)).toBe(true); // 가운데 둘인 날도 있다
});
test('날마다 다른 층: 모든 칸이 입구와 이어지고, 괴물 6~9와 주인, 층마다 상자', () => {
  for (let root = 1; root <= 20; root++) for (let day = 0; day < 7; day++) for (const place of CAVES) {
    const f = floorOf({ root, dawn: day }, place);
    const g = grid(f);
    const at = `${root} ${day} ${place} ${f.pieces}`;
    const door: Cell = [0, DOOR_Z];
    expect(open(f, door) && open(f, [FLOOR_W - 1, DOOR_Z]), at).toBe(true);
    for (let z = 0; z < FLOOR_H; z++) for (let x = 0; x < FLOOR_W; x++) if (open(f, [x, z])) expect(findPath(g, door, [x, z]), `${at} ${x},${z}`).not.toBeNull();
    const mobs = f.foes.slice(0, -1);
    expect(mobs.length, at).toBeGreaterThanOrEqual(6);
    expect(mobs.length, at).toBeLessThanOrEqual(9);
    expect(f.foes.at(-1)![0], at).toBe(BOSSES[depthOf(place) - 1]);
    for (const [, x, z] of f.foes) expect(open(f, [x, z]), at).toBe(true);
    expect(f.chest, at).not.toBeNull(); expect(open(f, f.chest!.stand), at).toBe(true); expect(open(f, f.chest!.cell), at).toBe(false);
  }
});
test('벽 한 칸을 사이에 두고 붙어 서는 곳이 없다: 두 칸 안의 바닥은 여섯 걸음 안에 닿는다', () => {
  for (let i = 0; i < COMBOS.length; i++) {
    const f = floorOf({ root: 3, dawn: i }, 'cave1');
    const g = grid(f);
    for (let z = 0; z < FLOOR_H; z++) for (let x = 0; x < FLOOR_W; x++) {
      if (!open(f, [x, z])) continue;
      for (let b = z; b <= Math.min(FLOOR_H - 1, z + 2); b++) for (let a = Math.max(0, x - 2); a <= Math.min(FLOOR_W - 1, x + 2); a++)
        if (open(f, [a, b])) expect(steps(g, [x, z], [a, b]), `${f.pieces} ${x},${z} → ${a},${b}`).toBeLessThanOrEqual(7);
    }
  }
});
test('같은 날은 같은 층이고, 이레 안에 같은 층의 조각 조합이 겹치지 않는다', () => {
  expect(floorOf({ root: 5, dawn: 3 }, 'cave1')).toBe(floorOf({ root: 5, dawn: 3 }, 'cave1'));
  for (let root = 1; root <= 20; root++) for (const place of CAVES) {
    const seen = new Set<string>();
    for (let day = 10; day < 17; day++) seen.add(floorOf({ root, dawn: day }, place).pieces.join());
    expect(seen.size, `${root} ${place}`).toBe(7);
  }
  const days = new Set(Array.from({ length: 7 }, (_, d) => floorOf({ root: 1, dawn: d }, 'cave1').pieces.join()));
  expect(days.size).toBe(7);
});

// ── 층을 쓰는 규칙 ──
import { DRAFT } from '../data/hero';
import { decode, encode } from '../save';
import { at as cellAt } from './act';
import { tick } from './live';
import { createWorld, grid as gridOf, me, type World } from './world';
import { walkable } from './path';

const rockOf = (w: World): Cell => { const f = floorOf(w, 'cave1'); return f.rocks.find(([x, z]) => x > 0 && z > 0)!; };
const onFloor = (w: World, id: string) => { const p = w.people.find((q) => q.id === id)!; return walkable(gridOf(w, p.place), ...cellAt(p)); };
test('1층에는 그날의 괴물과 주인 자리에 해골 대장이 있다', () => {
  const w = createWorld(4, { ...DRAFT, name: '나린', traits: ['brave', 'kind'] });
  const f = floorOf(w, 'cave1');
  const cave = w.foes.filter((q) => q.place === 'cave1');
  expect(cave.map((q) => q.kind)).toEqual(f.foes.map(([k]) => k));
  const boss = cave.at(-1)!;
  expect([boss.kind, boss.x, boss.z]).toEqual(['captain', f.foes.at(-1)![1] + 0.5, f.foes.at(-1)![2] + 0.5]);
  expect(w.foes.filter((q) => q.place === 'cave2').at(-1)!.kind).toBe('dragon');
  expect(new Set(w.foes.map((q) => q.id)).size).toBe(w.foes.length);
});
test('아침에 층이 바뀌면 동굴 안에서 벽 속에 있게 된 사람은 가까운 바닥으로 옮겨진다', () => {
  const w = createWorld(4, { ...DRAFT, name: '나린', traits: ['brave', 'kind'] });
  const d = w.people.find((p) => p.id === 'dorga')!;
  w.t = 1440 + 7.9 * 60;
  for (let i = 0; i < 5; i++) tick(w);
  const next = floorOf({ root: w.root, dawn: w.dawn + 1 }, 'cave1');
  const [x, z] = next.rocks.find(([a, b]) => a > 0 && b > 0)!;
  w.t = 1440 + 8 * 60 - 0.01;
  Object.assign(d, { place: 'cave1', x: x + 0.5, z: z + 0.5, hidden: '', steps: [] });
  tick(w); // 층이 바뀌는 바로 그 틱
  expect([floorOf(w, 'cave1').key, d.place]).toEqual([next.key, 'cave1']);
  expect(onFloor(w, 'dorga')).toBe(true);
});
test('예전 저장을 열 때 동굴 안 벽 속에 있으면 바닥에 선다', () => {
  const w = createWorld(4, { ...DRAFT, name: '나린', traits: ['brave', 'kind'] });
  const [x, z] = rockOf(w);
  Object.assign(me(w)!, { place: 'cave1', x: x + 0.5, z: z + 0.5 });
  const b = decode(encode(w))!;
  expect(me(b)!.place).toBe('cave1');
  expect(onFloor(b, 'me')).toBe(true);
});
