// 겉모습: 머리 모양, 머리색, 피부색, 옷. 치장이라 규칙의 어떤 계산에도 쓰지 않는다
import type { Sheet } from './folk';
import type { Color, Hero, Job } from './hero';

export type Hair = Job | 'bald';
// dyed: 머리색을 바꿀 수 있다(두건과 가면은 못 바꾼다)
export const HAIRS: Record<Hair, { name: string; dyed: boolean }> = {
  warrior: { name: '앞머리', dyed: true },
  wizard: { name: '머리와 수염', dyed: true },
  monk: { name: '수염', dyed: true },
  ranger: { name: '초록 두건', dyed: false },
  rogue: { name: '붉은 두건', dyed: false },
  cleric: { name: '가면', dyed: false },
  bald: { name: '민머리', dyed: false },
};
export const HAIR_COLORS = ['#2b2420', '#6b4529', '#d6ae5c', '#9a3a22', '#e6e2da']; // 검은색, 갈색, 금색, 붉은색, 흰색
export const SKINS = ['#f2d2b6', '#ddb08a', '#a9744c', '#6a432c']; // 밝은 쪽부터

// null은 원래 그림 그대로다(마을 사람)
export type Wear = { outfit: Job; color: Color | null; hair: Hair; hairColor: number | null; skin: number | null };

export function wearOf(s: Sheet | Hero): Wear {
  return { outfit: s.job, color: 'goal' in s ? s.color : null, hair: s.job, hairColor: null, skin: null };
}
