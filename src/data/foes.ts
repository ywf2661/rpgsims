// 괴물과 초원에 사는 자리
export type FoeKind = 'slime' | 'bat' | 'king';
// hit: 한 대, speed: 칸/초, every: 치는 사이(초), silver: 떨어뜨리는 은화
export const FOES: Record<FoeKind, { name: string; hp: number; hit: number; speed: number; every: number; silver: [number, number]; xp: number }> = {
  slime: { name: '슬라임', hp: 30, hit: 5, speed: 1.1, every: 1.6, silver: [4, 7], xp: 12 },
  bat: { name: '박쥐', hp: 24, hit: 5, speed: 2.2, every: 1.3, silver: [5, 9], xp: 15 },
  king: { name: '대왕슬라임', hp: 130, hit: 9, speed: 0.9, every: 1.8, silver: [25, 35], xp: 45 },
};
// 줄 번호가 괴물의 번호다. 입구(왼쪽)에서 멀수록 세다
export const MEADOW: [kind: FoeKind, x: number, z: number][] = [['slime', 9, 8], ['slime', 13, 14], ['bat', 15, 6], ['slime', 18, 11], ['bat', 21, 16], ['king', 24, 6]];
