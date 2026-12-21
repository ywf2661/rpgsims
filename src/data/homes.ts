// 마을 사람의 집 안: 벽과 바닥 색, 창, 주인다운 꾸밈 소품, 주인이 집에서 쉬는 자리
// 꾸밈이 차지하는 바닥 칸은 places.ts의 solid에 있다. 가구(침대 둘, 솥, 긴 식탁)는 집마다 같은 자리다
import type { Npc } from './folk';
import type { HouseId } from './places';
import type { Cell } from '../sim/path';
import type { Anim } from '../sim/world';

// prop은 models.json의 props 이름. 'mat'은 그림에서 납작한 깔개로 그린다. 벽에 거는 것은 y를 띄운다
export type Deco = [prop: string, x: number, y: number, z: number, rot: number, scale?: number];
// 취미 자리: cell에 서서 face 쪽을 보고 anim을 mins분 동안 한다
export type Spot = { cell: Cell; face: Cell; anim: Anim; mins: number };
export type Home = { name: string; wall: number; floor: number; windows: number[]; side: number[]; deco: Deco[]; spots: Partial<Record<Npc, Spot>> };

const Q = Math.PI / 2;
export const HOMES: Record<HouseId, Home> = {
  // 전사와 수도사: 한쪽은 무기, 한쪽은 고요한 깔개와 화분
  house1: {
    name: '도르가와 미렌의 집', wall: 0xd9c4a0, floor: 26, windows: [2, 8.6], side: [5.5],
    deco: [['WeaponStand', 7.5, 0, 0.5, 0], ['Shield_Wooden', 6.6, 1.5, 0.08, 0, 0.9], ['mat', 1.5, 0, 5.5, 0], ['Vase_4', 0.5, 0, 7.5, 0], ['Lantern_Wall', 0.06, 1.5, 4, Q, 0.8]],
    spots: {
      dorga: { cell: [7, 1], face: [7, 0], anim: 'use', mins: 40 },
      miren: { cell: [1, 5], face: [0, 5], anim: 'kneel', mins: 40 },
    },
  },
  // 궁수와 도적: 사과 통과 화분 / 자물쇠 상자와 술잔
  house2: {
    name: '세라와 핀의 집', wall: 0xe8dcc0, floor: 34, windows: [2, 8.6], side: [3.6],
    deco: [['Barrel_Apples', 0.5, 0, 5.5, Q], ['Vase_4', 0.5, 0, 6.5, 0], ['Chest_Wood', 9.5, 0, 5.5, -Q, 0.8], ['Chest_Wood', 9.5, 0, 6.5, -Q, 0.8], ['Chalice', 5.5, 0.82, 5.5, 0], ['Shelf_Small_Bottles', 7.5, 1.75, 0.06, 0], ['Lantern_Wall', 0.06, 1.5, 4.4, Q, 0.8]],
    spots: {
      sera: { cell: [1, 5], face: [0, 5], anim: 'use', mins: 40 },
      fin: { cell: [8, 5], face: [9, 5], anim: 'kneel', mins: 40 },
    },
  },
  // 마법사와 사제: 책장과 책 더미, 물약 / 세 갈래 촛대와 깃발
  house3: {
    name: '아젤과 로웬의 집', wall: 0xdcd3e6, floor: 18, windows: [2, 8.6], side: [3.2],
    deco: [['Bookcase_2', 7.5, 0, 0.45, 0, 0.8], ['Book_Stack_1', 0.5, 0, 4.5, 0.4, 1.2], ['Potion_1', 7.2, 1.9, 0.3, 0], ['CandleStick_Triple', 0.5, 0, 6.5, 0, 1.3], ['Banner_1', 0.08, 2.2, 6.5, Q, 0.7], ['Scroll_1', 4.9, 0.82, 5.4, 0.3]],
    spots: {
      azel: { cell: [7, 1], face: [7, 0], anim: 'fold', mins: 40 },
      rowen: { cell: [1, 6], face: [0, 6], anim: 'kneel', mins: 40 },
    },
  },
};

// ── 새 사람의 집(places.ts의 NESTS): 꾸밈은 사는 사람의 것이다. 이름은 「브람의 집」(world.ts의 placeName) ──
// solid: 꾸밈이 차지하는 바닥 칸, spot: 취미 자리, out: 바깥 겉벽과 지붕(마을 그림의 집과 같은 꼴)
export type Out = { wall: string; roof: number; side: boolean };
export type NestLook = Omit<Home, 'name' | 'spots'> & { solid: [x: number, z: number, w: number, d: number][]; spot: Spot; out: Out };
// 가구는 집마다 같다: 침대(0,0), 솥(8,0), 긴 식탁(4,4). 문은 뒤 벽 (5,0)
export const NEST_HOMES: Partial<Record<Npc, NestLook>> = {
  // 대장장이: 작업대와 연장 걸이, 쇠붙이를 넣은 궤짝, 상자 더미
  bram: {
    wall: 0xc9b6a0, floor: 22, windows: [7.2], side: [3.6],
    deco: [['Workbench', 3, 0, 0.5, 0, 0.9], ['Peg_Rack', 0.06, 1.5, 4.6, Q, 1], ['Crate_Wooden', 0.5, 0, 6.5, 0.2, 0.75], ['Crate_Wooden', 0.5, 0, 7.4, -0.1, 0.7], ['Chest_Wood', 9.5, 0, 6.5, -Q, 0.8], ['Lantern_Wall', 0.06, 1.5, 3, Q, 0.8]],
    solid: [[2, 0, 2, 1], [0, 6, 1, 2], [9, 6, 1, 1]],
    spot: { cell: [3, 1], face: [3, 0], anim: 'use', mins: 40 },
    out: { wall: 'UnevenBrick', roof: 0x8a7464, side: true },
  },
  // 음유시인: 깃발, 의자, 술잔. 의자 곁에서 노래를 맞춰 본다
  rina: {
    wall: 0xe6d3c8, floor: 30, windows: [2, 7.2], side: [3.6],
    deco: [['Banner_2', 0.08, 2.2, 6, Q, 0.7], ['Stool', 0.5, 0, 6.5, 0, 0.9], ['Chalice', 5.5, 0.82, 5.5, 0], ['Vase_4', 9.5, 0, 7.5, 0], ['Lantern_Wall', 0.06, 1.5, 4, Q, 0.8]],
    solid: [[0, 6, 1, 1], [9, 7, 1, 1]],
    spot: { cell: [1, 6], face: [0, 6], anim: 'talk', mins: 40 },
    out: { wall: 'Plaster', roof: 0xd9a0c0, side: false },
  },
  // 요리사: 큰 가마솥, 당근 상자, 사과 통, 병 선반
  osk: {
    wall: 0xe8d8b0, floor: 26, windows: [2, 7.2], side: [3.6],
    deco: [['Cauldron', 0.5, 0, 6.5, 0, 0.8], ['FarmCrate_Carrot', 9.5, 0, 6.5, 0, 0.8], ['Barrel_Apples', 9.5, 0, 7.5, 0], ['Shelf_Small_Bottles', 3, 1.75, 0.06, 0], ['Lantern_Wall', 0.06, 1.5, 4, Q, 0.8]],
    solid: [[0, 6, 1, 1], [9, 6, 1, 2]],
    spot: { cell: [1, 6], face: [0, 6], anim: 'use', mins: 40 },
    out: { wall: 'Plaster', roof: 0xe8b070, side: true },
  },
  // 기사가 되고 싶은 젊은이: 허수아비, 무기 걸이, 방패와 깃발
  teo: {
    wall: 0xd4d0c4, floor: 18, windows: [7.2], side: [3.6],
    deco: [['Dummy', 0.5, 0, 6.5, Q, 0.9], ['WeaponStand', 3, 0, 0.5, 0], ['Shield_Wooden', 0.06, 1.5, 4.5, Q, 0.9], ['Banner_1', 9.94, 2.2, 4.5, -Q, 0.7], ['Chest_Wood', 9.5, 0, 6.5, -Q, 0.8]],
    solid: [[0, 6, 1, 1], [3, 0, 1, 1], [9, 6, 1, 1]],
    spot: { cell: [1, 6], face: [0, 6], anim: 'kata', mins: 40 },
    out: { wall: 'UnevenBrick', roof: 0x9aa8c0, side: false },
  },
  // 약초꾼: 화분 둘과 버섯 등, 탁자 위의 약초 단지, 병 선반
  nia: {
    wall: 0xd8e4c8, floor: 34, windows: [2, 7.2], side: [3.6],
    deco: [['Vase_4', 0.5, 0, 6.5, 0], ['Vase_4', 0.5, 0, 7.5, 0.4], ['D_Mushroom', 9.5, 0, 7.5, 0, 0.8], ['Pot_1', 5.5, 0.82, 5.5, 0], ['Shelf_Small_Bottles', 3, 1.75, 0.06, 0], ['Lantern_Wall', 0.06, 1.5, 4, Q, 0.8]],
    solid: [[0, 6, 1, 2], [9, 7, 1, 1]],
    spot: { cell: [1, 6], face: [0, 6], anim: 'kneel', mins: 40 },
    out: { wall: 'Plaster', roof: 0x8fb878, side: true },
  },
  // 늙은 용병: 무기 걸이 앞에서 날을 간다. 방패, 술통, 잔, 궤짝
  god: {
    wall: 0xc4b8a8, floor: 22, windows: [7.2], side: [3.6],
    deco: [['WeaponStand', 3, 0, 0.5, 0], ['Shield_Wooden', 0.06, 1.5, 4.5, Q, 0.9], ['Barrel', 9.5, 0, 6.5, 0, 0.8], ['Mug', 5.2, 0.82, 5.6, 0], ['Chest_Wood', 0.5, 0, 6.5, Q, 0.8], ['Lantern_Wall', 0.06, 1.5, 3, Q, 0.8]],
    solid: [[3, 0, 1, 1], [9, 6, 1, 1], [0, 6, 1, 1]],
    spot: { cell: [3, 1], face: [3, 0], anim: 'use', mins: 40 },
    out: { wall: 'UnevenBrick', roof: 0x7c6a5a, side: true },
  },
  // 장사꾼: 상자와 궤짝이 쌓였다. 궤짝 앞에 앉아 셈을 한다
  mora: {
    wall: 0xe0cca8, floor: 30, windows: [2, 7.2], side: [3.6],
    deco: [['Crate_Wooden', 0.5, 0, 6.5, 0.2, 0.75], ['Crate_Wooden', 0.5, 0, 7.4, -0.1, 0.7], ['Chest_Wood', 9.5, 0, 6.5, -Q, 0.8], ['Chest_Wood', 9.5, 0, 7.5, -Q, 0.8], ['Bottle_1', 5.3, 0.82, 5.4, 0], ['Lantern_Wall', 0.06, 1.5, 4, Q, 0.8]],
    solid: [[0, 6, 1, 2], [9, 6, 1, 2]],
    spot: { cell: [8, 6], face: [9, 6], anim: 'kneel', mins: 40 },
    out: { wall: 'Plaster', roof: 0xc08858, side: false },
  },
  // 별을 보는 학자: 책장, 별 지도, 책 더미, 탁자 위 두루마리와 촛대
  isol: {
    wall: 0xccd0e4, floor: 18, windows: [2, 7.2], side: [3.6],
    deco: [['Bookcase_2', 3, 0, 0.45, 0, 0.8], ['D_StarMap', 0.06, 1.6, 4.5, Q, 0.8], ['Book_Stack_1', 0.5, 0, 6.5, 0.4, 1.2], ['Scroll_1', 5.2, 0.82, 5.4, 0.3], ['CandleStick', 5.8, 0.82, 5.6, 0]],
    solid: [[3, 0, 1, 1], [0, 6, 1, 1]],
    spot: { cell: [3, 1], face: [3, 0], anim: 'fold', mins: 40 },
    out: { wall: 'Plaster', roof: 0x7880b0, side: true },
  },
  // 사냥꾼: 활과 덫을 거는 걸이, 술통, 상자
  kail: {
    wall: 0xc8b898, floor: 22, windows: [2, 7.2], side: [3.6],
    deco: [['Peg_Rack', 0.06, 1.5, 4.6, Q, 1], ['Barrel', 0.5, 0, 6.5, 0, 0.8], ['Crate_Wooden', 9.5, 0, 6.5, 0.2, 0.75], ['Mug', 5.4, 0.82, 5.6, 0], ['Lantern_Wall', 9.94, 1.5, 4, -Q, 0.8]],
    solid: [[0, 6, 1, 1], [9, 6, 1, 1]],
    spot: { cell: [1, 5], face: [0, 5], anim: 'use', mins: 40 },
    out: { wall: 'UnevenBrick', roof: 0x6f8a5a, side: false },
  },
  // 수행자: 깔개 하나와 세 갈래 촛대, 화분, 두루마리. 깔개 위에서 마음을 닦는다
  bern: {
    wall: 0xe4dccc, floor: 34, windows: [2, 7.2], side: [3.6],
    deco: [['mat', 1.5, 0, 5.5, 0], ['CandleStick_Triple', 0.5, 0, 7.5, 0, 1.3], ['Vase_4', 9.5, 0, 7.5, 0], ['Scroll_1', 5.2, 0.82, 5.4, 0.3], ['Lantern_Wall', 0.06, 1.5, 4, Q, 0.8]],
    solid: [[0, 7, 1, 1], [9, 7, 1, 1]],
    spot: { cell: [1, 5], face: [0, 5], anim: 'kneel', mins: 40 },
    out: { wall: 'Plaster', roof: 0xa89070, side: false },
  },
};
// 꾸밈을 아직 정하지 않은 사람의 수수한 집
export const PLAIN: NestLook = {
  wall: 0xe2d6bc, floor: 30, windows: [2, 7.2], side: [3.6],
  deco: [['Barrel', 9.5, 0, 6.5, 0, 0.8], ['Vase_4', 0.5, 0, 7.5, 0], ['Lantern_Wall', 0.06, 1.5, 4, Q, 0.8]],
  solid: [[9, 6, 1, 1], [0, 7, 1, 1]],
  spot: { cell: [1, 6], face: [0, 6], anim: 'fold', mins: 40 },
  out: { wall: 'Plaster', roof: 0xb8a07a, side: false },
};
