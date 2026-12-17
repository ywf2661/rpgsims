// 겉모습: 머리 모양, 머리색, 피부색, 옷. 치장이라 규칙의 어떤 계산에도 쓰지 않는다
import type { Sheet } from './folk';
import { JOBS, type Color, type Hero, type Job } from './hero';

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
  if ('outfit' in s) return { outfit: s.outfit, color: s.color, hair: s.hair, hairColor: s.hairColor, skin: s.skin };
  return { outfit: s.job, color: null, hair: s.job, hairColor: null, skin: null };
}

// 저장을 읽을 때: 겉모습이 없거나(예전 저장) 모르는 값은 직업의 기본 모습으로 고친다
export function fixLook(h: Record<string, unknown>): void {
  const job = h.job as Job;
  const int = (x: unknown, n: number) => Number.isInteger(x) && (x as number) >= 0 && (x as number) < n;
  if (!Object.hasOwn(JOBS, String(h.outfit))) h.outfit = job;
  if (!Object.hasOwn(HAIRS, String(h.hair))) h.hair = job;
  if (!int(h.hairColor, HAIR_COLORS.length)) h.hairColor = 0;
  if (!int(h.skin, SKINS.length)) h.skin = 0;
}
