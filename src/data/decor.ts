// 내 집: 단계와 모양. 단계의 값(cost)은 표만 고치면 바뀐다. 규칙은 home.ts
import type { Mat } from './mats';

// stage: 열리는 마을 단계(town.ts의 STAGE 번호), hands: 와서 도와줄 친구 수
export type Cost = { gold: number; mats: Partial<Record<Mat, number>>; stage: number; hands: number };
// w·h: 방 크기(칸). 장소 home은 가장 큰 단계의 크기로 잡고 그 밖은 막는다. solid: 그 단계에만 있는 걸을 수 없는 칸(돌집의 다락 계단)
export const TIERS: { name: string; w: number; h: number; cost: Cost | null; solid?: [x: number, z: number, w: number, d: number][] }[] = [
  { name: '허름한 오두막', w: 8, h: 7, cost: null },
  { name: '나무집', w: 11, h: 9, cost: { gold: 1000, mats: { scrap: 15 }, stage: 1, hands: 2 } },
  { name: '돌집', w: 16, h: 11, cost: { gold: 3000, mats: { scrap: 30, scale: 8 }, stage: 2, hands: 3 }, solid: [[10, 0, 3, 1]] },
];
// floor: 널빤지 색상(hsl의 h), light: 밝기(%), roof: 바깥 지붕 색(기와 그림의 밝기에 이 색을 입힌다)
export const STYLES: { name: string; wall: number; floor: number; light: number; roof: number }[] = [
  { name: '볕 드는 집', wall: 0xe9d3b0, floor: 30, light: 41, roof: 0xb4472f },
  { name: '숲속 집', wall: 0xb7c49a, floor: 24, light: 30, roof: 0x5a8a3c },
  { name: '바닷가 집', wall: 0xbfd9e6, floor: 40, light: 62, roof: 0x3f6496 },
];
