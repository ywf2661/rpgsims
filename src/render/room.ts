// 실내(내 집, 주점, 마을 사람의 집): 두 벽과 바닥만 있는 인형의 집. 마을 사람의 집 꾸밈은 homes.ts
import * as T from 'three';
import { PLACES, isHouse, isShop, type Dwelling, type ShopId } from '../data/places';
import { SHOP_ROOMS } from '../data/shops';
import { center, homeIn, ours, shopAt, sizeOf, type World } from '../sim/world';
import { FLOORS, STYLES, WALLS } from '../data/decor';
import type { Models } from './models';
import { box, buildFurniture, canvas, color, daylight, flicker, homeKey, loaf, tintGlass, windowAt, type Stage } from './props';

const TALL = 3.1; // 벽 높이
const HIGH = [2.4, 3.1, 4.2]; // 내 집 벽 높이: 오두막은 낮고, 돌집은 다락이 들어갈 만큼 높다
const LOFT = 13; // 돌집 다락이 시작하는 곳. 계단은 10부터 오르고 그 밑(9,0)이 2층으로 가는 칸(places.ts). 계단 칸은 decor.ts의 TIERS가 막는다
const DECK = 2.8; // 다락 바닥 높이
const TAVERN = { wall: 0xf0cdae, floor: 22, light: 41, windows: [[2.5, 0], [7.2, 0]], side: [1.6, 6.2] };
// 내 집의 창: 단계마다 뒤 벽(문은 3~4칸)과 옆 벽
const PANES = [{ windows: [1, 6.2], side: [4.6] }, { windows: [1, 6.2, 9.2], side: [4.6, 7.4] }, { windows: [1, 6.5, 14.5], side: [4.6, 8.6] }];
const UPSTAIRS = { windows: [[3.8, 0], [7, 0]], side: [3.8] }; // 2층 침실의 창

export function buildRoom(m: Models, w: World, place: 'home' | 'upstairs' | 'tavern' | Dwelling | ShopId): Stage {
  const { exits: [exit] } = PLACES[place];
  const [W, H] = sizeOf(w, place);
  const pane = PANES[w.home.tier - 1];
  const inn = isHouse(place) ? homeIn(w, place) : isShop(place) ? SHOP_ROOMS[shopAt(w, place)!.k] : null; // 집과 가게는 꾸밈 표대로
  const base = inn ? { ...inn, light: 41, windows: inn.windows.map((x) => [x, 0]) } : place === 'tavern' ? TAVERN : place === 'upstairs' ? { ...STYLES[w.hero?.house ?? 0], ...UPSTAIRS } : { ...STYLES[w.hero?.house ?? 0], windows: pane.windows.map((x) => [x, 0]), side: pane.side };
  // 내 집은 바른 벽지와 깐 바닥재가 모양의 색을 덮는다
  const [wp, fp] = ours(place) ? [WALLS[w.home.wall], FLOORS[w.home.floor]] : [undefined, undefined];
  const look = { ...base, wall: wp?.color ?? base.wall, floor: fp?.hue ?? base.floor, light: fp?.light ?? base.light };
  const up = place === 'upstairs'; // 문 대신 계단 구멍
  const root = new T.Group();
  const wood = color(0x6b4029);
  const dark = color(0x4f2d1f);
  const glass = new T.MeshBasicMaterial();
  const add = (...a: [number, number, number, number, number, number, T.Material]) => box(...a, root);
  const tier = place === 'home' ? w.home.tier : 0;
  const tall = tier ? HIGH[tier - 1] : up ? 2.9 : TALL;
  // 벽 재질: 오두막은 거친 널판(고른 모양의 벽 색을 입힌다), 그 밖은 회벽
  const plaster = color(look.wall);
  const boards = tier === 1 ? canvas(256, 256, (g, rr) => {
    for (let x = 0; x < 256; ) {
      const bw = 26 + rr() * 22;
      const v = 205 + rr() * 40;
      g.fillStyle = `rgb(${v},${v - 6},${v - 14})`;
      g.fillRect(x, 0, bw, 256);
      g.fillStyle = 'rgba(70,45,25,.18)';
      for (let k = 0; k < 4; k++) g.fillRect(x + rr() * bw, rr() * 200, 2, 30 + rr() * 60);
      g.fillStyle = 'rgba(50,30,15,.75)';
      g.fillRect(x, 0, 3, 256);
      g.fillStyle = 'rgba(50,30,15,.6)';
      for (const y of [40 + rr() * 20, 190 + rr() * 30]) { g.beginPath(); g.arc(x + bw / 2, y, 2.5, 0, 7); g.fill(); } // 못
      x += bw;
    }
  }) : null;
  if (boards) boards.wrapS = boards.wrapT = T.RepeatWrapping;
  const wall = (len: number) => {
    if (!boards) return plaster;
    const t = boards.clone();
    t.repeat.set(len / 1.6, 1);
    t.needsUpdate = true;
    return new T.MeshLambertMaterial({ map: t, color: look.wall });
  };

  // 널빤지 바닥
  const planks = canvas(512, 512, (g, r) => {
    for (let i = 0; i < 8; i++)
      for (let y = -r() * 200; y < 512; ) {
        const l = 150 + r() * 160;
        g.fillStyle = `hsl(${look.floor + r() * 4} 42% ${look.light - 4 + r() * 8}%)`;
        g.fillRect(i * 64, y, 64, l);
        g.fillStyle = 'rgba(60,25,10,.16)';
        for (let k = 0; k < 5; k++) g.fillRect(i * 64 + r() * 60, y + r() * l * 0.6, 2, l * 0.4 * r());
        g.fillStyle = 'rgba(45,20,10,.7)';
        g.fillRect(i * 64, y, 64, 3);
        g.fillRect(i * 64, y, 3, l);
        y += l;
      }
  });
  planks.wrapS = planks.wrapT = T.RepeatWrapping;
  planks.repeat.set(W / 4, H / 4);
  const floor = new T.Mesh(new T.PlaneGeometry(W, H), new T.MeshLambertMaterial({ map: planks }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(W / 2, 0.001, H / 2);
  floor.receiveShadow = true;
  root.add(floor);
  add(W + 0.5, 0.45, H + 0.5, W / 2, -0.24, H / 2, dark);

  // 벽: 뒤쪽과 왼쪽만. 문 자리를 비운다
  const [l, r] = up ? [W, W] : [exit.cell[0] - 0.18, exit.cell[0] + 1.18];
  add(l, tall, 0.25, l / 2, tall / 2, -0.13, wall(l));
  add(W - r, tall, 0.25, (r + W) / 2, tall / 2, -0.13, wall(W - r));
  if (!up) add(r - l, tall - 2.25, 0.25, (l + r) / 2, (tall + 2.25) / 2, -0.13, wall(r - l));
  add(0.25, tall, H, -0.13, tall / 2, H / 2, wall(H));
  for (const x of [0, W]) add(0.24, tall, 0.34, x, tall / 2, -0.12, wood);
  add(0.34, tall, 0.24, -0.12, tall / 2, H, wood);
  add(W + 0.3, 0.24, 0.38, W / 2, tall, -0.12, wood);
  add(0.38, 0.24, H + 0.3, -0.12, tall, H / 2, wood);
  add(0.3, 0.16, H, -0.1, 0.95, H / 2, wood);
  if (!up) for (const x of [l, r]) add(0.16, 2.3, 0.34, x, 1.15, -0.1, wood);
  if (!up) add(r - l + 0.15, 0.16, 0.34, (l + r) / 2, 2.3, -0.1, wood);

  const door = new T.Group();
  if (up) { // 계단 구멍과 둘레 난간. 구멍 옆 칸(1,0)에 서면 내려간다
    box(0.9, 0.03, 2.2, 0.55, 0.005, 1.2, color(0x1e120b), door);
    for (let k = 0; k < 3; k++) box(0.85, 0.04, 0.3, 0.55, -0.1 - k * 0.22, 0.4 + k * 0.32, wood, door);
    for (let z = 0.25; z < 2.35; z += 0.42) box(0.06, 0.8, 0.06, 1.05, 0.4, z, wood, door);
    box(0.08, 0.07, 2.25, 1.05, 0.82, 1.2, dark, door);
    for (const x of [0.2, 0.62]) box(0.06, 0.8, 0.06, x, 0.4, 2.33, wood, door);
    box(0.95, 0.07, 0.08, 0.55, 0.82, 2.33, dark, door);
  } else {
    door.position.set(exit.cell[0] - 0.05, 0, -0.08);
    box(1.1, 2.2, 0.09, 0.55, 1.1, 0, dark, door);
    for (const y of [0.4, 1.1, 1.8]) box(1.12, 0.1, 0.12, 0.55, y, 0.01, wood, door);
  }
  door.userData.exit = exit.to;
  root.add(door);

  // 창: 오두막은 작고 낮게, 돌집은 크게. 돌집 다락 위의 창은 다락 높이에
  const [ww, wh, wy] = tier === 1 ? [1.1, 0.8, 1.55] : tier === 3 ? [1.5, 1.5, 2.15] : [1.5, 1.05, 1.95];
  for (const [x] of look.windows) { const up = tier === 3 && x > LOFT; const g = windowAt(ww, up ? 1.05 : wh, wood, glass); g.position.set(x, up ? DECK + 0.8 : wy, 0.03); root.add(g); }
  for (const z of look.side) { const g = windowAt(ww, wh, wood, glass); g.position.set(0.03, wy, z); g.rotation.y = Math.PI / 2; root.add(g); }
  if (tier || up) homeShell(m, root, up ? 2 : tier, W, H, tall, [l, r], wood, dark);
  const p = m.prop;
  if (place === 'tavern') {
    const rug = new T.Mesh(new T.PlaneGeometry(1.7, 4), color(0x9c3434));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(5, 0.012, 4.5);
    rug.receiveShadow = true;
    root.add(rug, p('Banner_1', 4.9, 2.35, 0.2, 0, 0.75), p('Shelf_Small_Bottles', 0.05, 1.75, 3.9, Math.PI / 2), p('Lantern_Wall', 9.4, 1.5, 0.05, 0, 0.8), p('Lantern_Wall', 0.05, 1.4, 4.9, Math.PI / 2, 0.8));
  } else if (inn) {
    const cloth = color(0x7f8a5a);
    for (const [name, x, y, z, r, s] of inn.deco) {
      if (name === 'bread') { loaf(root, x, y, z); loaf(root, x + 0.3, y, z + 0.1); continue; }
      if (name !== 'mat') { root.add(p(name, x, y, z, r, s)); continue; }
      box(0.95, 0.05, 0.95, x, 0.026, z, cloth, root).castShadow = false; // 깔개
    }
  } // 내 집 두 층은 놓은 물건(w.furn)만 그린다. 꾸미는 것은 사람 몫이다
  const flames = buildFurniture(m, root, w.furn, place);

  const lamp = new T.PointLight(0xffc070, 10, 11, 1.5);
  lamp.position.set(W / 2, Math.min(3, tall - 0.2), H / 2);
  root.add(lamp);
  const pot = w.furn.find((f) => f.place === place && f.kind === 'pot');
  const fire = new T.PointLight(0xff8a3c, 10, 8, 1.6);
  if (pot) { const [x, z] = center(pot); fire.position.set(x, 0.7, z); root.add(fire); }
  let dim = 0; // 내가 누우면 등불을 낮춘다
  return {
    root,
    key: place === 'home' || up ? homeKey(w) : undefined,
    update(w, _me, dt) {
      const inside = w.people.filter((q) => q.place === place && !q.hidden);
      dim += ((inside.length && inside.every((q) => q.anim === 'lay') ? 1 : 0) - dim) * (1 - Math.exp(-dt * 3));
      const day = daylight(w);
      lamp.intensity = (1 - day) * 26 * (1 - dim * 0.85);
      fire.intensity = 8 + (1 - day) * 8 + Math.sin(performance.now() / 90) * 1.5;
      tintGlass(glass, w, false);
      flicker(flames);
      const open = inside.some((q) => Math.hypot(q.x - exit.cell[0] - 0.5, q.z) < 1.6);
      door.rotation.y += ((open ? 1.9 : 0) - door.rotation.y) * Math.min(1, dt * 6);
    },
  };
}

// 내 집의 단계마다 다른 벽 꾸밈: 오두막은 덧댄 판자, 나무집부터 기둥과 들보, 돌집은 아래쪽 돌벽과 다락, 다락 계단
function homeShell(m: Models, root: T.Group, tier: number, W: number, H: number, tall: number, [l, r]: number[], wood: T.Material, dark: T.Material): void {
  const add = (...a: [number, number, number, number, number, number, T.Material]) => box(...a, root);
  const p = m.prop;
  if (tier === 1) {
    const patch = color(0xa57a4f);
    add(0.95, 0.32, 0.05, 7.1, 1.15, 0.03, patch).rotation.z = 0.1;
    add(0.7, 0.26, 0.05, 6.6, 0.55, 0.03, patch).rotation.z = -0.07;
    add(0.05, 0.3, 0.9, 0.03, 1.75, 1.6, patch).rotation.x = 0.08;
    return;
  }
  // 기둥과 천장 들보 끝
  const posts = tier === 2 ? { x: [2.2, 7.7, 10.3], z: [1.6, 6.0] } : { x: [2.2, 8.4], z: [1.6, 6.4] };
  for (const x of posts.x) if (x < W - 0.3) add(0.22, tall, 0.12, x, tall / 2, 0.02, wood);
  for (const z of posts.z) if (z < H - 0.3) add(0.12, tall, 0.22, 0.02, tall / 2, z, wood);
  for (let x = 0.7; x < W - 0.3; x += 1.4) if (tier < 3 || x < LOFT - 0.3) add(0.18, 0.18, 0.55, x, tall - 0.22, 0.28, wood);
  for (let z = 0.7; z < H - 0.3; z += 1.4) add(0.55, 0.18, 0.18, 0.28, tall - 0.22, z, wood);
  if (tier < 3) return;
  // 아래쪽 돌벽. 돌 무늬는 벽 길이만큼 되풀이한다
  const stones = canvas(256, 128, (g, rr) => {
    g.fillStyle = '#5d5248';
    g.fillRect(0, 0, 256, 128);
    for (let y = 0; y < 128; y += 32) for (let x = -rr() * 40; x < 256; ) {
      const w = 34 + rr() * 30;
      g.fillStyle = `hsl(${28 + rr() * 12} ${10 + rr() * 8}% ${48 + rr() * 14}%)`;
      g.beginPath();
      g.roundRect(x + 2, y + 2, w - 4, 28, 7);
      g.fill();
      x += w;
    }
  });
  stones.wrapS = stones.wrapT = T.RepeatWrapping;
  const stone = (len: number) => { const t = stones.clone(); t.repeat.set(len / 2.4, 1); t.needsUpdate = true; return new T.MeshLambertMaterial({ map: t }); };
  const low = 1.2;
  add(l, low, 0.32, l / 2, low / 2, -0.02, stone(l));
  add(W - r, low, 0.32, (r + W) / 2, low / 2, -0.02, stone(W - r));
  add(0.32, low, H, -0.02, low / 2, H / 2, stone(H));
  add(W, 0.08, 0.38, W / 2, low, 0.0, wood);
  add(0.38, 0.08, H, 0.0, low, H / 2, wood);
  // 다락: 뒤 벽에 붙은 마루와 난간, 받치는 들보
  const deep = 1.5;
  add(W - LOFT, 0.22, deep, (W + LOFT) / 2, DECK - 0.11, deep / 2, wood);
  for (let x = LOFT + 0.4; x < W; x += 1.1) add(0.16, 0.2, deep, x, DECK - 0.32, deep / 2, dark);
  for (let x = LOFT + 0.15; x < W; x += 0.45) add(0.07, 0.8, 0.07, x, DECK + 0.4, deep - 0.05, wood);
  add(W - LOFT, 0.09, 0.11, (W + LOFT) / 2, DECK + 0.82, deep - 0.05, dark);
  root.add(p('Barrel', W - 0.7, DECK, 0.6, 0, 0.7), p('Crate_Wooden', W - 1.6, DECK, 0.55, 0.3, 0.6), p('Book_Stack_1', LOFT + 0.9, DECK, 0.45, 0.5, 1.2));
  // 계단: 10에서 다락까지 오른다. 누르면 2층으로 간다
  const flight = new T.Group();
  flight.userData.exit = 'upstairs';
  root.add(flight);
  const from = 10, n = 9, step = (LOFT - from) / n;
  for (let k = 0; k < n; k++) {
    const h = ((k + 1) * DECK) / n;
    box(step, 0.08, 1.0, from + step * (k + 0.5), h - 0.04, 0.5, wood, flight); // 디딤판
    box(step, h - 0.08, 0.9, from + step * (k + 0.5), (h - 0.08) / 2, 0.45, dark, flight);
  }
  box(Math.hypot(LOFT - from, DECK), 0.08, 0.08, (from + LOFT) / 2, DECK / 2 + 0.85, 0.98, dark, flight).rotation.z = Math.atan2(DECK, LOFT - from);
  box(0.09, 0.95, 0.09, from + 0.1, 0.47 + DECK / n, 0.98, dark, flight);
  root.add(p('Lantern_Wall', 2.2, 2.6, 0.1, 0, 0.8));
}
