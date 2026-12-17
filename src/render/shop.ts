// 새 건물: 짓는 세 모습과 건물마다 다른 물건. 벽과 지붕은 마을의 집(village.ts)과 같은 것을 쓴다
import * as T from 'three';
import type { Build } from '../sim/town';
import type { Models } from './models';
import { box, color } from './props';

export const DEEP = 2.2; // 집의 깊이. 앞에 남는 자리에 물건을 둔다
export const LOOK: Record<Build, { wall: string; roof: number; side: boolean; sign: number }> = {
  bakery: { wall: 'Plaster', roof: 0xe8a45c, side: true, sign: 0xd98b3a },
  smithy: { wall: 'UnevenBrick', roof: 0x8f98a8, side: true, sign: 0x4c5560 },
  inn: { wall: 'Plaster', roof: 0x8fb8a0, side: true, sign: 0x3f7f8c },
};
const wood = color(0x8a5a36);
const pale = color(0xc79a66);
const stone = color(0x8d8580);
const iron = color(0x3c4046);

// 빈터: 말뚝 넷
export function stakes(x: number, z: number): T.Group {
  const g = new T.Group();
  for (const a of [0.2, 3.8]) for (const b of [0.2, 2.8]) box(0.1, 0.45, 0.1, a, 0.22, b, pale, g);
  g.position.set(x, 0, z);
  return g;
}
// 첫날: 기둥과 들보, 재료 더미
export function frame(m: Models): T.Group {
  const g = new T.Group();
  for (const x of [0.15, 2, 3.85]) for (const z of [0.15, DEEP - 0.1]) box(0.16, 2.3, 0.16, x, 1.15, z, pale, g);
  for (const z of [0.15, DEEP - 0.1]) box(3.9, 0.14, 0.14, 2, 2.3, z, pale, g);
  for (const x of [0.15, 3.85]) box(0.14, 0.14, DEEP, x, 2.3, DEEP / 2, pale, g);
  box(3.8, 0.08, DEEP - 0.2, 2, 0.04, DEEP / 2, wood, g);
  pile(m, g);
  return g;
}
export function pile(m: Models, g: T.Group): void {
  for (let i = 0; i < 4; i++) box(1.5, 0.1, 0.22, 2, 0.05 + (i >> 1) * 0.11, DEEP + 0.35 + (i % 2) * 0.26, pale, g);
  g.add(m.prop('Crate_Wooden', 3.4, 0, DEEP + 0.45, 0.3, 0.6));
}
// 문을 연 뒤 앞에 놓이는 것과 간판
export function goods(m: Models, k: Build): T.Group {
  const g = new T.Group();
  const p = m.prop;
  const z = DEEP + 0.4;
  box(0.08, 0.08, 0.9, 1.75, 2.35, DEEP + 0.4, wood, g);
  box(0.1, 0.55, 0.66, 1.75, 1.98, DEEP + 0.5, color(LOOK[k].sign), g);
  if (k === 'bakery') {
    // 돌 화덕
    const dome = new T.Mesh(new T.SphereGeometry(0.46, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), stone);
    dome.position.set(0.75, 0.3, z);
    dome.castShadow = true;
    g.add(dome);
    box(0.96, 0.3, 0.7, 0.75, 0.15, z, stone, g);
    box(0.36, 0.26, 0.1, 0.75, 0.44, z + 0.42, new T.MeshBasicMaterial({ color: 0xff8a3c }), g);
    for (const [x, y] of [[1.79, 1.98]]) { const b = new T.Mesh(new T.SphereGeometry(0.17, 10, 8), pale); b.scale.set(0.5, 0.75, 1.3); b.position.set(x + 0.04, y, DEEP + 0.5); g.add(b); }
    g.add(p('Table_Large', 3.35, 0, z, 0, [0.4, 0.9, 0.6]));
    for (const x of [3.05, 3.35, 3.65]) { const b = new T.Mesh(new T.SphereGeometry(0.15, 10, 8), color(0xc98a45)); b.scale.set(0.9, 0.6, 1.2); b.position.set(x, 0.82, z); b.castShadow = true; g.add(b); }
  } else if (k === 'smithy') {
    // 모루와 화로
    box(0.4, 0.4, 0.34, 0.45, 0.2, z, wood, g);
    box(0.62, 0.2, 0.26, 0.45, 0.5, z, iron, g);
    box(0.7, 0.5, 0.55, 1.3, 0.25, z - 0.05, stone, g);
    box(0.46, 0.08, 0.34, 1.3, 0.52, z - 0.05, new T.MeshBasicMaterial({ color: 0xff6a2c }), g);
    g.add(p('WeaponStand', 3.4, 0, z, 0, 0.8), p('Shield_Wooden', 1.83, 1.98, DEEP + 0.5, Math.PI / 2, 0.55));
  } else g.add(p('Bench', 0.85, 0, z, 0, [0.6, 1, 0.9]), p('Barrel', 3.5, 0, z, 0, 0.75), p('Mug', 1.83, 1.8, DEEP + 0.5, 0, 1.6), p('Lantern_Wall', 2.1, 1.5, DEEP + 0.1, 0, 0.8));
  return g;
}
