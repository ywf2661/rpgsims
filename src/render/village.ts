// 마을: 풀밭과 흙길, 주점, 집들, 나무. 건물은 Medieval Village MegaKit 조각을 맞춘다
import * as T from 'three';
import { DOORS, GATE, LOTS, NESTS, PLACES, SHOPS, SITES, type PlaceId } from '../data/places';
import { NEST_HOMES, PLAIN } from '../data/homes';
import type { Npc } from '../data/folk';
import { nestPhase, sitesOpen } from '../sim/nest';
import { STYLES } from '../data/decor';
import type { World } from '../sim/world';
import type { Models } from './models';
import { burnt, phase } from '../sim/town';
import { STAR_AT } from '../sim/odd';
import { pad } from './meadow';
import { DEEP, LOOK, frame, goods, pile, stakes } from './shop';
import { box, buildFurniture, canvas, color, daylight, homeKey, tintGlass, woods, type Stage } from './props';
import { buildWilds, paths, wideKey } from './wilds';

const { w: W, h: H, solid, exits } = PLACES.village;
const WEST = exits.find((e) => e.to === 'farm')!.cell[1];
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
      [[[-2, WEST], [5, WEST - 0.4]], 1.4],
      [[[4, 16], [4, 17.5], [9, 17], [12, 14], [14, 10]], 1.5],
      ...DOORS.map(([x, z]): [number[][], number] => [[[x, z], [x, 6], [x - 1, 10]], 1.3]),
      [[[18, 10], [18.5, 13.5], [26, 14]], 1.4],
      [[[10, 17], [15.6, 20.8], [26, 21.4]], 1.3], // 새 건물 앞길
      ...paths(w), // 숲을 걷어 낸 땅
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
  // own: 흐려질 때 쓰는 이 집만의 재질(원래 재질 → 복사본). a: 지금 진하기
  const houses: { g: T.Group; s: number[]; own?: Map<T.Material, T.Material>; a?: number }[] = [];
  const FAINT = 0.3; // 내가 뒤에 있을 때 집의 진하기
  // 집을 a만큼 진하게 그린다. 다 진하면 원래 재질로 돌려놓아 함께 쓰는 재질(밤의 창 색 따위)을 그대로 따른다
  function fade(h: (typeof houses)[number], a: number): void {
    if (h.a === a) return;
    const was = h.a ?? 1;
    h.a = a;
    if (!h.own) h.own = new Map();
    const own = h.own;
    const swap = (mt: T.Material) => {
      let c = own.get(mt);
      if (!c) { c = mt.clone(); Object.assign(c, { transparent: true, depthWrite: false }); own.set(mt, c); }
      return c;
    };
    if ((was >= 1) !== (a >= 1)) h.g.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      if (a >= 1) { if (o.userData.base) o.material = o.userData.base; delete o.userData.base; return; }
      o.userData.base = o.material;
      o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
    });
    for (const [mt, c] of own) {
      c.opacity = mt.opacity * a;
      if ('color' in mt && 'color' in c) (c.color as T.Color).copy(mt.color as T.Color);
    }
  }
  function house([x, z, a, b]: number[], i: number, door: number, to: PlaceId | null, style: { wall: string; roof: number; side: boolean } = STYLE[i % STYLE.length], open = false): T.Group {
    const g = new T.Group();
    const p = m.prop;
    const { wall, roof, side } = style;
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
    if (!open) g.add(top, p('Prop_Chimney2', side ? a * 0.25 : a * 0.78, TALL + 0.5, b * 0.35, 0, [0.6, 0.75, 0.6])); // open: 아직 지붕을 안 올렸다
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
    return g;
  }
  // 기와 그림의 밝기만 남긴 것. 고른 색을 곱해도 무늬가 살고 색이 탁해지지 않는다
  let grayed: T.Texture | null = null;
  function gray(src: T.Texture): T.Texture {
    if (grayed) return grayed;
    const im = src.image as HTMLImageElement;
    const c = document.createElement('canvas');
    [c.width, c.height] = [im.width, im.height];
    const g = c.getContext('2d')!;
    g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height);
    const lum = (i: number) => 0.3 * d.data[i] + 0.59 * d.data[i + 1] + 0.11 * d.data[i + 2];
    let sum = 0;
    for (let i = 0; i < d.data.length; i += 4) sum += lum(i);
    const k = (255 * 0.9) / (sum / (d.data.length / 4)); // 평균 밝기를 0.9쯤으로
    for (let i = 0; i < d.data.length; i += 4) d.data[i] = d.data[i + 1] = d.data[i + 2] = Math.min(255, lum(i) * k);
    g.putImageData(d, 0, 0);
    grayed = new T.CanvasTexture(c);
    Object.assign(grayed, { colorSpace: src.colorSpace, flipY: src.flipY, wrapS: src.wrapS, wrapT: src.wrapT, anisotropy: src.anisotropy });
    return grayed;
  }
  // 내 집: 지붕 색은 고른 모양, 단계마다 단장한다. 단계나 모양이 바뀌면 다시 세운다
  const mine = { key: '', g: null as T.Group | null, s: [] as number[], i: 0, door: 0 };
  function myHouse(w: World): void {
    const key = homeKey(w);
    if (mine.key === key) return;
    if (mine.g) { root.remove(mine.g); houses.splice(houses.findIndex((h) => h.g === mine.g), 1); }
    mine.key = key;
    const tier = w.home.tier;
    const roof = STYLES[w.hero?.house ?? 0].roof;
    const g = new T.Group();
    const p = m.prop;
    const [x, z, a, b] = mine.s;
    const at = mine.door + 0.5 - x; // 문 한가운데
    const timber = color(0x5d3a26);
    // 벽 한 줄(앞과 오른쪽). y에서 높이 h, n칸으로 나누고 칸마다 무엇을 세울지 고른다
    type Cell = 'door' | 'win' | 'plain';
    const row = (side: 'front' | 'right', y: number, h: number, out: number, n: number, kind: (c: number, wd: number) => Cell, piece: Record<Cell, string>, extra: (o: T.Group, c: Cell, s: [number, number, number]) => void) => {
      const len = side === 'front' ? a + out : b + out;
      for (let k = 0; k < n; k++) {
        const c = ((k + 0.5) * len) / n;
        const o = new T.Group();
        const s: [number, number, number] = [len / n / 2, h / 3.12, 1];
        const what = kind(c, len / n);
        o.add(p(piece[what], 0, 0, 0, 0, s));
        extra(o, what, s);
        if (side === 'front') o.position.set(c, y, b - 0.1 + out);
        else { o.position.set(a - 0.1 + out, y, b + out - c); o.rotation.y = Math.PI / 2; }
        g.add(o);
      }
    };
    const pane = (o: T.Group, s: number[], y = 1.75) => { const q = new T.Mesh(new T.PlaneGeometry(1.5 * s[0], 1.5 * s[1]), glass); q.position.set(0, y * s[1], -0.16); o.add(q); };
    // 기와 지붕. 용마루가 좌우로 뻗는다
    // 기와에 고른 색을 입힌다(지붕과 다락 창)
    const tint = (piece: T.Object3D) => {
      piece.traverse((o) => {
        if (!(o instanceof T.Mesh) || o.name !== 'RoundTiles') return;
        let own = tiles.get(-roof - 1) as T.MeshLambertMaterial | undefined;
        if (!own) {
          own = (o.material as T.MeshLambertMaterial).clone();
          own.map = gray(own.map!);
          own.color.set(roof);
          tiles.set(-roof - 1, own);
        }
        o.material = own;
      });
      return piece;
    };
    const tiled = (y: number, span: number, long: number, rise: number) => {
      const top = new T.Group();
      const cover = tint(p('Roof_RoundTiles_4x6', 0, 0, 0, 0, [span / 4, rise, long / 6]));
      top.add(cover, p('Roof_Front_Brick4', 0, 0, long / 2 - 0.1, 0, [span / 4, rise, 0.6]));
      top.position.set(a / 2, y, b / 2);
      top.rotation.y = Math.PI / 2;
      g.add(top);
      return top;
    };
    const door = (c: number, wd: number): Cell => (Math.abs(c - at) < wd / 2 ? 'door' : 'win');
    if (tier === 1) {
      // 오두막: 낮은 벽, 닫힌 덧문, 널빤지 지붕, 굴뚝 없음
      const h = 2.0;
      const win = (o: T.Group, c: Cell, s: [number, number, number]) => { if (c === 'win') { o.add(p('Window_Wide_Flat1', 0, 0, -0.02, 0, s), p('WindowShutters_Wide_Flat_Closed', 0, 0, 0, 0, s)); pane(o, s); } };
      row('front', 0, h, 0, 3, door, { door: 'Wall_Plaster_Straight', win: 'Wall_Plaster_Window_Wide_Flat', plain: 'Wall_Plaster_Straight' }, win);
      row('right', 0, h, 0, 2, (c) => (c < b / 2 ? 'win' : 'plain'), { door: '', win: 'Wall_Plaster_Window_Wide_Flat', plain: 'Wall_Plaster_Straight' }, win);
      for (const [cx, cz] of [[0.12, b - 0.12], [a - 0.12, b - 0.12], [a - 0.12, 0.12]]) g.add(p('Corner_ExteriorWide_Wood', cx, 0, cz, 0, [1, h / 3, 1]));
      // 널빤지를 얹은 낮은 박공 지붕
      g.add(p('Roof_Wooden_2x1', -0.2, h - 0.05, b / 2, Math.PI / 2, [(b + 0.7) / 2.26, 0.8, (a + 0.4) / 1.56])); // 박공 하나짜리 조각을 돌려 집 전체를 덮는다
      // 덧댄 널빤지와 기대 놓은 상자
      const patch = color(0xc9a06a);
      box(0.95, 0.42, 0.06, at + 1.45, 1.05, b + 0.14, patch, g).rotation.z = 0.12;
      box(0.7, 0.3, 0.06, at - 1.2, 0.6, b + 0.14, patch, g).rotation.z = -0.08;
      g.add(p('Prop_Crate', a - 0.55, 0, b + 0.4, 0.3, 0.6));
      g.add(p('DoorFrame_Flat_WoodDark', at, 0, b + 0.02, 0, [1, 0.8, 1]), p('Door_1_Flat', at - 0.51, 0, b + 0.06, 0, [1, 0.8, 1]));
      box(1.05, 1.7, 0.04, at, 0.86, b, color(0x3a2418), g);
    } else if (tier === 2) {
      // 나무집: 높은 벽, 열린 덧문과 창 아래 꽃상자, 둥근 문, 다락 창이 난 기와 지붕, 굴뚝
      const h = 2.7;
      const bloom = [0xf28cab, 0xfff1a8, 0xffffff].map(color);
      const win = (o: T.Group, c: Cell, s: [number, number, number]) => {
        if (c !== 'win') return;
        o.add(p('Window_Wide_Flat1', 0, 0, -0.02, 0, s), p('WindowShutters_Wide_Flat_Open', 0, 0, 0, 0, s));
        pane(o, s);
        box(1.2 * s[0], 0.16, 0.22, 0, 1.0 * s[1], 0.2, timber, o);
        for (let k = 0; k < 4; k++) box(0.14, 0.14, 0.14, (k - 1.5) * 0.28 * s[0], 1.0 * s[1] + 0.14, 0.2, bloom[k % 3], o);
      };
      row('front', 0, h, 0, 3, door, { door: 'Wall_Plaster_Door_Round', win: 'Wall_Plaster_Window_Wide_Flat', plain: 'Wall_Plaster_Straight' }, win);
      row('right', 0, h, 0, 2, () => 'win', { door: '', win: 'Wall_Plaster_Window_Wide_Flat', plain: '' }, win);
      for (const [cx, cz] of [[0.12, b - 0.12], [a - 0.12, b - 0.12], [a - 0.12, 0.12]]) g.add(p('Corner_ExteriorWide_Wood', cx, 0, cz, 0, [1, h / 3, 1]));
      tiled(h, b, a, RISE);
      g.add(tint(p('Roof_Dormer_RoundTile', a / 2 + 0.2, h + 0.1, b / 2 + 0.1, -Math.PI / 2, [0.85, 0.75, 0.85])));
      g.add(p('Prop_Chimney2', a * 0.2, h + 0.5, b * 0.35, 0, [0.6, 0.75, 0.6]));
      g.add(p('Door_1_Round', at - 0.48, 0, b - 0.12, 0, [0.85, 0.87, 1]));
      box(1.0, 2.0, 0.04, at, 1.0, b - 0.2, color(0x3a2418), g);
      g.add(p('Vase_4', at - 1.0, 0, b + 0.35, 0, 1.1), p('Vase_4', at + 1.0, 0, b + 0.35, 0.6, 1.1));
    } else {
      // 돌집: 돌로 쌓은 1층 위에 앞으로 내민 회벽 2층과 발코니, 둥근 창, 벽돌 굴뚝, 울타리와 꽃밭
      const h = 2.6, h2 = 2.3, out = 0.4, slab = 0.2;
      const win = (o: T.Group, c: Cell, s: [number, number, number]) => { if (c === 'win') { o.add(p('Window_Wide_Round1', 0, 0, -0.02, 0, s)); pane(o, s, 1.85); } };
      row('front', 0, h, 0, 3, door, { door: 'Wall_UnevenBrick_Door_Round', win: 'Wall_UnevenBrick_Window_Wide_Round', plain: 'Wall_UnevenBrick_Straight' }, win);
      row('right', 0, h, 0, 2, () => 'win', { door: '', win: 'Wall_UnevenBrick_Window_Wide_Round', plain: '' }, win);
      for (const [cx, cz] of [[0.12, b - 0.12], [a - 0.12, b - 0.12], [a - 0.12, 0.12]]) g.add(p('Corner_ExteriorWide_Brick', cx, 0, cz, cx < 1 ? Math.PI / 2 : cz < 1 ? -Math.PI / 2 : 0, [1, h / 3, 1]));
      // 2층 바닥과 내민 들보
      box(a + out, slab, b + out, (a + out) / 2, h + slab / 2, (b + out) / 2, timber, g);
      for (let k = 0; k <= 5; k++) box(0.14, 0.14, out + 0.2, ((a + out) * k) / 5, h - 0.05, b + out / 2 - 0.05, timber, g);
      const win2 = (o: T.Group, c: Cell, s: [number, number, number]) => { if (c === 'win') { o.add(p('Window_Wide_Flat1', 0, 0, -0.02, 0, s), p('WindowShutters_Wide_Flat_Open', 0, 0, 0, 0, s)); pane(o, s); } };
      row('front', h + slab, h2, out, 3, () => 'win', { door: '', win: 'Wall_Plaster_Window_Wide_Flat', plain: '' }, win2);
      row('right', h + slab, h2, out, 2, (c) => (c < 1.5 ? 'plain' : 'win'), { door: '', win: 'Wall_Plaster_Window_Wide_Flat', plain: 'Wall_Plaster_WoodGrid' }, win2);
      for (const [cx, cz] of [[0.12, b + out - 0.12], [a + out - 0.12, b + out - 0.12], [a + out - 0.12, 0.12]]) g.add(p('Corner_ExteriorWide_Wood', cx, h + slab, cz, 0, [1, h2 / 3, 1]));
      // 문 위 발코니
      box(2.2, 0.12, 0.7, at + out / 2, h + slab - 0.06, b + out + 0.3, timber, g);
      g.add(p('Balcony_Simple_Straight', at + out / 2, h + slab, b + out - 0.35, 0, [1.1, 0.9, 1]));
      tiled(h + slab + h2, b + out, a + out, RISE).position.set((a + out) / 2, h + slab + h2, (b + out) / 2);
      g.add(p('Prop_Chimney', a * 0.2, h + slab + h2 + 0.3, b * 0.35, 0, [0.6, 0.85, 0.6]));
      g.add(p('Door_1_Round', at - 0.48, 0, b - 0.12, 0, [0.85, 0.83, 1]));
      box(1.0, 2.0, 0.04, at, 1.0, b - 0.2, color(0x3a2418), g);
      g.add(p('Vase_4', at - 1.0, 0, b + 0.35, 0, 1.1), p('Vase_4', at + 1.0, 0, b + 0.35, 0.6, 1.1));
      // 낮은 울타리와 꽃밭. 문 앞은 비운다
      const wood = color(0x6b4a2e);
      const bloom = [0xf28cab, 0xfff1a8, 0xffffff, 0xd78cf2].map(color);
      for (const [x0, x1] of [[-0.2, at - 0.8], [at + 0.8, a + 0.2]]) {
        for (let xx = x0; xx <= x1 + 0.01; xx += (x1 - x0) / Math.max(1, Math.round((x1 - x0) / 0.7))) box(0.08, 0.5, 0.08, xx, 0.25, b + 0.75, wood, g);
        for (const y of [0.2, 0.4]) box(x1 - x0, 0.05, 0.04, (x0 + x1) / 2, y, b + 0.75, wood, g);
        for (let k = 0; k < 7; k++) box(0.12, 0.12, 0.12, x0 + 0.15 + ((x1 - x0 - 0.3) * k) / 6, 0.12, b + 0.4 + (k % 2) * 0.12, bloom[k % 4], g);
      }
    }
    g.position.set(x, 0, z);
    g.userData.exit = 'home';
    root.add(g);
    houses.push({ g, s: mine.s });
    mine.g = g;
  }
  solid.forEach((s, i) => {
    const front = (c: readonly [number, number]) => c[1] === s[1] + s[3] && c[0] >= s[0] && c[0] < s[0] + s[2];
    const e = exits.find((e) => front(e.cell));
    const door = (e?.cell ?? DOORS.find(front)!)[0];
    if (e?.to === 'home') Object.assign(mine, { s, i, door });
    else house(s, i, door, e?.to ?? null);
  });
  myHouse(w);

  // 빈터와 새 건물. 짓는 만큼 모습이 바뀌면 다시 만든다
  const lots = LOTS.map(([x, z]) => ({ x, z, key: '', g: new T.Group() }));
  function drawLots(w: World): void {
    lots.forEach((o, i) => {
      const b = w.town.built[i];
      const key = b ? `${b.k}${phase(w, b)}${b.open}` : 'none';
      if (o.key === key) return;
      o.key = key;
      const old = houses.findIndex((h) => h.g === o.g);
      if (old >= 0) houses.splice(old, 1);
      root.remove(o.g);
      const n = b ? phase(w, b) : 0;
      if (!b) o.g = stakes(o.x, o.z);
      else if (!n) { o.g = frame(m); o.g.position.set(o.x, 0, o.z); }
      else { o.g = house([o.x, o.z, 4, DEEP], 0, o.x + 2, null, LOOK[b.k], n < 2); delete o.g.userData.exit; if (n < 2) pile(m, o.g); else o.g.add(goods(m, b.k)); }
      if (b?.open) o.g.userData.exit = SHOPS[i]; // 문을 연 가게는 누르면 들어간다
      else if (b) o.g.userData.f = w.furn.find((f) => f.kind === 'house' && f.x === o.x && f.z === o.z)?.id; // 짓는 동안은 거들기
      root.add(o.g);
    });
  }
  // 새 사람의 집: 열린 땅의 집터마다 말뚝 → 뼈대 → 지붕 없는 벽 → 그 사람다운 겉모습의 집. 이사하면 문으로 들어간다
  const nests = SITES.map(([x, z]) => ({ x, z, key: '', g: new T.Group() }));
  function drawNests(w: World): void {
    const open = sitesOpen(w);
    nests.forEach((o, i) => {
      const id = (Object.keys(w.nest) as Npc[]).find((k) => w.nest[k]!.site === i);
      const n = id ? w.nest[id]! : null;
      const key = i >= open ? 'shut' : n ? `${id}${nestPhase(w, n)}${n.in}` : 'none';
      if (o.key === key) return;
      o.key = key;
      const old = houses.findIndex((h) => h.g === o.g);
      if (old >= 0) houses.splice(old, 1);
      root.remove(o.g);
      const k = n ? nestPhase(w, n) : 0;
      if (i >= open) o.g = new T.Group();
      else if (!n) o.g = stakes(o.x, o.z);
      else if (!k) { o.g = frame(m); o.g.position.set(o.x, 0, o.z); }
      else {
        o.g = house([o.x, o.z, 4, DEEP], 0, o.x + 2, n.in ? NESTS[i] : null, (NEST_HOMES[id!] ?? PLAIN).out, k < 2);
        if (k < 2) pile(m, o.g);
      }
      if (n && !n.in) o.g.userData.f = 960 + i; // 짓는 동안 누르면 거들기
      root.add(o.g);
    });
  }
  // 불(뜻밖의 일): 낌새에는 연기만 가늘게, 벌어지면 불길과 굵은 연기. 그을린 동안은 벽과 땅에 검댕
  const puff = new T.IcosahedronGeometry(1, 1);
  const fog = new T.MeshLambertMaterial({ color: 0x6d6a66, transparent: true, opacity: 0.55, depthWrite: false });
  const flame = new T.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.85 });
  const soot = new T.MeshLambertMaterial({ color: 0x2a2420, transparent: true, opacity: 0.7, depthWrite: false });
  const smoke = new T.Group();
  const puffs = Array.from({ length: 8 }, () => { const o = new T.Mesh(puff, fog); smoke.add(o); return o; });
  const flames = Array.from({ length: 4 }, (_, i) => { const o = new T.Mesh(new T.ConeGeometry(0.28, 1, 6), flame); o.position.set(-1.2 + i * 0.8, 0.5, 0); smoke.add(o); return o; });
  smoke.visible = false;
  root.add(smoke);
  const scars = lots.map(({ x, z }) => {
    const g = new T.Group();
    for (let i = 0; i < 5; i++) { const o = box(0.6 + (i % 2) * 0.4, 0.5 + (i % 3) * 0.3, 0.04, x + 0.5 + i * 0.75, 0.6 + (i % 2) * 0.5, z + DEEP + 0.03, soot, g); o.castShadow = false; }
    const ash = new T.Mesh(new T.CircleGeometry(1.4, 12), soot);
    ash.rotation.x = -Math.PI / 2;
    ash.position.set(x + 2, 0.02, z + DEEP + 0.8);
    g.add(ash);
    g.visible = false;
    root.add(g);
    return g;
  });
  // 곳간이 털렸으면 곳간 앞에서 마을 어귀 쪽으로 발자국이 이어진다
  const prints = new T.Group();
  const step = new T.CircleGeometry(0.11, 8);
  for (let i = 0; i < 12; i++) {
    const o = new T.Mesh(step, soot);
    o.rotation.x = -Math.PI / 2;
    o.scale.set(1, 1.6, 1);
    o.position.set(0.6 + i * 0.55, 0.02, (i % 2 ? 0.16 : -0.16) + Math.sin(i * 0.5) * 0.4);
    prints.add(o);
  }
  prints.visible = false;
  root.add(prints);
  // 떨어진 별(뜻밖의 일): 광장에 빛나는 돌, 캐 간 구덩이, 아젤의 등불
  const starMat = new T.MeshLambertMaterial({ color: 0xfff1a8, emissive: 0xd8b040 });
  const stone = new T.Mesh(new T.OctahedronGeometry(0.45, 0), starMat);
  stone.position.set(STAR_AT.x, 0.4, STAR_AT.z);
  const pit = new T.Mesh(new T.CircleGeometry(0.8, 14), soot);
  pit.rotation.x = -Math.PI / 2;
  pit.position.set(STAR_AT.x, 0.02, STAR_AT.z);
  const post = new T.Group();
  box(0.14, 2.4, 0.14, STAR_AT.x, 1.2, STAR_AT.z, timber, post);
  const orb = new T.Mesh(new T.IcosahedronGeometry(0.28, 1), starMat);
  orb.position.set(STAR_AT.x, 2.6, STAR_AT.z);
  const glow = new T.PointLight(0xfff0b0, 0, 10, 1.4);
  glow.position.set(STAR_AT.x, 2.6, STAR_AT.z);
  post.add(orb, glow);
  root.add(stone, pit, post);
  let blaze = 0;
  let spin = 0;
  function drawStar(w: World, dt: number): void {
    spin += dt;
    const s = w.ev.star;
    const on = w.ev.on?.k === 'star' && w.ev.on.step !== 'hint';
    stone.visible = on || s?.c === 'stone';
    stone.rotation.y = spin * 0.6;
    stone.position.y = 0.4 + Math.sin(spin * 1.5) * 0.06;
    pit.visible = s?.c === 'pit' && w.t - s.t < 3 * 1440;
    post.visible = s?.c === 'lamp';
    const night = 1 - daylight(w);
    starMat.emissiveIntensity = 0.4 + night * 0.8;
    glow.intensity = post.visible ? night * 16 : 0;
  }
  function drawFire(w: World, dt: number): void {
    const t = w.ev.on?.k === 'theft' ? w.ev.on : null;
    prints.visible = !!t;
    if (t) prints.position.set(t.x, 0, t.z);
    scars.forEach((g, i) => (g.visible = burnt(w, i)));
    const on = w.ev.on;
    smoke.visible = on?.k === 'fire' && on.lot !== undefined;
    if (!smoke.visible || !on) return;
    blaze += dt;
    const big = on.step !== 'hint';
    const [x, z] = LOTS[on.lot!];
    smoke.position.set(x + 2, 0, z + DEEP - 0.6);
    puffs.forEach((o, i) => {
      const k = (blaze * 0.35 + i / puffs.length) % 1;
      o.position.set(Math.sin(i * 2.3 + blaze * 0.4) * 0.5, 2.6 + k * (big ? 3.2 : 2), Math.cos(i * 1.7) * 0.3 - 0.8);
      o.scale.setScalar((big ? 0.45 : 0.22) + k * (big ? 0.6 : 0.3));
    });
    flames.forEach((o, i) => { o.visible = big; o.scale.set(1, 0.8 + Math.abs(Math.sin(blaze * 7 + i * 1.9)) * 0.8, 1); });
  }
  // 나무와 덤불은 마을 밖에만 둔다. 앞쪽은 시야를 가리지 않게 낮은 덤불만. 아직 안 연 땅의 숲은 wilds.ts
  const { r, blob, tree } = woods(root, 9);
  for (let i = -3; i < W + 8; i += 2.3) { tree(i + r(), -1.8 - r()); tree(i + r() * 2, -4.6 - r() * 2); }
  for (let i = 1; i < H + 8; i += 2.3) if (Math.abs(i - WEST) > 1.8) { tree(-1.8 - r(), i + r()); tree(-4.6 - r() * 2, i + r() * 2); }
  for (let i = 0; i < W; i += 1.9) blob(i + r(), 0.2, H + 0.6 + r() * 0.5, 0.45 + r() * 0.25, 0.8);
  for (let i = 0; i < H; i += 1.9) if (Math.abs(i - GATE[1]) > 2) blob(W + 0.6 + r() * 0.5, 0.2, i + r(), 0.45 + r() * 0.25, 0.8);
  // 마을 어귀의 기둥과 훈련장 울타리
  const gate = new T.Group();
  gate.userData.exit = 'meadow';
  for (const z of [GATE[1] - 1, GATE[1] + 2]) { box(0.3, 2, 0.3, W + 0.5, 1, z, timber, gate); gate.add(m.prop('Lantern_Wall', W + 0.5, 1.4, z + 0.17, 0, 0.8)); }
  gate.add(pad(W + 1, GATE[1] + 0.5));
  root.add(gate);
  // 내 밭으로 가는 서쪽 길
  const field = new T.Group();
  field.userData.exit = 'farm';
  for (const z of [WEST - 1, WEST + 2]) box(0.3, 1.5, 0.3, -0.5, 0.75, z, timber, field);
  field.add(m.prop('FarmCrate_Carrot', -0.6, 0, WEST + 2.7, 0.3, 0.8), pad(-1, WEST + 0.5));
  root.add(field);
  root.add(m.prop('Prop_WoodenFence_Single', 20.5, 0, 11.9), m.prop('Prop_WoodenFence_Extension1', 22.5, 0, 11.9), m.prop('Prop_WoodenFence_Extension1', 24.5, 0, 11.9));
  buildFurniture(m, root, w.furn, 'village');
  buildWilds(w, root);
  const lamp = new T.PointLight(0xffc070, 0, 14, 1.3);
  lamp.position.set(14.5, 3, 11);
  const inn = new T.PointLight(0xffa850, 0, 9, 1.4);
  inn.position.set(6, 2, 7);
  root.add(lamp, inn);

  return {
    root,
    key: wideKey(w),
    update(w, me, dt) {
      const night = 1 - daylight(w);
      lamp.intensity = night * 24;
      inn.intensity = night * 22;
      tintGlass(glass, w, true);
      drawLots(w);
      drawNests(w);
      drawFire(w, dt);
      drawStar(w, dt);
      myHouse(w);
      // 내가 건물 뒤에 있으면 그 건물을 흐리게 해서 내가 비쳐 보이게 한다
      for (const h of houses) {
        const [x, z, a, b] = h.s;
        let hide = false;
        if (me) for (let k = 0; k < 4.5 && !hide; k += 0.3) hide = me.x + k > x - 0.2 && me.x + k < x + a + 0.2 && me.z + k > z - 0.2 && me.z + k < z + b + 0.1;
        const was = h.a ?? 1;
        const to = hide ? FAINT : 1;
        const now = was + (to - was) * Math.min(1, dt * 8);
        fade(h, Math.abs(now - to) < 0.02 ? to : now);
      }
    },
  };
}
