// 재료: 괴물이 떨어뜨리고 집을 늘릴 때 든다. 규칙은 이름을 모르고 이 표와 foes.ts의 drops, decor.ts의 cost만 돈다
export type Mat = 'scrap' | 'scale' | 'moss' | 'ember';
export const MATS: Record<Mat, { name: string; unit: string }> = {
  scrap: { name: '낡은 쇠붙이', unit: '개' },
  scale: { name: '용 비늘', unit: '장' },
  moss: { name: '이끼 덩이', unit: '개' }, // 3·4층
  ember: { name: '불씨 비늘', unit: '장' }, // 5층
};
