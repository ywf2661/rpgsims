// 괴물과 초원에 사는 자리
import type { Mat } from './mats';
import type { Wild } from './places';

export type FoeKind = 'slime' | 'bat' | 'king' | 'skeleton' | 'dragon' | 'captain';
// hit: 한 대, speed: 칸/초, every: 치는 사이(초), silver: 떨어뜨리는 은화, drops: 떨어뜨리는 재료와 확률
export const FOES: Record<FoeKind, { name: string; hp: number; hit: number; speed: number; every: number; silver: [number, number]; xp: number; drops?: [Mat, number][] }> = {
  slime: { name: '슬라임', hp: 30, hit: 5, speed: 1.1, every: 1.6, silver: [4, 7], xp: 12 },
  bat: { name: '박쥐', hp: 24, hit: 5, speed: 2.2, every: 1.3, silver: [5, 9], xp: 15 },
  king: { name: '대왕슬라임', hp: 130, hit: 9, speed: 0.9, every: 1.8, silver: [25, 35], xp: 45 },
  skeleton: { name: '해골', hp: 46, hit: 7, speed: 1.4, every: 1.5, silver: [8, 12], xp: 22, drops: [['scrap', 0.5]] },
  captain: { name: '해골 대장', hp: 240, hit: 10, speed: 1.3, every: 1.6, silver: [30, 45], xp: 60, drops: [['scrap', 1]] }, // 1층 주인
  dragon: { name: '작은 용', hp: 650, hit: 14, speed: 1.0, every: 1.8, silver: [80, 110], xp: 120, drops: [['scale', 1]] },
};
// 줄 번호가 괴물의 번호다. 초원은 입구(왼쪽)에서 멀수록 세다
export const DEN: [kind: FoeKind, place: Wild, x: number, z: number][] = [
  ['slime', 'meadow', 9, 8], ['slime', 'meadow', 13, 14], ['bat', 'meadow', 15, 6], ['slime', 'meadow', 18, 11], ['bat', 'meadow', 21, 16], ['king', 'meadow', 24, 6],
  ['skeleton', 'cave1', 5, 14], ['skeleton', 'cave1', 12, 5], ['skeleton', 'cave1', 12, 12], ['bat', 'cave1', 10, 15], ['skeleton', 'cave1', 20, 10], ['bat', 'cave1', 21, 15],
  ['dragon', 'cave2', 12, 7],
];
