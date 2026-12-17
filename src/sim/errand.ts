// 동료의 사정: 아침에 빠지고 싶어 하고, 나는 보내 주거나 붙잡는다
import type { Npc } from '../data/folk';
import { low } from './react';
import { mate, rnd, type Id, type World } from './world';

export const CHANCE = 0.4; // 바람이 있을 때 아침에 사정이 생길 확률
export const GAP = 3; // 사정이 생긴 뒤 다시 생기기까지(일)

// 오늘 빠진 파티 동료인가
export const offToday = (w: World, id: Id): boolean => id !== 'me' && w.party.includes(id) && w.mates[id]?.errand?.day === w.day && w.mates[id]!.errand!.k === 'off';
// 아침에 집에서 나올 때 사정을 정한다. 바람이 있으면 가끔, 없으면 컨디션 나쁜 날에만
export function excuse(w: World, id: Npc): void {
  if (!w.party.includes(id) || w.mates[id]?.hurt) return;
  if (w.day - (w.mates[id]?.errand?.day ?? -9) < GAP) return;
  if (w.party.some((q) => q !== id && w.mates[q]?.errand?.day === w.day)) return; // 둘이 같은 날 빠지려 하지 않는다
  if (w.wish[id] ? rnd(w) >= CHANCE : !low(w, id)) return;
  mate(w, id).errand = { day: w.day, k: 'due' };
}
