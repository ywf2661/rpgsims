// 사람에게 하는 일: 같이 밥 먹기, 선물하기, 파티 제안, 따지기, 헤어지기
import { did } from './aim';
import { hold } from './depart';
import { note } from './news';
import { chip } from './wish';
import { feudOf, soothe } from './arc';
import { CAST, type Npc } from '../data/folk';
import { ASK, DEAL, REACT } from '../data/lines';
import { metLately, dine } from './live';
import type { Deal } from './orders';
import { cheer, roll, scene, type Tier } from './react';
import { J, bond, log, nameOf, rel, say, type Person, type Tone, type World } from './world';

export const TREAT = 8; // 둘의 밥값
export const GIFT = 10;
export const PARTY = 2; // 나 말고 동료 수
const KNOWN = -12; // 이 위면 아는 사이

// 지금 못 하는 이유. 할 수 있으면 null. here: 옆에 가서 다시 볼 때(말을 섞은 것은 따지지 않는다)
export function dealWhy(w: World, m: Person, q: Person, d: Deal, here = false): string | null {
  const id = q.id as Npc;
  const r = rel(w, 'me', id);
  const known = r >= KNOWN;
  switch (d) {
    case 'meal':
      if (m.place !== 'tavern') return '주점에서만 할 수 있어요.';
      if (!known) return '아는 사이가 되면 할 수 있어요.';
      if (q.food >= 80) return '배가 불러 보여요.';
      return w.gold < TREAT ? '은화가 모자라요.' : null;
    case 'gift':
      if (w.gift[id] === w.day) return '오늘은 이미 선물했어요.';
      return w.gold < GIFT ? '은화가 모자라요.' : null;
    case 'ask':
      if (CAST[id].worker) return '마을 일을 하는 사람이라 함께 다니지 않아요.';
      if (!known) return '아는 사이가 되면 할 수 있어요.';
      if (w.party.length >= PARTY) return '파티가 꽉 찼어요.';
      return w.asked[id] === w.day ? '오늘은 거절당했어요. 내일 다시 물어봐요.' : null;
    case 'argue':
      if (known) return '사이가 나쁠 때만 할 수 있어요.';
      return !here && metLately(w, m, q) ? '방금 이야기했어요.' : null;
    case 'part':
      return w.party.includes(id) ? null : '동료가 아니에요.';
    case 'hold':
      if (!w.leave[id]) return '떠날 생각이 없어 보여요.';
      return w.told[`hold:${id}`] === w.day ? '오늘은 이미 붙잡아 봤어요.' : null;
    case 'soothe':
      if (!feudOf(w, id)) return '싸운 사람이 없어요.';
      return r < 25 ? '더 친해지면 달랠 수 있어요.' : null;
  }
}
// 옆에 가서 한다. 밥, 선물, 파티 제안, 따지기는 네 박자로 흘리고 ③에서 결과를 정한다
export function dealt(w: World, m: Person, q: Person, d: Deal): void {
  const id = q.id as Npc;
  const from = rel(w, 'me', id);
  say(m, ASK[d], 3.2, id, d === 'argue' || d === 'part' ? -1 : 1);
  if (d === 'part') {
    w.party = w.party.filter((p) => p !== id);
    bond(w, 'me', id, -5);
    q.say = '';
    q.later = { t: 1.4, text: DEAL[id].part, to: 'me', tone: -1 };
    log(w, `${J(nameOf(id), '이', '가')} 파티를 떠났다.`, ['me', id], 0);
    return cheer(w, q, from, '😢');
  }
  if (d === 'soothe') { soothe(w, id, q); return cheer(w, q, from); }
  if (d === 'hold') { hold(w, id); return cheer(w, q, from, w.leave[id] ? '😢' : '😊'); }
  scene(w, m, q, d, () => {
    const no = dealWhy(w, m, q, d, true);
    if (no) { w.note = no; return null; }
    const r = roll(w, id, d);
    const t = d === 'meal' && r === 'bad' ? 'flat' : r; // 밥은 실패가 없다
    return { t, d: settle(w, m, q, d, t) };
  });
}
const TONE: Record<Tier, Tone> = { best: 1, good: 1, flat: 0, bad: -1 };
// 결과를 적용한다. 바뀐 사이를 돌려준다
export function settle(w: World, m: Person, q: Person, d: 'meal' | 'gift' | 'ask' | 'argue', t: Tier): number {
  const id = q.id as Npc;
  const n = nameOf(id);
  const r = REACT[id];
  const from = rel(w, 'me', id);
  const reply = (text: string) => { q.later = null; say(q, text, 2.5, 'me', TONE[t]); };
  const tone = TONE[t] as -1 | 0 | 1;
  switch (d) {
    case 'meal':
      w.gold -= TREAT;
      bond(w, 'me', id, { best: 12, good: 6, flat: 2, bad: 2 }[t]);
      reply(t === 'best' ? r.meal.best : t === 'good' ? DEAL[id].meal : r.meal.flat);
      log(w, `${J(n, '과', '와')} ${t === 'best' ? '즐겁게' : t === 'good' ? '같이' : '어색하게'} 밥을 먹었다.`, ['me', id], t === 'good' || t === 'best' ? 1 : 0);
      for (const p of [m, q]) p.steps.push({ k: 'do', run: () => dine(w, p, 68) });
      did(w, 'meal', id);
      break;
    case 'gift':
      w.gift[id] = w.day;
      reply(t === 'good' ? DEAL[id].gift : r.gift[t]);
      if (t === 'bad') { bond(w, 'me', id, -2); log(w, `${J(n, '이', '가')} 선물을 받지 않았다.`, ['me', id], -1); break; }
      w.gold -= GIFT;
      bond(w, 'me', id, { best: 12, good: 6, flat: 2 }[t]);
      log(w, t === 'best' ? `${J(n, '이', '가')} 선물을 무척 좋아했다.` : t === 'good' ? `${n}에게 선물을 줬다.` : `${J(n, '은', '는')} 선물을 받고도 시큰둥했다.`, ['me', id], tone);
      note(w, 'gift', 'me', { b: id });
      chip(w, id, GIFT);
      did(w, 'gift', id);
      break;
    case 'ask':
      if (t === 'best' || t === 'good') {
        w.party.push(id);
        reply(DEAL[id].join);
        log(w, `${J(n, '이', '가')} 파티에 들어왔다.`, ['me', id], 1);
        note(w, 'join', id, { b: 'me' });
      } else {
        w.asked[id] = w.day;
        reply(t === 'flat' ? DEAL[id].nojoin : r.refuse);
        log(w, `${n}에게 파티를 제안했지만 거절당했다.`, ['me', id], 0);
      }
      break;
    case 'argue':
      bond(w, 'me', id, { best: 25, good: 15, flat: 0, bad: -8 }[t]);
      reply(t === 'best' ? r.argue.best : t === 'good' ? DEAL[id].mend : t === 'flat' ? r.argue.flat : DEAL[id].worse);
      log(w, t === 'best' ? `${J(n, '과', '와')} 터놓고 이야기해서 앙금을 싹 풀었다.` : t === 'good' ? `${J(n, '과', '와')} 터놓고 이야기해서 화해했다.` : t === 'flat' ? `${n}에게 따졌지만 흐지부지 끝났다.` : `${n}에게 따졌다가 사이가 더 나빠졌다.`, ['me', id], tone);
  }
  return rel(w, 'me', id) - from;
}
