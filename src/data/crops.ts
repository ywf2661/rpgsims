// 작물. seed: 한 뙈기 씨앗값, days: 자라는 날, price: 한 뙈기를 거둬 팔면 받는 은화, good: 곳간에 보태면 오르는 살림
export type Crop = 'carrot' | 'wheat' | 'pumpkin';
export const CROPS: Record<Crop, { name: string; seed: number; days: number; price: number; good: number }> = {
  carrot: { name: '당근', seed: 10, days: 2, price: 20, good: 6 },
  wheat: { name: '밀', seed: 15, days: 4, price: 45, good: 14 },
  pumpkin: { name: '호박', seed: 30, days: 6, price: 72, good: 22 },
};
// 떠돌이 상인의 수상한 씨앗에서 나는 것. 사흘 뒤에 다 자라고, 그때까지는 무엇인지 모른다(sim/guests.ts)
// gold: 거두면 바로 팔린다(price), glow: 밤에 빛나고 거두지 않는다, weed: 뽑으면 끝
export type Odd = 'gold' | 'glow' | 'weed';
export const ODD: Record<Odd, { name: string; price: number; pull: string }> = {
  gold: { name: '황금 당근', price: 90, pull: '황금 당근 거두기' },
  glow: { name: '빛나는 꽃', price: 0, pull: '빛나는 꽃 뽑기' },
  weed: { name: '잡초', price: 0, pull: '잡초 뽑기' },
};
export const ODD_DAYS = 3;
export const isOdd = (c: unknown): c is Odd => typeof c === 'string' && Object.hasOwn(ODD, c);
// 뙈기에 자라는 것의 이름
export const plantName = (c: Crop | Odd) => (isOdd(c) ? ODD[c].name : CROPS[c].name);
