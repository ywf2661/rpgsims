// 던전: 어두운 돌바닥, 안쪽 두 벽은 높게, 앞쪽 두 벽은 낮게(가리지 않게). 괴물은 monsters.ts가 그린다
import * as T from 'three';
import { CHEST, PLACES } from '../data/places';
import type { World } from '../sim/world';
import type { Models } from './models';
import { pad } from './meadow';
import { box, canvas, color, type Stage } from './props';

const TALL = 2.6; // 안쪽 벽
const LOW = 0.45; // 앞쪽 벽
const MID = 1.05; // 방을 나누는 벽
const PX = 32;

export function buildCave(m: Models, place: 'cave1' | 'cave2'): Stage {
  const { w: W, h: H, solid, exits } = PLACES[place];
  const root = new T.Group();
  const stone = canvas(W * PX, H * PX, (g, r) => {
    g.fillStyle = '#4a4650';
    g.fillRect(0, 0, W * PX, H * PX);
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { // 칸마다 판석
      g.fillStyle = `hsl(${250 + r() * 30} 7% ${26 + r() * 9}%)`;
      g.fillRect(x * PX + 1, z * PX + 1, PX - 2, PX - 2);
    }
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(20,16,24,${0.2 + r() * 0.3})`; g.fillRect(r() * W * PX, r() * H * PX, 2 + r() * 3, 2); }
  });
  const floor = new T.Mesh(new T.PlaneGeometry(W, H), new T.MeshLambertMaterial({ map: stone }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(W / 2, 0, H / 2);
  floor.receiveShadow = true;
  root.add(floor);
  const rock = color(0x5b5560);
  const dark = color(0x3a3540);
  const add = (w: number, h: number, d: number, x: number, z: number, mat = rock) => box(w, h, d, x, h / 2, z, mat, root);
  box(W + 2, 0.5, H + 2, W / 2, -0.26, H / 2, dark, root);

  // 가장자리 벽. 길이 난 칸은 비운다
  const gap = (x: number, z: number) => exits.some((e) => e.cell[0] === x && e.cell[1] === z);
  for (let z = 0; z < H; z++) {
    if (!gap(0, z)) add(0.5, TALL, 1, -0.25, z + 0.5);
    if (!gap(W - 1, z)) add(0.4, LOW, 1, W + 0.2, z + 0.5);
  }
  for (let x = 0; x < W; x++) {
    add(1, TALL, 0.5, x + 0.5, -0.25);
    add(1, LOW, 0.4, x + 0.5, H + 0.2);
  }
  add(0.5, TALL, 0.5, -0.25, -0.25);
  // 안쪽 벽과 기둥
  for (const [x, z, a, b] of solid) {
    if (x === CHEST.cell[0] && z === CHEST.cell[1] && place === CHEST.place) continue;
    const pillar = a === 1 && b === 1;
    add(a * (pillar ? 0.7 : 1), pillar ? 1.5 : MID, b * (pillar ? 0.7 : 1), x + a / 2, z + b / 2); // 기둥도 낮게 해서 뒤가 보이게
  }
  // 횃불: 안쪽 벽을 따라
  const flames: T.Mesh[] = [];
  const fire = new T.MeshBasicMaterial({ color: 0xffb04a });
  const torch = (x: number, z: number, ry: number) => {
    const t = m.prop('Lantern_Wall', x, 1.5, z, ry, 0.8);
    const f = new T.Mesh(new T.SphereGeometry(0.09, 8, 6), fire);
    f.position.set(x + Math.sin(ry) * 0.2, 1.62, z + Math.cos(ry) * 0.2);
    flames.push(f);
    root.add(t, f);
  };
  for (let x = 3; x < W; x += 6) torch(x, 0.02, 0);
  for (let z = 4; z < H; z += 6) if (!exits.some((e) => e.cell[0] === 0 && Math.abs(e.cell[1] - z) < 2)) torch(0.02, z, Math.PI / 2);
  const lights = [0.3, 0.7].map((k) => { const l = new T.PointLight(0xff9a50, 16, 13, 1.4); l.position.set(W * k, 2.4, H * 0.45); root.add(l); return l; });

  // 길목: 왼쪽 벽은 어두운 굴, 오른쪽 끝은 내려가는 계단
  for (const e of exits) {
    const g = new T.Group();
    g.userData.exit = e.to;
    const [x, z] = e.cell;
    if (x === 0) {
      const hole = new T.Mesh(new T.PlaneGeometry(1.4, 2.1), new T.MeshBasicMaterial({ color: 0x120e14 }));
      hole.rotation.y = Math.PI / 2;
      hole.position.set(-0.45, 1.05, z + 0.5);
      g.add(hole);
      for (const d of [-0.85, 0.85]) box(0.6, TALL, 0.35, -0.25, TALL / 2, z + 0.5 + d, dark, g);
      g.add(pad(-0.4, z + 0.5));
    } else {
      for (let i = 0; i < 4; i++) box(0.36, 0.08, 1.2, x + 0.25 + i * 0.25, -0.05 - i * 0.12, z + 0.5, dark, g);
      const well = new T.Mesh(new T.PlaneGeometry(1.1, 1.2), new T.MeshBasicMaterial({ color: 0x120e14 }));
      well.rotation.x = -Math.PI / 2;
      well.position.set(x + 0.55, -0.5, z + 0.5);
      g.add(well, pad(x + 0.5, z + 0.5));
    }
    root.add(g);
  }

  // 보물 상자. 연 날에는 치워 둔다
  let chest: T.Group | null = null;
  if (place === CHEST.place) {
    const [x, z] = CHEST.cell;
    chest = m.prop('Chest_Wood', x + 0.5, 0, z + 0.5, Math.PI, 0.9);
    root.add(chest);
  }
  return {
    root,
    update(w: World) {
      const t = performance.now();
      flames.forEach((f, i) => f.scale.setScalar(0.85 + Math.sin(t / 95 + i * 1.7) * 0.2));
      lights.forEach((l, i) => { l.intensity = 15 + Math.sin(t / 130 + i) * 1.5; });
      if (chest) chest.visible = w.loot !== w.dawn;
    },
  };
}
