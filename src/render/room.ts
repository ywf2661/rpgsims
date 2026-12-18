// 실내(내 집, 주점, 마을 사람의 집): 두 벽과 바닥만 있는 인형의 집. 마을 사람의 집 꾸밈은 homes.ts
import * as T from 'three';
import { PLACES, isHouse, type HouseId } from '../data/places';
import { HOMES } from '../data/homes';
import { center, sizeOf, type World } from '../sim/world';
import { STYLES } from '../data/decor';
import type { Models } from './models';
import { box, buildFurniture, canvas, color, daylight, flicker, homeKey, tintGlass, windowAt, type Stage } from './props';

const TALL = 3.1; // 벽 높이
const TAVERN = { wall: 0xf0cdae, floor: 22, light: 41, windows: [[2.5, 0], [7.2, 0]], side: [1.6, 6.2] };
// 내 집의 창: 단계마다 뒤 벽(문은 3~4칸)과 옆 벽
const PANES = [{ windows: [1, 6.2], side: [4.6] }, { windows: [1, 6.2, 9.2], side: [4.6, 7.4] }, { windows: [1, 6.5, 11.5], side: [4.6, 8.2] }];

export function buildRoom(m: Models, w: World, place: 'home' | 'tavern' | HouseId): Stage {
  const { exits: [exit] } = PLACES[place];
  const [W, H] = sizeOf(w, place);
  const pane = PANES[w.home.tier - 1];
  const look = isHouse(place) ? { ...HOMES[place], light: 41, windows: HOMES[place].windows.map((x) => [x, 0]) } : place === 'tavern' ? TAVERN : { ...STYLES[w.hero?.house ?? 0], windows: pane.windows.map((x) => [x, 0]), side: pane.side };
  const root = new T.Group();
  const wood = color(0x6b4029);
  const dark = color(0x4f2d1f);
  const plaster = color(look.wall);
  const glass = new T.MeshBasicMaterial();
  const add = (...a: [number, number, number, number, number, number, T.Material]) => box(...a, root);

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
  const [l, r] = [exit.cell[0] - 0.18, exit.cell[0] + 1.18];
  add(l, TALL, 0.25, l / 2, TALL / 2, -0.13, plaster);
  add(W - r, TALL, 0.25, (r + W) / 2, TALL / 2, -0.13, plaster);
  add(r - l, TALL - 2.25, 0.25, (l + r) / 2, (TALL + 2.25) / 2, -0.13, plaster);
  add(0.25, TALL, H, -0.13, TALL / 2, H / 2, plaster);
  for (const x of [0, W]) add(0.24, TALL, 0.34, x, TALL / 2, -0.12, wood);
  add(0.34, TALL, 0.24, -0.12, TALL / 2, H, wood);
  add(W + 0.3, 0.24, 0.38, W / 2, TALL, -0.12, wood);
  add(0.38, 0.24, H + 0.3, -0.12, TALL, H / 2, wood);
  add(0.3, 0.16, H, -0.1, 0.95, H / 2, wood);
  for (const x of [l, r]) add(0.16, 2.3, 0.34, x, 1.15, -0.1, wood);
  add(r - l + 0.15, 0.16, 0.34, (l + r) / 2, 2.3, -0.1, wood);

  const door = new T.Group();
  door.position.set(exit.cell[0] - 0.05, 0, -0.08);
  box(1.1, 2.2, 0.09, 0.55, 1.1, 0, dark, door);
  for (const y of [0.4, 1.1, 1.8]) box(1.12, 0.1, 0.12, 0.55, y, 0.01, wood, door);
  door.userData.exit = exit.to;
  root.add(door);

  for (const [x] of look.windows) { const g = windowAt(1.5, 1.05, wood, glass); g.position.set(x, 1.95, 0.03); root.add(g); }
  for (const z of look.side) { const g = windowAt(1.5, 1.05, wood, glass); g.position.set(0.03, 1.95, z); g.rotation.y = Math.PI / 2; root.add(g); }
  const p = m.prop;
  if (place === 'tavern') {
    const rug = new T.Mesh(new T.PlaneGeometry(1.7, 4), color(0x9c3434));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(5, 0.012, 4.5);
    rug.receiveShadow = true;
    root.add(rug, p('Banner_1', 4.9, 2.35, 0.2, 0, 0.75), p('Shelf_Small_Bottles', 0.05, 1.75, 3.9, Math.PI / 2), p('Lantern_Wall', 9.4, 1.5, 0.05, 0, 0.8), p('Lantern_Wall', 0.05, 1.4, 4.9, Math.PI / 2, 0.8));
  } else if (isHouse(place)) {
    const cloth = color(0x7f8a5a);
    for (const [name, x, y, z, r, s] of HOMES[place].deco) {
      if (name !== 'mat') { root.add(p(name, x, y, z, r, s)); continue; }
      box(0.95, 0.05, 0.95, x, 0.026, z, cloth, root).castShadow = false; // 깔개
    }
  } else {
    root.add(p('Chest_Wood', 0.75, 0, 5.9, Math.PI / 2, 0.8), p('Peg_Rack', 4.8, 1.8, 0.05), p('Shelf_Small_Bottles', 0.05, 1.75, 2.8, Math.PI / 2), p('Book_Stack_1', 0.4, 0, 6.6, 0.4, 1.2));
  }
  const flames = buildFurniture(m, root, w.furn, place);

  const lamp = new T.PointLight(0xffc070, 10, 11, 1.5);
  lamp.position.set(W / 2, 3, H / 2);
  root.add(lamp);
  const pot = w.furn.find((f) => f.place === place && f.kind === 'pot');
  const fire = new T.PointLight(0xff8a3c, 10, 8, 1.6);
  if (pot) { const [x, z] = center(pot); fire.position.set(x, 0.7, z); root.add(fire); }
  let dim = 0; // 내가 누우면 등불을 낮춘다
  return {
    root,
    key: place === 'home' ? homeKey(w) : undefined,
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
