// 겉모습: 머리 모양, 머리색, 피부색, 옷. 치장이라 규칙의 어떤 계산에도 쓰지 않는다
import type { Comer, Sheet } from './folk';
import { JOBS, type Color, type Hero, type Job } from './hero';
import { STYLES } from './decor';

export type Hair = Job | 'bald';
// dyed: 머리색을 바꿀 수 있다(두건과 가면은 못 바꾼다)
export const HAIRS: Record<Hair, { name: string; dyed: boolean }> = {
  warrior: { name: '앞머리', dyed: true },
  wizard: { name: '머리와 수염', dyed: true },
  monk: { name: '수염', dyed: true },
  ranger: { name: '두건', dyed: false }, // 두건과 복면, 가면은 옷 색을 따라 바뀌니 이름에 색을 넣지 않는다
  rogue: { name: '복면', dyed: false },
  cleric: { name: '가면', dyed: false },
  bald: { name: '민머리', dyed: false },
};
export const HAIR_COLORS = ['#2b2420', '#6b4529', '#d6ae5c', '#9a3a22', '#e6e2da']; // 검은색, 갈색, 금색, 붉은색, 흰색
export const OUTFIT = 40; // 다른 직업의 옷 한 벌 값
export const SKINS = ['#d4ae8e', '#b88c68', '#8c6244', '#5a3b27']; // 밝은 쪽부터. 원래 그림의 살색은 #a7845d~#c39773쯤이다

// null은 원래 그림 그대로다(마을 사람). arms: 무기 종류(직업), weapon, armor: 가진 장비 단계(0~2, 닳음과 상관없다)
// kit: 새 사람의 소품 꾸러미(tools/kits.py). 손 도구가 있으면 무기 대신 쥔다. race: 종족(dwarf는 낮고 넓다, elf는 크고 가늘다, halfling은 작다)
export type Wear = { outfit: Job; color: Color | null; hair: Hair; hairColor: number | null; skin: number | null; arms: Job; weapon: number; armor: number; kit?: string; race?: 'dwarf' | 'elf' | 'halfling' };

export function wearOf(s: Sheet | Hero, gear: { weapon: number; armor: number } = { weapon: 0, armor: 0 }): Wear {
  const kit = { arms: s.job, weapon: gear.weapon, armor: gear.armor };
  if ('outfit' in s) return { outfit: s.outfit, color: s.color, hair: s.hair, hairColor: s.hairColor < 0 ? null : s.hairColor, skin: s.skin < 0 ? null : s.skin, ...kit };
  const c = s as Partial<Comer>; // 새 사람은 정해 둔 겉모습에 종족과 소품
  if (c.look) return { ...c.look, ...kit, kit: c.kit, ...(c.race ? { race: c.race } : {}) };
  return { outfit: s.job, color: null, hair: s.job, hairColor: null, skin: null, ...kit };
}

// 저장을 읽을 때: 겉모습이 없거나(예전 저장) 모르는 값은 직업의 기본 모습으로 고친다. 색 −1은 원래 그림의 색이다
export function fixLook(h: Record<string, unknown>): void {
  const job = h.job as Job;
  const int = (x: unknown, n: number) => Number.isInteger(x) && (x as number) >= -1 && (x as number) < n;
  if (!Object.hasOwn(JOBS, String(h.outfit))) h.outfit = job;
  if (!Object.hasOwn(HAIRS, String(h.hair))) h.hair = job;
  if (!int(h.hairColor, HAIR_COLORS.length)) h.hairColor = -1;
  if (!int(h.skin, SKINS.length)) h.skin = -1;
  if (!(Number.isInteger(h.house) && (h.house as number) >= 0 && (h.house as number) < STYLES.length)) h.house = 0;
}
