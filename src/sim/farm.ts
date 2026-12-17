// 밭: 뙈기마다 하나를 심어 한 번에 거둔다. 물은 안 줘도 되고, 안 거둬도 썩지 않는다
import type { Crop } from '../data/crops';

export type Bed = { crop: Crop | null; ripe: number; seed: Crop | null }; // ripe: 다 자라는 때(t), seed: 씨를 남긴 작물(다시 심을 때 공짜)
export type Farm = { beds: (Bed | null)[]; bag: Record<Crop, number> }; // null: 아직 안 일군 뙈기, bag: 거둬서 들고 있는 뙈기 수
export const newFarm = (): Farm => ({ beds: [{ crop: null, ripe: 0, seed: null }, null, null], bag: { carrot: 0, wheat: 0, pumpkin: 0 } });
