// 상자, 시간별 색, 가구. 실내와 마을이 같이 쓴다
import * as T from 'three';
import type { Kind } from '../data/furniture';
import { ITEMS, type Item } from '../data/decor';
import { homeItems } from '../sim/home';
import { isShop, type PlaceId } from '../data/places';
import { center, hour, type Furn, type World } from '../sim/world';
import type { Models } from './models';
import { seasonOf, type Season } from '../data/season';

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
// 계절마다 땅과 나무의 색. 마을, 초원, 밭이 쓴다. 여름이 원래 색이다
// ground: 바탕, hue·sat·light: 풀포기의 색(hue와 light는 시작값, 조금씩 흔든다), leaves: 잎(같은 색을 여러 번 넣으면 그 색이 많다), snow: 잎 위에 눈
export const SEASON_LOOK: Record<Season, { ground: number; hue: number; sat: number; light: number; leaves: number[]; flowers: boolean; snow: boolean }> = {
  spring: { ground: 0x93c262, hue: 76, sat: 48, light: 48, leaves: [0x7cb04a, 0x8dc257, 0x6ea442, 0x7cb04a, 0x8dc257, 0xf2b4c8], flowers: true, snow: false },
  summer: { ground: 0x7da653, hue: 84, sat: 38, light: 42, leaves: [0x4f7f3a, 0x5d8f41, 0x6b9c48, 0x46733a], flowers: true, snow: false },
  fall: { ground: 0xaea15c, hue: 44, sat: 40, light: 46, leaves: [0xd9822b, 0xc4502e, 0xe2b13c, 0xd9822b, 0x8f8a3a], flowers: false, snow: false },
  winter: { ground: 0xc6cec4, hue: 110, sat: 8, light: 72, leaves: [0x46664a, 0x52734f, 0x3f5d45], flowers: false, snow: true },
};
export const seasonLook = (w: World) => SEASON_LOOK[seasonOf(w.day)];
export const SNOW = color(0xf4f7fb);
// 풀밭: 바탕을 칠하고 풀포기 n개를 흩는다
export function lawn(g: CanvasRenderingContext2D, r: () => number, w: World, n: number): void {
  const s = seasonLook(w);
  const [a, b] = [g.canvas.width, g.canvas.height];
  g.fillStyle = `#${s.ground.toString(16).padStart(6, '0')}`;
  g.fillRect(0, 0, a, b);
  for (let i = 0; i < n; i++) { g.fillStyle = `hsl(${s.hue + r() * 22} ${s.sat}% ${s.light + r() * 15}%)`; g.fillRect(r() * a, r() * b, 3, 3 + r() * 6); }
}
export function woods(root: T.Object3D, s: number, w: World) {
  const trunk = color(0x6e4a2f);
  const look = seasonLook(w);
  const leaves = look.leaves.map(color);
  const ball = new T.IcosahedronGeometry(1, 1);
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const blob = (x: number, y: number, z: number, k: number, squash = 1) => {
    const b = new T.Mesh(ball, leaves[Math.floor(r() * leaves.length)]);
    b.position.set(x, y, z);
    b.scale.set(k, k * squash, k);
    b.rotation.y = r() * 6;
    b.castShadow = true;
    root.add(b);
    if (!look.snow) return;
    const c = new T.Mesh(ball, SNOW); // 잎 위의 눈
    c.position.set(x, y + k * squash * 0.42, z);
    c.scale.set(k * 0.86, k * squash * 0.5, k * 0.86);
    root.add(c);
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
const iron = color(0x3c4046);
const crust = color(0xc98a45);
// 빵 한 덩이
export function loaf(g: T.Group, x: number, y: number, z: number): void {
  const b = new T.Mesh(new T.SphereGeometry(0.16, 10, 8), crust);
  b.scale.set(1.3, 0.62, 0.9);
  b.position.set(x, y, z);
  b.castShadow = true;
  g.add(b);
}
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
    counter(g, f) {
      table(g);
      if (isShop(f.place)) { for (let i = 0; i < 6; i++) loaf(g, -1.1 + i * 0.42, 0.95, (i % 2) * 0.18 - 0.08); g.add(p('Table_Plate', 0.9, 0.87, 0.1)); return; } // 빵집 계산대: 빵
      g.add(p('Pot_1', -1, 0.87, 0, 0.4, 1.1), p('Mug', -0.4, 0.87, 0.1), p('Mug', -0.15, 0.87, -0.1, 1), p('Table_Plate', 0.35, 0.87, 0), p('Bottle_1', 0.9, 0.87, -0.1), p('Chalice', 1.15, 0.87, 0.1));
    },
    // 빵집 화덕: 돌 둥지와 불구멍
    oven(g) {
      box(1.8, 0.5, 1.6, 0, 0.25, -0.1, stone, g);
      const dome = new T.Mesh(new T.SphereGeometry(0.85, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), stone);
      dome.position.set(0, 0.5, -0.1);
      dome.castShadow = true;
      g.add(dome);
      box(0.5, 0.36, 0.1, 0, 0.72, 0.72, color(0x2a1a12), g).castShadow = false;
      for (let i = 0; i < 3; i++) {
        const fl = new T.Mesh(new T.ConeGeometry(0.1, 0.3, 6), new T.MeshBasicMaterial({ color: i % 2 ? 0xffc23d : 0xff7326 }));
        fl.position.set(-0.13 + i * 0.13, 0.65, 0.7);
        g.add(fl);
        flames.push(fl);
      }
      loaf(g, 0.55, 1.05, 0.2);
    },
    // 대장간 모루: 나무 그루터기에 쇠 모루, 곁에 망치
    anvil(g) {
      const stump = new T.Mesh(new T.CylinderGeometry(0.32, 0.36, 0.5, 10), wood);
      stump.position.set(0, 0.25, 0);
      stump.castShadow = true;
      g.add(stump);
      box(0.8, 0.18, 0.32, 0, 0.6, 0, iron, g);
      box(0.4, 0.14, 0.22, 0, 0.45, 0, iron, g);
      box(0.06, 0.06, 0.45, 0.65, 0.53, 0.1, wood, g).rotation.y = 0.4;
      box(0.16, 0.12, 0.12, 0.72, 0.56, -0.08, iron, g);
    },
    // 대장간 무기 걸이: 사고 고치는 곳
    rack(g) {
      g.add(p('WeaponStand', -0.75, 0, -0.1, 0), p('WeaponStand', 0.75, 0, -0.1, 0));
      box(0.9, 0.06, 0.5, 0, 0.05, 0.2, wood, g);
    },
    // 여관 계산대
    desk(g) {
      g.add(p('Table_Large', 0, 0, 0, 0, [0.66, 1.05, 0.8]), p('Book_Stack_1', -0.4, 0.87, 0, 0.3), p('CandleStick', 0.45, 0.87, 0));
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
