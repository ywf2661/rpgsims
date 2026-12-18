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
};
// 꾸밈을 아직 정하지 않은 사람의 수수한 집
export const PLAIN: NestLook = {
  wall: 0xe2d6bc, floor: 30, windows: [2, 7.2], side: [3.6],
  deco: [['Barrel', 9.5, 0, 6.5, 0, 0.8], ['Vase_4', 0.5, 0, 7.5, 0], ['Lantern_Wall', 0.06, 1.5, 4, Q, 0.8]],
  solid: [[9, 6, 1, 1], [0, 7, 1, 1]],
  spot: { cell: [1, 6], face: [0, 6], anim: 'fold', mins: 40 },
  out: { wall: 'Plaster', roof: 0xb8a07a, side: false },
};
