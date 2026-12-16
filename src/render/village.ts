// 마을: 풀밭과 흙길, 주점, 집들, 나무. 건물은 상자로 짓는다
// ponytail: 건물을 코드로 그려 모양이 단순하다. 모델 묶음이 생기면 house()만 바꾼다
import * as T from 'three';
import { DOORS, GATE, PLACES, type PlaceId } from '../data/places';
import type { World } from '../sim/world';
import type { Models } from './models';
import { box, buildFurniture, canvas, color, daylight, tintGlass, windowAt, type Stage } from './props';

const { w: W, h: H, solid, exits } = PLACES.village;
const PX = 32; // 한 칸의 바닥 그림 크기
const PAD = 30; // 마을 밖으로 이어지는 풀밭

const WALL = 2.3;
const STYLE = [
  { wall: 0xf1d9b5, roof: 0xb5503c }, { wall: 0xe8dcc6, roof: 0x55788a }, { wall: 0xf3e2c0, roof: 0x7d8f4e }, { wall: 0xe6cfae, roof: 0x9a6a3c }, { wall: 0xf4e6cc, roof: 0xc07a3a },
];

export function buildVillage(m: Models, w: World): Stage {
  const root = new T.Group();
  const timber = color(0x5d3a26);
  const stone = color(0x9a928a);
  const glass = new T.MeshBasicMaterial();

  // 바닥
  const ground = canvas(W * PX, H * PX, (g, r) => {
    g.fillStyle = '#7da653';
    g.fillRect(0, 0, W * PX, H * PX);
    for (let i = 0; i < 2600; i++) { g.fillStyle = `hsl(${84 + r() * 20} 38% ${42 + r() * 14}%)`; g.fillRect(r() * W * PX, r() * H * PX, 3, 3 + r() * 5); }
    const roads: [pts: number[][], wide: number][] = [
      [[[W + 1, GATE[1]], [14, 10], [5, 9], [5, 5]], 1.9],
      [[[4, 16], [4, 17.5], [9, 17], [12, 14], [14, 10]], 1.5],
      ...DOORS.map(([x, z]): [number[][], number] => [[[x, z], [x, 6], [x - 1, 10]], 1.3]),
      [[[18, 10], [18.5, 13.5], [26, 14]], 1.4],
    ];
    g.lineCap = g.lineJoin = 'round';
    // 테두리를 먼저 다 긋고 그 위에 길을 덮어야 갈림길이 깨끗하다
    for (const [c, d] of [['#b09160', 0.3], ['#c9a876', 0]] as const) {
      g.strokeStyle = g.fillStyle = c;
      for (const [pts, wide] of roads) {
        g.lineWidth = (wide + d) * PX;
        g.beginPath();
        pts.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo']((x + 0.5) * PX, (z + 0.5) * PX));
        g.stroke();
      }
      g.beginPath();
      g.ellipse(14.5 * PX, 14 * PX, (3.2 + d / 2) * PX, (2.6 + d / 2) * PX, 0, 0, 7);
      g.fill();
    }
    for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.5 ? 'rgba(120,90,50,.16)' : 'rgba(255,240,200,.14)'; g.fillRect(r() * W * PX, r() * H * PX, 4, 3); }
    for (let i = 0; i < 70; i++) { g.fillStyle = ['#fff3b0', '#f7b7c5', '#ffffff'][Math.floor(r() * 3)]; g.fillRect(r() * W * PX, H * PX * (0.85 + r() * 0.15), 4, 4); }
  });
  const flat = (w: number, h: number, y: number, mat: T.Material) => {
    const f = new T.Mesh(new T.PlaneGeometry(w, h), mat);
    f.rotation.x = -Math.PI / 2;
    f.position.set(W / 2, y, H / 2);
    f.receiveShadow = true;
    root.add(f);
  };
  flat(W, H, 0, new T.MeshLambertMaterial({ map: ground }));
  flat(W + PAD * 2, H + PAD * 2, -0.03, color(0x7da653));

  // 건물. 문은 앞쪽(+z) 벽에 있다
  const houses: { g: T.Group; s: number[] }[] = [];
  function house([x, z, a, b]: number[], i: number, door: number, to: PlaceId | null): void {
    const g = new T.Group();
    const { wall, roof } = STYLE[i % STYLE.length];
    const plaster = color(wall);
    const tile = color(roof);
    box(a - 0.1, 0.35, b - 0.1, a / 2, 0.17, b / 2, stone, g);
    box(a - 0.3, WALL, b - 0.3, a / 2, WALL / 2, b / 2, plaster, g);
    const [f, r] = [b - 0.13, a - 0.13]; // 앞벽과 오른벽
    for (const px of [0.2, a - 0.2]) box(0.2, WALL, 0.2, px, WALL / 2, b - 0.2, timber, g);
    box(0.2, WALL, 0.2, a - 0.2, WALL / 2, 0.2, timber, g);
    box(a - 0.2, 0.18, 0.14, a / 2, WALL - 0.05, f, timber, g);
    box(0.14, 0.18, b - 0.2, r, WALL - 0.05, b / 2, timber, g);
    // 지붕: 좌우로 기운 두 장과 박공
    const half = b / 2 + 0.45;
    const rise = half * 0.75;
    for (const s of [-1, 1]) {
      const slab = box(a + 0.7, 0.16, Math.hypot(half, rise) + 0.1, a / 2, WALL + rise / 2, b / 2 + (s * half) / 2, tile, g);
      slab.rotation.x = s * Math.atan2(rise, half);
    }
    const gable = new T.Shape([new T.Vector2(-b / 2 + 0.15, 0), new T.Vector2(b / 2 - 0.15, 0), new T.Vector2(0, rise * ((b / 2 - 0.15) / half))]);
    const end = new T.Mesh(new T.ShapeGeometry(gable), plaster);
    end.rotation.y = Math.PI / 2;
    end.position.set(a - 0.15, WALL, b / 2);
    g.add(end);
    box(a + 0.74, 0.14, 0.2, a / 2, WALL + rise + 0.05, b / 2, timber, g);
    box(0.5, 1.3, 0.5, a * 0.2, WALL + rise * 0.8, b * 0.3, stone, g);
    // 문과 창
    const d = new T.Group();
    box(1.15, 2, 0.12, 0, 1, 0, timber, d);
    box(0.92, 1.85, 0.1, 0, 0.93, 0.04, color(to ? 0x8e2f2b : 0x6f5238), d);
    box(0.09, 0.09, 0.08, 0.3, 0.95, 0.12, color(0xe0b04a), d);
    d.position.set(door + 0.5 - x, 0, f);
    g.add(d);
    for (let k = 0.95; k < a - 0.6; k += 1.5) if (Math.abs(k - (door + 0.5 - x)) > 1.15) { const win = windowAt(0.9, 0.85, timber, glass); win.position.set(k, 1.35, f); g.add(win); }
    const win = windowAt(0.9, 0.85, timber, glass);
    win.position.set(r, 1.35, b / 2);
    win.rotation.y = Math.PI / 2;
    g.add(win);
    if (to === 'tavern') {
      box(0.08, 0.08, 0.9, door + 1.6 - x, 2.15, f + 0.4, timber, g);
      box(0.1, 0.6, 0.75, door + 1.6 - x, 1.75, f + 0.45, color(0x8e2f2b), g);
      g.add(m.prop('Mug', door + 1.68 - x, 1.6, f + 0.45, 0, 1.6), m.prop('Barrel', a - 0.6, 0, b + 0.2, 0, 0.8));
    }
    g.position.set(x, 0, z);
    g.userData.exit = to ?? '';
    root.add(g);
    houses.push({ g, s: [x, z, a, b] });
  }
  solid.forEach((s, i) => {
    const front = (c: readonly [number, number]) => c[1] === s[1] + s[3] && c[0] >= s[0] && c[0] < s[0] + s[2];
    const e = exits.find((e) => front(e.cell));
    house(s, i, (e?.cell ?? DOORS.find(front)!)[0], e?.to ?? null);
  });

  // 나무와 덤불은 마을 밖에만 둔다. 앞쪽은 시야를 가리지 않게 낮은 덤불만
  const trunk = color(0x6e4a2f);
  const leaves = [0x4f7f3a, 0x5d8f41, 0x6b9c48].map(color);
  const ball = new T.IcosahedronGeometry(1, 1);
  let s = 9;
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
  for (let i = -3; i < W + 8; i += 2.3) { tree(i + r(), -1.8 - r()); tree(i + r() * 2, -4.6 - r() * 2); }
  for (let i = 1; i < H + 8; i += 2.3) { tree(-1.8 - r(), i + r()); tree(-4.6 - r() * 2, i + r() * 2); }
  for (let i = 0; i < W; i += 1.9) blob(i + r(), 0.2, H + 0.6 + r() * 0.5, 0.45 + r() * 0.25, 0.8);
  for (let i = 0; i < H; i += 1.9) if (Math.abs(i - GATE[1]) > 2) blob(W + 0.6 + r() * 0.5, 0.2, i + r(), 0.45 + r() * 0.25, 0.8);
  // 마을 어귀의 기둥과 훈련장 울타리
  for (const z of [GATE[1] - 1, GATE[1] + 2]) { box(0.3, 2, 0.3, W + 0.5, 1, z, timber, root); root.add(m.prop('Lantern_Wall', W + 0.5, 1.4, z + 0.17, 0, 0.8)); }
  for (let x = 19.5; x < 27; x += 1.5) box(0.12, 0.9, 0.12, x, 0.45, 11.9, timber, root);
  for (const y of [0.45, 0.75]) box(6.2, 0.07, 0.06, 22.5, y, 11.9, timber, root);
  buildFurniture(m, root, w.furn, 'village');
  const lamp = new T.PointLight(0xffc070, 0, 14, 1.3);
  lamp.position.set(14.5, 3, 11);
  const inn = new T.PointLight(0xffa850, 0, 9, 1.4);
  inn.position.set(6, 2, 7);
  root.add(lamp, inn);

  return {
    root,
    update(w, me, dt) {
      const night = 1 - daylight(w);
      lamp.intensity = night * 24;
      inn.intensity = night * 22;
      tintGlass(glass, w, true);
      // 내가 건물 뒤에 있으면 그 건물을 낮춘다
      for (const { g, s: [x, z, a, b] } of houses) {
        let hide = false;
        if (me) for (let k = 0; k < 3.2 && !hide; k += 0.3) hide = me.x + k > x - 0.2 && me.x + k < x + a + 0.2 && me.z + k > z - 0.2 && me.z + k < z + b + 0.1;
        g.scale.y += ((hide ? 0.14 : 1) - g.scale.y) * Math.min(1, dt * 8);
      }
    },
  };
}
