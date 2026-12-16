// 마을: 풀밭과 흙길, 주점, 집들, 나무. 건물은 Medieval Village MegaKit 조각을 맞춘다
import * as T from 'three';
import { DOORS, GATE, PLACES, type PlaceId } from '../data/places';
import type { World } from '../sim/world';
import type { Models } from './models';
import { box, buildFurniture, canvas, color, daylight, tintGlass, type Stage } from './props';

const { w: W, h: H, solid, exits } = PLACES.village;
const PX = 32; // 한 칸의 바닥 그림 크기
const PAD = 30; // 마을 밖으로 이어지는 풀밭

const TALL = 2.7; // 벽 높이
const RISE = 0.72; // 지붕을 원래보다 낮춘다. 높으면 뒤가 안 보인다
// side: 용마루가 좌우로 뻗는다. roof: 기와에 입히는 색
const STYLE = [
  { wall: 'UnevenBrick', roof: 0xd9a89c, side: true },
  { wall: 'Plaster', roof: 0x9fc4d8, side: false },
  { wall: 'UnevenBrick', roof: 0xc8d89a, side: true },
  { wall: 'Plaster', roof: 0xf0c890, side: false },
  { wall: 'Plaster', roof: 0xe0bb98, side: true },
];

export function buildVillage(m: Models, w: World): Stage {
  const root = new T.Group();
  const timber = color(0x5d3a26);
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

  // 건물. 문은 앞쪽(+z) 벽에 있다. 보이는 앞벽과 오른벽만 세운다
  const tiles = new Map<number, T.Material>();
  const houses: { g: T.Group; s: number[] }[] = [];
  function house([x, z, a, b]: number[], i: number, door: number, to: PlaceId | null): void {
    const g = new T.Group();
    const p = m.prop;
    const { wall, roof, side } = STYLE[i % STYLE.length];
    const at = door + 0.5 - x; // 문 한가운데
    const row = (n: number, w: number, put: (o: T.Group, x: number) => void, isDoor: (x: number, w: number) => boolean) => {
      for (let k = 0; k < n; k++) {
        const c = ((k + 0.5) * w) / n;
        const o = new T.Group();
        const s: [number, number, number] = [w / n / 2, TALL / 3, 1];
        if (isDoor(c, w / n)) o.add(p(`Wall_${wall}_Straight`, 0, 0, 0, 0, s));
        else {
          const pane = new T.Mesh(new T.PlaneGeometry(1.5 * s[0], 1.5 * s[1]), glass);
          pane.position.set(0, 1.75 * s[1], -0.16);
          o.add(p(`Wall_${wall}_Window_Wide_Flat`, 0, 0, 0, 0, s), p('Window_Wide_Flat1', 0, 0, -0.02, 0, s), pane);
        }
        put(o, c);
        g.add(o);
      }
    };
    row(a > 4 ? 3 : 2, a, (o, c) => o.position.set(c, 0, b - 0.1), (c, w) => Math.abs(c - at) < w / 2);
    row(2, b, (o, c) => { o.position.set(a - 0.1, 0, b - c); o.rotation.y = Math.PI / 2; }, () => false);
    for (const [cx, cz] of [[0.12, b - 0.12], [a - 0.12, b - 0.12], [a - 0.12, 0.12]]) g.add(p('Corner_ExteriorWide_Wood', cx, 0, cz, 0, [1, TALL / 3, 1]));
    // 지붕. side면 용마루가 좌우로, 아니면 앞뒤로 뻗는다
    const [span, long] = side ? [b, a] : [a, b];
    const big = long > 5;
    const top = new T.Group();
    const cover = p(big ? 'Roof_RoundTiles_4x6' : 'Roof_RoundTiles_4x4', 0, 0, 0, 0, [span / 4, RISE, long / (big ? 6 : 4)]);
    cover.traverse((o) => {
      if (!(o instanceof T.Mesh) || o.name !== 'RoundTiles') return;
      const own = tiles.get(roof) ?? (o.material as T.MeshLambertMaterial).clone();
      (own as T.MeshLambertMaterial).color.set(roof);
      tiles.set(roof, own);
      o.material = own;
    });
    top.add(cover, p('Roof_Front_Brick4', 0, 0, long / 2 - 0.1, 0, [span / 4, RISE, 0.6]));
    top.position.set(a / 2, TALL, b / 2);
    if (side) top.rotation.y = Math.PI / 2;
    g.add(top, p('Prop_Chimney2', side ? a * 0.25 : a * 0.78, TALL + 0.5, b * 0.35, 0, [0.6, 0.75, 0.6]));
    // 문
    g.add(p('DoorFrame_Flat_WoodDark', at, 0, b + 0.02), p('Door_1_Flat', at - 0.51, 0, b + 0.06));
    box(1.05, 2.1, 0.04, at, 1.06, b, color(0x3a2418), g); // 문에 난 작은 창 뒤
    if (to === 'tavern') {
      box(0.08, 0.08, 1, at + 1.15, 2.45, b + 0.45, timber, g);
      box(0.1, 0.62, 0.78, at + 1.15, 2.05, b + 0.5, color(0x8e2f2b), g);
      g.add(p('Mug', at + 1.23, 1.88, b + 0.5, 0, 1.7), p('Barrel', a - 0.7, 0, b + 0.35, 0, 0.8));
    }
    if (i === 2) g.add(p('Prop_Crate', a - 0.6, 0, b + 0.45, 0.2, 0.7));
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
  root.add(m.prop('Prop_WoodenFence_Single', 20.5, 0, 11.9), m.prop('Prop_WoodenFence_Extension1', 22.5, 0, 11.9), m.prop('Prop_WoodenFence_Extension1', 24.5, 0, 11.9), m.prop('Prop_Wagon', 30.6, 0, 14.5, 2.6, 0.8));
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
        if (me) for (let k = 0; k < 4.5 && !hide; k += 0.3) hide = me.x + k > x - 0.2 && me.x + k < x + a + 0.2 && me.z + k > z - 0.2 && me.z + k < z + b + 0.1;
        g.scale.y += ((hide ? 0.14 : 1) - g.scale.y) * Math.min(1, dt * 8);
      }
    },
  };
}
