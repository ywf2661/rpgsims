// 내 밭: 뙈기 셋. 무엇이 얼마나 자랐는지 w.farm을 보고 그린다
import * as T from 'three';
import { CROPS, ODD_DAYS, isOdd, type Odd } from '../data/crops';
import { PLACES } from '../data/places';
import { marked } from '../sim/event';
import { PUMP_AT } from '../sim/odd';
import { center, type Furn, type World } from '../sim/world';
import type { Models } from './models';
import { pad } from './meadow';
import { box, canvas, color, woods, type Stage } from './props';

const { w: W, h: H } = PLACES.farm;
const PX = 32;
const PAD = 30;
const STEPS = 5; // 싹에서 다 자랄 때까지 달라지는 모습의 수

const soil = color(0x6b4630);
const ridge = color(0x7d5339);
const rough = color(0x7f9a4c);
const leaf = color(0x4f9a3d);
const orange = color(0xf08a2c);
const green = color(0x8fb84a);
const gold = color(0xe9b93f);
const shine = new T.MeshLambertMaterial({ color: 0xffd34a, emissive: 0x8a6400 }); // 황금 당근
const bloom = new T.MeshLambertMaterial({ color: 0xbfefff, emissive: 0x58b8d8 }); // 밤에 빛나는 꽃
const weedy = color(0x6f7d35);
const tuft = new T.ConeGeometry(0.14, 1, 5);
const ball = new T.IcosahedronGeometry(1, 1);
const stalk = new T.BoxGeometry(0.05, 1, 0.05);

export function buildField(m: Models, w: World): Stage {
  const root = new T.Group();
  const timber = color(0x5d3a26);
  const ground = canvas(W * PX, H * PX, (g, r) => {
    g.fillStyle = '#83ad55';
    g.fillRect(0, 0, W * PX, H * PX);
    for (let i = 0; i < 1500; i++) { g.fillStyle = `hsl(${82 + r() * 22} 40% ${42 + r() * 15}%)`; g.fillRect(r() * W * PX, r() * H * PX, 3, 3 + r() * 6); }
    g.lineCap = g.lineJoin = 'round';
    for (const [c, d] of [['#b09160', 1.7], ['#c9a876', 1.4]] as const) {
      g.strokeStyle = c;
      g.lineWidth = d * PX;
      g.beginPath();
      [[W + 1, 6.5], [14.5, 6.7], [12, 7.9], [3, 7.9]].forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](x * PX, z * PX));
      g.stroke();
    }
    for (let i = 0; i < 60; i++) { g.fillStyle = ['#fff3b0', '#f7b7c5', '#ffffff'][Math.floor(r() * 3)]; g.fillRect(r() * W * PX, (9 + r() * 3) * PX, 4, 4); }
  });
  const flat = (a: number, b: number, y: number, mat: T.Material) => {
    const f = new T.Mesh(new T.PlaneGeometry(a, b), mat);
    f.rotation.x = -Math.PI / 2;
    f.position.set(W / 2, y, H / 2);
    f.receiveShadow = true;
    root.add(f);
  };
  flat(W, H, 0, new T.MeshLambertMaterial({ map: ground }));
  flat(W + PAD * 2, H + PAD * 2, -0.03, color(0x83ad55));
  const { r, blob, tree } = woods(root, 17);
  for (let i = -3; i < W + 8; i += 2.2) { tree(i + r(), -1.8 - r()); tree(i + r() * 2, -4.6 - r() * 2); }
  for (let i = 1; i < H + 8; i += 2.2) { tree(-2 - r(), i + r()); tree(-4.8 - r() * 2, i + r() * 2); }
  for (let i = 0; i < W; i += 1.8) blob(i + r(), 0.2, H + 0.6 + r() * 0.5, 0.45 + r() * 0.25, 0.8);
  for (let i = 0; i < H; i += 1.8) if (Math.abs(i - 6) > 2) blob(W + 0.6 + r() * 0.5, 0.2, i + r(), 0.45 + r() * 0.25, 0.8);
  // 울타리와 허수아비, 물통
  for (let i = 1.5; i < 14; i += 2) root.add(m.prop('Prop_WoodenFence_Extension1', i, 0, 1.4));
  for (let i = 2.5; i < 9; i += 2) root.add(m.prop('Prop_WoodenFence_Extension1', 0.7, 0, i, Math.PI / 2));
  root.add(m.prop('Dummy', 9.5, 0, 2.3), m.prop('Barrel', 14.2, 0, 2.6, 0, 0.9), m.prop('Prop_Crate', 13.9, 0, 3.7, 0.3, 0.8));
  // 마을로 돌아가는 길의 기둥
  const gate = new T.Group();
  gate.userData.exit = 'village';
  for (const z of [5, 8]) { box(0.3, 2, 0.3, W + 0.4, 1, z, timber, gate); gate.add(m.prop('Lantern_Wall', W + 0.4, 1.4, z + 0.17, 0, 0.8)); }
  gate.add(pad(W + 0.8, 6.5));
  root.add(gate);

  const plots = w.furn.filter((f) => f.place === 'farm').map((f) => {
    const g = new T.Group();
    const [x, z] = center(f);
    g.position.set(x, 0, z);
    g.userData.f = f.id;
    root.add(g);
    return { f, g, look: '' };
  });
  // 호박집(뜻밖의 일): 속을 파낸 큰 호박에 문과 창을 냈다
  const hut = new T.Group();
  hut.position.set(PUMP_AT.x, 0, PUMP_AT.z);
  put(hut, ball, orange, 0, 1.05, 0, 1.45, 1.1, 1.3);
  for (let i = 0; i < 6; i++) { const o = put(hut, ball, color(0xd9741f), Math.sin(i * 1.05) * 1.1, 1.05, Math.cos(i * 1.05) * 1, 0.42, 1.08, 0.42); o.rotation.y = i * 1.05; } // 골
  box(0.12, 0.5, 0.12, 0, 2.35, 0, color(0x5b7a2b), hut); // 꼭지
  box(0.6, 0.9, 0.08, 0, 0.45, 1.27, timber, hut); // 문
  box(0.35, 0.3, 0.06, 0.75, 1.3, 1.08, color(0xffe39a), hut); // 창
  hut.visible = false;
  root.add(hut);
  return {
    root,
    update(w) {
      hut.visible = w.ev.pump !== undefined;
      plots.forEach((p, i) => {
        const b = w.farm.beds[i];
        const grown = b?.crop ? Math.max(0, Math.min(STEPS, Math.floor(STEPS * (1 - (b.ripe - w.t) / ((isOdd(b.crop) ? ODD_DAYS : CROPS[b.crop].days) * 1440))))) : 0;
        const hid = !!b?.crop && isOdd(b.crop) && grown < STEPS; // 수상한 씨앗은 다 자라기 전에는 무엇인지 모른다
        const dug = marked(w, 'dug', (m) => m.bed === i);
        const giant = w.ev.on?.k === 'pumpkin' && w.ev.on.bed === i && b?.crop === 'pumpkin'; // 사람만 해진 호박
        const look = !b ? 'wild' : dug ? 'dug' : giant ? 'giant' : hid ? `odd${grown}` : `${b.crop}${grown}`;
        if (look === p.look) return;
        p.look = look;
        p.g.clear();
        if (!b) return wild(p.g, p.f);
        box(2.8, 0.1, 3.8, 0, 0.05, 0, soil, p.g);
        if (dug) return torn(p.g, p.f); // 슬라임이 파헤친 흙
        for (const x of [-0.9, 0, 0.9]) box(0.5, 0.12, 3.6, x, 0.12, 0, ridge, p.g);
        if (giant) { for (const [a, c] of [[-0.6, 0.4], [0.5, -0.9], [0.7, 1.1]]) put(p.g, ball, leaf, a, 0.25, c, 0.5, 0.12, 0.5); put(p.g, ball, orange, 0, 0.85, 0, 1.05, 0.8, 1); box(0.1, 0.35, 0.1, 0, 1.75, 0, leaf, p.g); return; }
        if (b.crop) (hid ? sprout : GROW[b.crop])(p.g, grown / STEPS);
      });
    },
  };
  // 파헤친 뙈기: 고랑이 무너지고 흙덩이가 흩어져 있다
  function torn(g: T.Group, f: Furn): void {
    for (let i = 0; i < 14; i++) {
      const o = put(g, ball, i % 3 ? ridge : soil, Math.sin(i * 2.7 + f.id) * 1.1, 0.12, Math.cos(i * 3.9 + f.id) * 1.6, 0.18 + (i % 4) * 0.05, 0.1, 0.16 + (i % 3) * 0.05);
      o.rotation.y = i;
    }
    for (let i = 0; i < 4; i++) put(g, ball, leaf, Math.sin(i * 5.1) * 1, 0.13, Math.cos(i * 2.3) * 1.5, 0.12, 0.04, 0.2); // 뜯긴 잎
  }
  // 아직 안 일군 땅: 거친 풀과 말뚝에 건 팻말
  function wild(g: T.Group, f: Furn): void {
    box(2.8, 0.04, 3.8, 0, 0.02, 0, rough, g);
    for (let i = 0; i < 11; i++) put(g, ball, leaf, Math.sin(i * 2.4 + f.id) * 1.15, 0.08, Math.cos(i * 4.1 + f.id) * 1.6, 0.16, 0.14, 0.16);
    box(0.1, 0.9, 0.1, 0, 0.45, 1.3, timber, g);
    box(0.8, 0.4, 0.06, 0, 0.8, 1.36, timber, g);
  }
}
function put(g: T.Group, geo: T.BufferGeometry, mat: T.Material, x: number, y: number, z: number, a: number, b: number, c: number): T.Mesh {
  const o = new T.Mesh(geo, mat);
  o.position.set(x, y, z);
  o.scale.set(a, b, c);
  o.castShadow = true;
  g.add(o);
  return o;
}
// k: 얼마나 자랐나(0~1). 1이면 다 자란 빛깔로 바뀐다
// 수상한 싹: 무엇이 날지 모르는 둥근 잎
function sprout(g: T.Group, k: number): void {
  for (const x of [-0.6, 0.6]) for (const z of [-1, 0.2, 1.3]) put(g, ball, leaf, x, 0.2 + k * 0.1, z, 0.12 + k * 0.16, 0.06 + k * 0.08, 0.12 + k * 0.16);
}
const GROW: Record<keyof typeof CROPS | Odd, (g: T.Group, k: number) => void> = {
  carrot(g, k) {
    for (const x of [-0.9, 0, 0.9]) for (let i = 0; i < 5; i++) {
      const z = -1.5 + i * 0.75;
      const h = 0.16 + k * 0.26;
      const top = k === 1 ? 0.36 : 0.18; // 다 자라면 뿌리가 땅 위로 솟는다
      for (const [a, b] of [[-0.09, 0.05], [0.09, 0.05], [0, -0.09]]) put(g, tuft, leaf, x + a * (0.5 + k), top + h / 2, z + b * (0.5 + k), 0.4 + k * 0.3, h, 0.4 + k * 0.3);
      if (k === 1) put(g, ball, orange, x, 0.27, z, 0.19, 0.2, 0.19);
    }
  },
  wheat(g, k) {
    const h = 0.15 + k * 0.75;
    for (const x of [-0.9, 0, 0.9]) for (let i = 0; i < 18; i++) {
      const o = put(g, stalk, k === 1 ? gold : green, x + Math.sin(i * 5) * 0.2, 0.18 + h / 2, -1.7 + i * 0.2, 1, h, 1);
      o.rotation.z = Math.sin(i * 3) * 0.12;
      if (k > 0.5) put(g, stalk, k === 1 ? gold : green, o.position.x, 0.18 + h, o.position.z, 2.2, 0.34, 2.2);
    }
  },
  pumpkin(g, k) {
    for (const x of [-0.75, 0.75]) for (const z of [-1.2, 0, 1.2]) {
      for (const [a, b] of [[-0.3, 0.1], [0.3, -0.15], [0.05, 0.35]]) put(g, ball, leaf, x + a, 0.2, z + b, 0.1 + k * 0.17, 0.05 + k * 0.05, 0.1 + k * 0.17);
      if (k > 0.3) { const s = 0.06 + k * 0.32; put(g, ball, k === 1 ? orange : green, x, 0.16 + s * 0.75, z, s, s * 0.8, s); }
    }
  },
  gold(g) {
    for (const x of [-0.6, 0.6]) for (const z of [-1, 0.2, 1.3]) {
      for (const [a, b] of [[-0.09, 0.05], [0.09, 0.05], [0, -0.09]]) put(g, tuft, leaf, x + a * 1.5, 0.6, z + b * 1.5, 0.7, 0.42, 0.7);
      put(g, ball, shine, x, 0.3, z, 0.26, 0.28, 0.26);
    }
  },
  glow(g) {
    for (const x of [-0.8, 0, 0.8]) for (const z of [-1.3, 0, 1.3]) {
      put(g, stalk, leaf, x, 0.45, z, 1, 0.6, 1);
      for (let i = 0; i < 5; i++) put(g, ball, bloom, x + Math.cos(i * 1.26) * 0.12, 0.78, z + Math.sin(i * 1.26) * 0.12, 0.09, 0.05, 0.09);
      put(g, ball, shine, x, 0.8, z, 0.05, 0.05, 0.05);
    }
  },
  weed(g) {
    for (let i = 0; i < 22; i++) { const o = put(g, tuft, i % 3 ? weedy : leaf, Math.sin(i * 2.3) * 1.1, 0.4, Math.cos(i * 3.7) * 1.6, 0.5, 0.5 + (i % 4) * 0.12, 0.5); o.rotation.z = Math.sin(i) * 0.4; }
  },
};
