// 동료의 사정: 아침에 빠지고 싶어 하고, 나는 보내 주거나 붙잡는다
import type { Npc } from '../data/folk';
import { ERRAND } from '../data/lines';
import { wild } from '../data/places';
import { low } from './react';
import { J, bond, log, mate, me, nameOf, rel, rnd, say, stat, type Id, type Person, type World } from './world';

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

const CLOSE = 3; // 이만큼 곁에 오면 말을 꺼낸다(live.ts의 follow와 같다)
const With = (id: Id) => J(nameOf(id), '과', '와');
// 묻는 창 제목 아래의 까닭
export function errandWhy(w: World, id: Npc): string {
  const h = w.wish[id];
  if (!h) return '컨디션이 안 좋아 쉬고 싶대요.';
  if (h.k === 'buy') return '새 무기를 사려고 일거리를 하고 싶대요.';
  if (h.k === 'slay') return '대왕슬라임을 혼자 잡아 보고 싶대요.';
  return `${With(h.to!)} ${h.k === 'friend' ? '친해지고' : '화해하고'} 싶대요.`;
}
// 오늘 빠지고 싶은 동료가 마을 쪽에서 내 곁에 오면 말을 꺼내고 묻는다. 물었으면 true
export function broach(w: World, p: Person): boolean {
  const m = me(w);
  const id = p.id as Npc;
  const e = w.mates[id]?.errand;
  if (!m || p.id === 'me' || !w.party.includes(id) || e?.day !== w.day || e.k !== 'due') return false;
  if (w.ask || w.plea || w.fight || wild(m.place) || p.place !== m.place || p.hidden || Math.hypot(p.x - m.x, p.z - m.z) > CLOSE) return false;
  Object.assign(w, { ask: 'errand', errand: id });
  say(p, ERRAND[w.wish[id]?.k ?? 'low'], 3.2, 'me', 0);
  return true;
}
// 다녀와: 사이 +3, 그날 빠진다. 붙잡기: 매력과 사이에 따라 되면 함께 가고(사이 −3), 안 되면 그래도 빠진다(사이 −6)
export function answer(w: World, c: 'wave' | 'plead'): void {
  const id = w.errand;
  if (!id) return;
  Object.assign(w, { errand: null, ask: null });
  const p = w.people.find((q) => q.id === id)!;
  const e = mate(w, id).errand!;
  if (c === 'wave') {
    e.k = 'off';
    bond(w, 'me', id, 3);
    say(p, ERRAND.wave, 3.2, 'me', 1);
    log(w, `${J(nameOf(id), '이', '가')} 오늘은 볼일을 보러 갔다.`, ['me', id], 0);
    return;
  }
  const kept = rnd(w) < 0.3 + stat(w, 'cha') * 0.06 + rel(w, 'me', id) / 200;
  e.k = kept ? 'kept' : 'off';
  bond(w, 'me', id, kept ? -3 : -6);
  if (!w.party.includes(id)) return; // 정이 떨어져 떠났다(일지는 떠날 때 남는다)
  say(p, kept ? ERRAND.yes : ERRAND.no, 3.2, 'me', -1);
  log(w, kept ? `${J(nameOf(id), '을', '를')} 붙잡았다. 오늘은 함께 간다.` : `${J(nameOf(id), '을', '를')} 붙잡지 못했다.`, ['me', id], -1);
}
