// 초원. 괴물은 monsters.ts가 그린다
import * as T from 'three';
import { PLACES } from '../data/places';
import type { Models } from './models';
import { box, canvas, color, woods, type Stage } from './props';

const { w: W, h: H } = PLACES.meadow;
const PX = 32;
const PAD = 30;

export function buildMeadow(m: Models): Stage {
  const root = new T.Group();
  const ground = canvas(W * PX, H * PX, (g, r) => {
    g.fillStyle = '#86b356';
    g.fillRect(0, 0, W * PX, H * PX);
    for (let i = 0; i < 4200; i++) { g.fillStyle = `hsl(${80 + r() * 26} 42% ${42 + r() * 16}%)`; g.fillRect(r() * W * PX, r() * H * PX, 3, 4 + r() * 7); }
    // 들어올수록 흐려지는 오솔길
    g.lineCap = g.lineJoin = 'round';
    for (const [c, d] of [['#b09160', 1.7], ['#c9a876', 1.4]] as const) {
      const fade = g.createLinearGradient(0, 0, 13 * PX, 0);
      fade.addColorStop(0.35, c);
      fade.addColorStop(1, `${c}00`);
      g.strokeStyle = fade;
      g.lineWidth = d * PX;
      g.beginPath();
      [[-1, 10.5], [5, 10.2], [9, 11.4], [14, 10.8]].forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](x * PX, z * PX));
      g.stroke();
    }
    for (let i = 0; i < 260; i++) { g.fillStyle = ['#fff3b0', '#f7b7c5', '#ffffff', '#c9b6f2'][Math.floor(r() * 4)]; g.fillRect(r() * W * PX, r() * H * PX, 4, 4); }
  });
  const flat = (w: number, h: number, y: number, mat: T.Material) => {
    const f = new T.Mesh(new T.PlaneGeometry(w, h), mat);
    f.rotation.x = -Math.PI / 2;
    f.position.set(W / 2, y, H / 2);
    f.receiveShadow = true;
    root.add(f);
  };
  flat(W, H, 0, new T.MeshLambertMaterial({ map: ground }));
  flat(W + PAD * 2, H + PAD * 2, -0.03, color(0x86b356));
  const { r, blob, tree } = woods(root, 31);
  for (let i = -3; i < W + 8; i += 2) { tree(i + r(), -1.8 - r()); tree(i + r() * 2, -4.6 - r() * 2); }
  for (let i = 0; i < H + 8; i += 2.2) if (Math.abs(i - 10) > 2) { tree(-2 - r(), i + r()); tree(-4.8 - r() * 2, i + r() * 2); }
  for (let i = 0; i < W; i += 1.7) blob(i + r(), 0.2, H + 0.6 + r() * 0.5, 0.45 + r() * 0.3, 0.8);
  for (let i = 0; i < H; i += 1.7) if (Math.abs(i - 10) > 2.2) blob(W + 0.6 + r() * 0.5, 0.2, i + r(), 0.45 + r() * 0.3, 0.8);
  const rock = color(0x9a948c);
  for (const [x, z, k] of [[6, 4, 0.5], [11.5, 17.5, 0.6], [20, 4, 0.45], [26, 12, 0.7], [17, 18, 0.4]]) {
    const b = new T.Mesh(new T.DodecahedronGeometry(k), rock);
    b.position.set(x, k * 0.35, z);
    b.rotation.set(x, z, 0);
    b.castShadow = b.receiveShadow = true;
    root.add(b);
  }
  // 마을로 돌아가는 길의 기둥
  const gate = new T.Group();
  gate.userData.exit = 'village';
  const wood = color(0x5d3a26);
  for (const z of [9, 12]) { box(0.3, 2, 0.3, -0.5, 1, z, wood, gate); gate.add(m.prop('Lantern_Wall', -0.5, 1.4, z + 0.17, 0, 0.8)); }
  gate.add(pad(-1, 10.5));
  root.add(gate);
  // 오른쪽 끝, 땅으로 내려가는 굴: 던전으로 가는 길. 카메라 쪽에 있어서 낮은 돌로만 둘러싼다
  const den = new T.Group();
  den.userData.exit = 'cave1';
  const hole = new T.Mesh(new T.CircleGeometry(0.75, 20), new T.MeshBasicMaterial({ color: 0x15111a }));
  hole.rotation.x = -Math.PI / 2;
  hole.scale.set(1, 1.35, 1);
  hole.position.set(W - 0.4, 0.015, 10.5);
  den.add(hole);
  const stone = color(0x8a837c);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const k = 0.22 + (i % 3) * 0.07;
    const b = new T.Mesh(new T.DodecahedronGeometry(k), stone);
    b.position.set(W - 0.4 + Math.cos(a) * 0.9, k * 0.4, 10.5 + Math.sin(a) * 1.15);
    b.rotation.set(a, k * 9, 0);
    b.castShadow = b.receiveShadow = true;
    den.add(b);
  }
  for (const z of [8.9, 12.1]) { box(0.3, 2, 0.3, W + 0.4, 1, z, wood, den); den.add(m.prop('Lantern_Wall', W + 0.4, 1.4, z + 0.17, 0, 0.8)); }
  den.add(pad(W - 0.3, 10.5));
  root.add(den);
  return { root, update() {} };
}
// 눈에 안 보이지만 손가락에는 닿는 길목
export function pad(x: number, z: number): T.Mesh {
  const p = new T.Mesh(new T.BoxGeometry(2.4, 1.4, 2.6));
  p.position.set(x, 0.7, z);
  p.visible = false;
  return p;
}
