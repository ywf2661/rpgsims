// 초원과 괴물. 괴물은 아직 간단한 모양을 코드로 만든다
import * as T from 'three';
import type { FoeKind } from '../data/foes';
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
  for (let i = 0; i < H; i += 1.7) blob(W + 0.6 + r() * 0.5, 0.2, i + r(), 0.45 + r() * 0.3, 0.8);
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
  return { root, update() {} };
}
// 눈에 안 보이지만 손가락에는 닿는 길목
export function pad(x: number, z: number): T.Mesh {
  const p = new T.Mesh(new T.BoxGeometry(2.4, 1.4, 2.6));
  p.position.set(x, 0.7, z);
  p.visible = false;
  return p;
}

const eye = new T.MeshBasicMaterial({ color: 0x1d1a24 });
const glow = new T.MeshBasicMaterial({ color: 0xffd34d });
const ball = new T.SphereGeometry(1, 20, 14);
const wing = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([0, 0.1, 0, 0.75, 0.3, -0.05, 0.6, -0.12, 0, 0, 0.1, 0, 0.6, -0.12, 0, 0.32, -0.04, 0, 0, 0.1, 0, 0.32, -0.04, 0, 0, -0.14, 0], 3));
wing.computeVertexNormals();
export type Beast = { root: T.Group; high: number; skin: T.MeshLambertMaterial; move(t: number, hit: number): void };
export function beast(kind: FoeKind): Beast {
  const root = new T.Group();
  const body = new T.Group();
  root.add(body);
  const bat = kind === 'bat';
  const tone = { slime: 0x4aa3dc, bat: 0x6b4f8f, king: 0xe07a9a }[kind];
  const skin = new T.MeshLambertMaterial({ color: tone, transparent: !bat, opacity: bat ? 1 : 0.9, side: T.DoubleSide });
  const part = (mat: T.Material, x: number, y: number, z: number, a: number, b: number, c: number) => {
    const p = new T.Mesh(ball, mat);
    p.position.set(x, y, z);
    p.scale.set(a, b, c);
    p.castShadow = true;
    body.add(p);
  };
  if (bat) {
    part(skin, 0, 0, 0, 0.24, 0.26, 0.22);
    for (const s of [-1, 1]) {
      part(skin, s * 0.13, 0.27, 0, 0.06, 0.13, 0.04);
      part(glow, s * 0.09, 0.05, 0.2, 0.045, 0.055, 0.03);
    }
    const wings = [-1, 1].map((s) => {
      const g = new T.Mesh(wing, skin);
      g.position.set(s * 0.18, 0, 0);
      g.scale.x = s;
      g.castShadow = true;
      body.add(g);
      return { g, s };
    });
    return { root, high: 1.75, skin, move(t, hit) { body.position.y = 1.15 + Math.sin(t * 5) * 0.1; body.rotation.x = hit ? -0.5 : 0.1; for (const { g, s } of wings) g.rotation.z = s * Math.sin(t * 18) * 0.6; } };
  }
  const k = kind === 'king' ? 2.1 : 1;
  part(skin, 0, 0.32, 0, 0.46, 0.36, 0.46);
  for (const s of [-1, 1]) part(eye, s * 0.15, 0.38, 0.4, 0.05, 0.08, 0.04);
  if (kind === 'king') for (let i = 0; i < 5; i++) { // 왕관
    const a = (i / 5) * Math.PI * 2;
    const c = new T.Mesh(new T.ConeGeometry(0.05, 0.16, 4), glow);
    c.position.set(Math.sin(a) * 0.16, 0.74, Math.cos(a) * 0.16);
    body.add(c);
  }
  return { root, high: 1 * k + 0.25, skin, move(t, hit) { const b = hit ? -0.25 : Math.sin(t * (kind === 'king' ? 3.4 : 5)) * 0.1; body.scale.set(k * (1 - b * 0.5), k * (1 + b), k * (1 - b * 0.5)); } };
}
