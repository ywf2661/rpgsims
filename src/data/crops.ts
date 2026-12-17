// 작물. seed: 한 뙈기 씨앗값, days: 자라는 날, price: 한 뙈기를 거둬 팔면 받는 은화, good: 곳간에 보태면 오르는 살림
export type Crop = 'carrot' | 'wheat' | 'pumpkin';
export const CROPS: Record<Crop, { name: string; seed: number; days: number; price: number; good: number }> = {
  carrot: { name: '당근', seed: 10, days: 2, price: 20, good: 6 },
  wheat: { name: '밀', seed: 15, days: 4, price: 45, good: 14 },
  pumpkin: { name: '호박', seed: 30, days: 6, price: 72, good: 22 },
};
