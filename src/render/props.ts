// 상자, 시간별 색, 가구. 실내와 마을이 같이 쓴다
import * as T from 'three';
import type { Kind } from '../data/furniture';
import { ITEMS, type Item } from '../data/decor';
import { homeItems } from '../sim/home';
import type { PlaceId } from '../data/places';
import { center, hour, type Furn, type World } from '../sim/world';
import type { Models } from './models';

export type Stage = { root: T.Group; key?: string; update(w: World, me: { x: number; z: number } | null, dt: number): void }; // key: 이것이 바뀌면 다시 만든다(내 집)
// 내 집의 단계와 모양. 바뀌면 방과 바깥 집을 다시 만든다
export const homeKey = (w: World) => `${w.home.tier}:${w.hero?.house ?? 0}:${w.home.wall}:${w.home.floor}:${JSON.stringify(homeItems(w))}`;
export const color = (c: number) => new T.MeshLambertMaterial({ color: c });
export function box(w: number, h: number, d: number, x: number, y: number, z: number, m: T.Material, p: T.Object3D): T.Mesh {
  const b = new T.Mesh(new T.BoxGeometry(w, h, d), m);
  b.position.set(x, y, z);
  b.castShadow = b.receiveShadow = true;
  p.add(b);
  return b;
}
export function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D, r: () => number) => void): T.CanvasTexture {
  const c = document.createElement('canvas');
  [c.width, c.height] = [w, h];
  let s = 5;
  draw(c.getContext('2d')!, () => (s = (s * 16807) % 2147483647) / 2147483647);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// 나무와 덤불
export function woods(root: T.Object3D, s: number) {
  const trunk = color(0x6e4a2f);
  const leaves = [0x4f7f3a, 0x5d8f41, 0x6b9c48].map(color);
  const ball = new T.IcosahedronGeometry(1, 1);
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const blob = (x: number, y: number, z: number, k: number, squash = 1) => {
    const b = new T.Mesh(ball, leaves[Math.floor(r() * 3)]);
    b.position.set(x, y, z);
    b.scale.set(k, k * squash, k);
    b.rotation.y = r() * 6;
    b.castShadow = true;
    root.add(b);
  };
  const tree = (x: number, z: number) => { const k = 0.9 + r() * 0.5; box(0.3, 1.7 * k, 0.3, x, 0.85 * k, z, trunk, root); blob(x, 2.3 * k, z, 1.15 * k); blob(x + 0.5 * k, 1.9 * k, z + 0.3 * k, 0.75 * k); };
  return { r, blob, tree };
}

// 낮이면 1, 밤이면 0 / 노을이 짙을수록 1
export const daylight = (w: World) => { const h = hour(w); return Math.max(0, Math.min(1, h < 12 ? (h - 5.5) / 2 : (20.5 - h) / 3)); };
export const dusk = (w: World) => { const h = hour(w); return h > 16 && h < 21 ? 1 - Math.abs(h - 18.5) / 2.5 : 0; };
const a = new T.Color();
const b = new T.Color();
// 창유리: 낮에는 하늘빛. 밤에 안에서 보면 어둡고, 밖에서 보면 불빛이 샌다
export function tintGlass(glass: T.MeshBasicMaterial, w: World, outside: boolean): void {
  glass.color.copy(a.set(outside ? 0xffc56b : 0x35507c).lerp(b.set(outside ? 0x9fc4c9 : 0xbfe6ee), daylight(w)).lerp(b.set(0xffa860), dusk(w) * (outside ? 0.5 : 0.8)));
}
export function windowAt(w: number, h: number, frame: T.Material, glass: T.Material): T.Group {
  const g = new T.Group();
  box(w, h, 0.1, 0, 0, 0, frame, g);
  const pane = new T.Mesh(new T.PlaneGeometry(w - 0.22, h - 0.21), glass);
  pane.position.z = 0.07;
  g.add(pane);
  box(0.07, h - 0.15, 0.06, 0, 0, 0.08, frame, g);
  box(w - 0.2, 0.07, 0.06, 0, 0, 0.08, frame, g);
  return g;
}

// ── 가구 ──
const wood = color(0x7a4a2e);
const stone = color(0x8d8580);
const paper = color(0xf6e7c8);
const dark = color(0x4b2c1b);
const thatch = color(0xc9a24f);
export function buildFurniture(m: Models, root: T.Group, furn: Furn[], place: PlaceId): T.Mesh[] {
  const flames: T.Mesh[] = [];
  const p = m.prop;
  const table = (g: T.Group) => g.add(p('Table_Large', 0, 0, 0, 0, [1, 1.05, 0.8]));
  const BUILD: Record<Kind, (g: T.Group, f: Furn) => void> = {
    bed: (g) => g.add(p('Bed_Twin1', 0, 0, 0, 0, [0.96, 1, 1.12])),
    long(g) {
      g.add(p('Table_Large'), p('Bench', 0, 0, 1), p('Bench', 0, 0, -1), p('CandleStick_Triple', 0, 0.81, 0), p('Mug', -0.5, 0.82, 0.1), p('Mug', 0.52, 0.82, -0.2, 2));
      for (const x of [-0.9, 0, 0.9]) for (const z of [-0.33, 0.33]) if (x || z > 0) g.add(p('Table_Plate', x, 0.82, z));
    },
    small: (g) => g.add(p('Table_Large', 0, 0, -0.45, 0, [0.33, 1, 0.78]), p('Stool', 0, 0, 0.5, 0, 1.05), p('Table_Plate', 0, 0.82, -0.2), p('Mug', 0.25, 0.82, -0.5)),
    pot(g) {
      for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; box(0.34, 0.3, 0.26, Math.sin(a) * 0.72, 0.14, Math.cos(a) * 0.72, stone, g).rotation.y = a + (i % 2) * 0.1; }
      const soup = new T.Mesh(new T.CircleGeometry(0.42, 20), color(0xd9772f));
      soup.rotation.x = -Math.PI / 2;
      soup.position.y = 1.06;
      g.add(p('Cauldron', 0, 0.22, 0, 0, 1.25), soup);
      for (let i = 0; i < 5; i++) {
        const f = new T.Mesh(new T.ConeGeometry(0.13, 0.5, 6), new T.MeshBasicMaterial({ color: i % 2 ? 0xffc23d : 0xff7326 }));
        f.position.set(Math.sin(i * 1.26) * 0.42, 0.25, Math.cos(i * 1.26) * 0.42);
        g.add(f);
        flames.push(f);
      }
    },
    keg: (g) => g.add(p('Barrel_Holder', 0, 0, -0.05, 0, 1.2), p('Mug', 0.75, 0, 0.25)),
    dummy: (g) => g.add(p('Dummy')),
    bench: (g) => g.add(p('Bench')),
    counter(g) {
      table(g);
      g.add(p('Pot_1', -1, 0.87, 0, 0.4, 1.1), p('Mug', -0.4, 0.87, 0.1), p('Mug', -0.15, 0.87, -0.1, 1), p('Table_Plate', 0.35, 0.87, 0), p('Bottle_1', 0.9, 0.87, -0.1), p('Chalice', 1.15, 0.87, 0.1));
    },
    stall(g, f) {
      table(g);
      for (const x of [-1.4, 1.4]) for (const z of [-0.45, 0.45]) box(0.1, 2.3, 0.1, x, 1.15, z, wood, g);
      for (let i = 0; i < 6; i++) box(0.5, 0.06, 1.5, -1.25 + i * 0.5, 2.35, 0.1, color(i % 2 ? 0xfff1df : f.id % 2 ? 0xc8483c : 0x3f7f8c), g).rotation.x = 0.28;
      if (f.id % 2) g.add(p('FarmCrate_Carrot', -0.8, 0.87, 0, 0, 0.6), p('Vase_4', 0.1, 0.87, 0, 0, 0.6), p('Barrel_Apples', 1.9, 0, 0.1, 0, 0.8));
      else g.add(p('Potion_1', -0.9, 0.87, 0, 0, 1.6), p('Potion_2', -0.5, 0.87, 0.1, 0, 1.6), p('Potion_4', -0.1, 0.87, 0, 0, 1.6), p('Shield_Wooden', 0.8, 1.05, 0, 0, 0.9), p('Crate_Wooden', 1.95, 0, 0.1, 0.2, 0.7));
    },
    plot() {}, // field.ts가 자라는 만큼 그린다
    house() {}, // village.ts가 지은 만큼 그린다
    cottage() {}, // 새 사람의 집도 village.ts가
    deco() {}, // 물건 그림(ITEMS의 look)은 아래에서
    // 곳간: 땅에서 띄운 판자 창고
    barn(g) {
      for (const x of [-0.75, 0.75]) for (const z of [-0.8, 0.35]) box(0.22, 0.25, 0.22, x, 0.12, z, stone, g);
      box(1.8, 1.35, 1.45, 0, 0.92, -0.22, wood, g);
      for (const x of [-0.9, -0.3, 0.3, 0.9]) box(0.07, 1.35, 0.05, x, 0.92, 0.52, dark, g);
      box(0.56, 0.95, 0.06, 0, 0.75, 0.53, dark, g);
      box(0.08, 0.08, 0.06, 0.18, 0.75, 0.57, stone, g);
      for (const s of [-1, 1]) { const r = box(1.2, 0.1, 1.8, s * 0.5, 1.88, -0.2, thatch, g); r.rotation.z = -s * 0.62; }
      const gable = new T.Mesh(new T.ShapeGeometry(new T.Shape([new T.Vector2(-0.9, 0), new T.Vector2(0.9, 0), new T.Vector2(0, 0.64)])), wood);
      gable.position.set(0, 1.58, 0.5);
      g.add(gable);
      g.add(p('FarmCrate_Carrot', -0.62, 0, 0.78, 0.2, 0.5), p('Barrel', 0.72, 0, 0.75, 0, 0.55));
    },
    board(g) {
      for (const x of [-0.85, 0.85]) box(0.12, 2, 0.12, x, 1, 0, wood, g);
      box(1.8, 1.1, 0.08, 0, 1.35, 0, wood, g);
      box(2.1, 0.1, 0.4, 0, 2.02, 0.05, wood, g);
      for (const [x, y, r] of [[-0.55, 1.5, 0.05], [0, 1.3, -0.06], [0.5, 1.5, 0.08], [0.45, 1.05, -0.04]]) { const n = box(0.36, 0.42, 0.02, x, y, 0.06, paper, g); n.rotation.z = r; n.castShadow = false; }
    },
  };
  // ── 내 집 물건 ── 표(ITEMS)의 look을 놓는다. 그 밖은 종류의 그림에 덧붙인다
  const EXTRA: Record<string, (g: T.Group) => void> = {
    canopy(g) { // 기둥 넷과 천 덮개
      for (const x of [-0.9, 0.9]) for (const z of [-1.4, 1.4]) box(0.09, 2.1, 0.09, x, 1.05, z, dark, g);
      box(1.95, 0.06, 2.95, 0, 2.12, 0, color(0xb04a4a), g);
      for (const x of [-0.95, 0.95]) box(0.04, 0.45, 2.95, x, 1.88, 0, color(0xb04a4a), g);
    },
    carved: (g) => g.add(p('CandleStick', -0.6, 0.82, -0.1), p('CandleStick', 0.6, 0.82, 0.1)),
    hearth(g) { // 돌을 높이 쌓고 장작 상자
      for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; box(0.34, 0.26, 0.26, Math.sin(a) * 0.72, 0.42, Math.cos(a) * 0.72, stone, g).rotation.y = a + 0.3; }
      g.add(p('Crate_Wooden', 0.75, 0, -0.75, 0.3, 0.45));
    },
    kitchen: (g) => g.add(p('Shelf_Small_Bottles', 0, 1.3, -0.95, 0, 0.9), p('Pot_1', -0.75, 0, 0.7, 0.4, 1.1), p('Barrel', 0.8, 0, -0.75, 0, 0.5)),
  };
  let lights = 0;
  function item(g: T.Group, f: Furn): void {
    const k = f.item!;
    const it: Item = ITEMS[k];
    if (it.sort === 'rug') return rug(g, it.w, it.d, it.tint ?? 0x996644, k === 'bigrug');
    if (!it.look || it.kind === 'pot') BUILD[f.kind](g, f);
    for (const [n, x, y, z, r, s] of it.look ?? []) g.add(p(n, x, y, z, r, s));
    EXTRA[k]?.(g);
    if (it.glow && lights++ < 4) { const l = new T.PointLight(it.glow[0], 5, 4.5, 1.6); l.position.set(0, it.glow[1], 0); g.add(l); } // 한 방에 넷까지(빛이 많으면 느려진다)
    if (k.startsWith('plant_')) { // 잎과 꽃
      const leaf = new T.Mesh(new T.ConeGeometry(0.2, 0.45, 7), color(0x4f8a3a));
      leaf.position.y = 0.75;
      g.add(leaf);
      for (let i = 0; i < 3; i++) { const b = new T.Mesh(new T.SphereGeometry(0.07, 8, 6), color(it.tint!)); b.position.set(Math.sin(i * 2.1) * 0.12, 0.9 + i * 0.05, Math.cos(i * 2.1) * 0.12); g.add(b); }
    } else if (it.tint) g.traverse((o) => { if (o instanceof T.Mesh && !(o.material instanceof T.MeshBasicMaterial)) { o.material = (o.material as T.MeshLambertMaterial).clone(); (o.material as T.MeshLambertMaterial).color.multiply(new T.Color(it.tint)); } });
  }
  for (const f of furn) {
    if (f.place !== place) continue;
    const g = new T.Group();
    if (f.item) item(g, f);
    else BUILD[f.kind](g, f);
    const [x, z] = center(f);
    g.position.set(x, 0, z);
    g.rotation.y = (f.r * Math.PI) / 2;
    g.userData.f = f.id;
    root.add(g);
  }
  return flames;
}
// 깔개: 얇은 판에 줄무늬, 큰 것은 원판에 테두리
function rug(g: T.Group, w: number, d: number, c: number, round: boolean): void {
  const base = new T.Color(c);
  const hex = (k: number) => `#${base.clone().multiplyScalar(k).getHexString()}`;
  const map = canvas(128, 128, (x) => {
    x.fillStyle = hex(1);
    x.fillRect(0, 0, 128, 128);
    x.strokeStyle = hex(0.6);
    x.lineWidth = 6;
    if (round) { for (const r of [58, 44]) { x.beginPath(); x.arc(64, 64, r, 0, Math.PI * 2); x.stroke(); } return; }
    x.strokeRect(8, 8, 112, 112);
    x.fillStyle = hex(1.25);
    for (const y of [36, 60, 84]) x.fillRect(16, y, 96, 8);
  });
  const m = new T.MeshLambertMaterial({ map });
  const mesh = new T.Mesh(round ? new T.CircleGeometry(Math.min(w, d) / 2 - 0.1, 32) : new T.PlaneGeometry(w - 0.2, d - 0.2), m);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.015;
  mesh.receiveShadow = true;
  g.add(mesh);
}
export const flicker = (flames: T.Mesh[]) => flames.forEach((f, i) => f.scale.set(1, 0.8 + Math.sin(performance.now() / 110 + i * 2) * 0.3, 1));
