// 그날의 던전 층: 방 조각을 잇는다
import { expect, test } from 'vitest';
import { DOOR_Z, FLOOR_H, FLOOR_W, PIECES } from '../data/rooms';
import { COMBOS, CAVES, floorOf, type Floor } from './floor';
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
test('날마다 다른 층: 모든 칸이 입구와 이어지고, 괴물 6~9와 주인, 1층에는 상자', () => {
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
    expect(f.foes.at(-1)![0], at).toBe(place === 'cave1' ? 'captain' : 'dragon');
    for (const [, x, z] of f.foes) expect(open(f, [x, z]), at).toBe(true);
    if (place === 'cave1') { expect(f.chest, at).not.toBeNull(); expect(open(f, f.chest!.stand), at).toBe(true); expect(open(f, f.chest!.cell), at).toBe(false); }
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
