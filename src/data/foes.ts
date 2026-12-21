// 괴물과 초원에 사는 자리
import type { Mat } from './mats';
import type { Wild } from './places';

export type FoeKind = 'slime' | 'bat' | 'king' | 'skeleton' | 'dragon' | 'captain' | 'moss' | 'venom' | 'dark' | 'mossKing' | 'knight' | 'blaze' | 'fire' | 'red';
// hit: 한 대, speed: 칸/초, every: 치는 사이(초), silver: 떨어뜨리는 은화, drops: 떨어뜨리는 재료와 확률
// 주인의 체력과 한 대는 층 레벨의 셋(장비 1·2층 없음, 3층 1단계, 4·5층 2단계)이 60~85%(5층은 물약 셋을 들고 작전에 따라 30~80%) 이기게 맞췄다(deep.test)
// quirk: 버릇. poison 맞은 사람이 몇 초 동안 조금씩 체력을 잃는다, grudge 물러난 뒤에도 한 번 더 덤빈다
export const FOES: Record<FoeKind, { name: string; hp: number; hit: number; speed: number; every: number; silver: [number, number]; xp: number; drops?: [Mat, number][]; quirk?: 'poison' | 'grudge' }> = {
  slime: { name: '슬라임', hp: 30, hit: 5, speed: 1.1, every: 1.6, silver: [4, 7], xp: 12 },
  bat: { name: '박쥐', hp: 24, hit: 5, speed: 2.2, every: 1.3, silver: [5, 9], xp: 15 },
  king: { name: '대왕슬라임', hp: 130, hit: 9, speed: 0.9, every: 1.8, silver: [25, 35], xp: 45 },
  skeleton: { name: '해골', hp: 46, hit: 7, speed: 1.4, every: 1.5, silver: [8, 12], xp: 22, drops: [['scrap', 0.5]] },
  captain: { name: '해골 대장', hp: 400, hit: 18, speed: 1.3, every: 1.6, silver: [30, 45], xp: 60, drops: [['scrap', 1]] }, // 1층 주인
  dragon: { name: '작은 용', hp: 700, hit: 15, speed: 1.0, every: 1.8, silver: [80, 110], xp: 120, drops: [['scale', 1]] },
  // 3층부터의 변종. 그림은 지금 넷의 색과 크기만 바꾼다(render/monsters.ts)
  moss: { name: '이끼 슬라임', hp: 60, hit: 8, speed: 1.0, every: 1.6, silver: [10, 15], xp: 26, drops: [['moss', 0.5]] },
  venom: { name: '독 박쥐', hp: 36, hit: 6, speed: 2.2, every: 1.3, silver: [10, 14], xp: 24, quirk: 'poison' },
  mossKing: { name: '대왕 이끼 슬라임', hp: 800, hit: 19, speed: 0.9, every: 1.8, silver: [90, 120], xp: 150, drops: [['moss', 1], ['moss', 1]] }, // 3층 주인
  dark: { name: '검은 해골', hp: 85, hit: 11, speed: 1.5, every: 1.5, silver: [14, 20], xp: 36, drops: [['scrap', 0.6]], quirk: 'grudge' },
  knight: { name: '뼈 기사', hp: 950, hit: 19, speed: 1.3, every: 1.6, silver: [110, 140], xp: 200, drops: [['moss', 1], ['scrap', 1]] }, // 4층 주인
  blaze: { name: '불 박쥐', hp: 52, hit: 10, speed: 2.3, every: 1.3, silver: [14, 20], xp: 34, drops: [['ember', 0.3]] },
  fire: { name: '불 슬라임', hp: 95, hit: 12, speed: 1.0, every: 1.7, silver: [16, 22], xp: 38, drops: [['ember', 0.5]] },
  red: { name: '붉은 용', hp: 1700, hit: 25, speed: 1.0, every: 1.8, silver: [160, 200], xp: 300, drops: [['scale', 1], ['ember', 1]] }, // 5층 주인
};
// 초원의 괴물. 줄 번호가 괴물의 번호다. 입구(왼쪽)에서 멀수록 세다. 던전의 괴물은 그날의 층이 세운다(sim/floor.ts)
export const DEN: [kind: FoeKind, place: Wild, x: number, z: number][] = [
  ['slime', 'meadow', 9, 8], ['slime', 'meadow', 13, 14], ['bat', 'meadow', 15, 6], ['slime', 'meadow', 18, 11], ['bat', 'meadow', 21, 16], ['king', 'meadow', 24, 6],
];
