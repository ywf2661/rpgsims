// 계절: 한 계절은 7일, 한 해는 28일. 날짜에서 계산하고 저장하지 않는다
import type { Crop } from './crops';

export const SEASONS = ['spring', 'summer', 'fall', 'winter'] as const;
export type Season = (typeof SEASONS)[number];
// crop: 제철 작물(하루 일찍 자란다). 겨울은 밭을 쉰다
export const SEASON: Record<Season, { name: string; crop: Crop | null }> = {
  spring: { name: '봄', crop: 'carrot' },
  summer: { name: '여름', crop: 'wheat' },
  fall: { name: '가을', crop: 'pumpkin' },
  winter: { name: '겨울', crop: null },
};
export const seasonOf = (day: number): Season => SEASONS[Math.floor((day - 1) / 7) % 4];
