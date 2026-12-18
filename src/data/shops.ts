// 가게 안: 벽과 바닥 색, 창, 가구, 꾸밈 소품. 크기는 10×8, 문은 뒤 벽 (5,0)(places.ts의 SHOPS)
// work: 일꾼이 서서 일하는 가구(자리 0). solid: 꾸밈이 차지하는 바닥 칸
import type { Build } from '../sim/town';
import type { Kind } from './furniture';
import type { Deco } from './homes';

export type ShopRoom = {
  wall: number; floor: number; windows: number[]; side: number[]; deco: Deco[];
  solid: [x: number, z: number, w: number, d: number][]; furn: [kind: Kind, x: number, z: number, r: number][]; work: Kind;
};
const Q = Math.PI / 2;
export const BREAD = 3; // 빵 한 덩이 값
export const BREAD_FILL = 60; // 빵을 먹으면 차는 배
export const SHOP_ROOMS: Record<Build, ShopRoom> = {
  // 빵집: 왼쪽 구석의 화덕, 뒤 벽의 계산대, 긴 식탁과 작은 식탁, 빵 상자
  bakery: {
    wall: 0xf0dcc0, floor: 34, windows: [3.4], side: [4.4],
    deco: [['bread', 8.5, 0.87, 0.35, 0], ['Crate_Wooden', 9.5, 0, 6.6, 0.2, 0.7], ['bread', 9.5, 0.62, 6.6, 0.4], ['Barrel', 0.5, 0, 7.4, 0, 0.75], ['Lantern_Wall', 0.06, 1.5, 4.4, Q, 0.8], ['Shelf_Small_Bottles', 3.4, 1.75, 0.06, 0]],
    solid: [[9, 6, 1, 1], [0, 7, 1, 1]],
    furn: [['oven', 0, 0, 0], ['counter', 7, 0, 0], ['long', 3, 4, 0], ['small', 8, 4, 0]],
    work: 'oven',
  },
  // 대장간: 화로, 가운데 모루, 무기 걸이(사고 고치는 곳), 연장 걸이, 물통
  smithy: {
    wall: 0xb9ab9c, floor: 12, windows: [3.2], side: [4.4],
    deco: [['D_Fireplace', 1.1, 0, 0.45, 0, 0.8], ['Peg_Rack', 0.06, 1.5, 5, Q, 1], ['Shield_Wooden', 8.5, 1.6, 0.08, 0, 0.9], ['Barrel', 0.5, 0, 6.6, 0, 0.8], ['Crate_Wooden', 9.5, 0, 6.6, -0.2, 0.7], ['Lantern_Wall', 0.06, 1.5, 3.4, Q, 0.8]],
    solid: [[0, 0, 3, 1], [0, 6, 1, 1], [9, 6, 1, 1]],
    furn: [['anvil', 4, 4, 0], ['rack', 7, 0, 0]],
    work: 'anvil',
  },
  // 여관: 침대 넷, 긴 식탁, 계산대, 술통
  inn: {
    wall: 0xe6d8b8, floor: 26, windows: [1.6, 8.4], side: [3.6],
    deco: [['Banner_1', 0.08, 2.2, 4.6, Q, 0.7], ['Barrel', 0.5, 0, 6.5, 0, 0.8], ['Barrel', 0.5, 0, 7.4, 0.3, 0.8], ['Lantern_Wall', 0.06, 1.5, 3.4, Q, 0.8], ['Mug', 8.6, 0.87, 6.4, 0], ['Vase_4', 9.5, 0, 4.5, 0]],
    solid: [[0, 6, 1, 2], [9, 4, 1, 1]],
    furn: [['bed', 0, 0, 0], ['bed', 2, 0, 0], ['bed', 6, 0, 0], ['bed', 8, 0, 0], ['long', 4, 4, 0], ['desk', 8, 6, 0]],
    work: 'desk',
  },
};
