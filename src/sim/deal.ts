// 사람에게 하는 일: 같이 밥 먹기, 선물하기, 파티 제안, 따지기, 헤어지기
import { note } from './news';
import { chip } from './wish';
import { feudOf, soothe } from './arc';
import type { Npc } from '../data/folk';
import { ASK, DEAL, type Reply } from '../data/lines';
import { metLately, dine } from './live';
import type { Deal } from './orders';
import { J, bond, log, nameOf, rel, rnd, say, stat, type Person, type World } from './world';

export const TREAT = 8; // 둘의 밥값
export const GIFT = 10;
export const PARTY = 2; // 나 말고 동료 수
const KNOWN = -12; // 이 위면 아는 사이
const JOIN = 45;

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
      if (!known) return '아는 사이가 되면 할 수 있어요.';
      if (w.party.length >= PARTY) return '파티가 꽉 찼어요.';
      return w.asked[id] === w.day ? '오늘은 거절당했어요. 내일 다시 물어봐요.' : null;
    case 'argue':
      if (known) return '사이가 나쁠 때만 할 수 있어요.';
      return !here && metLately(w, m, q) ? '방금 이야기했어요.' : null;
    case 'part':
      return w.party.includes(id) ? null : '동료가 아니에요.';
    case 'soothe':
      if (!feudOf(w, id)) return '싸운 사람이 없어요.';
      return r < 25 ? '더 친해지면 달랠 수 있어요.' : null;
  }
}
// 옆에 가서 한다
export function dealt(w: World, m: Person, q: Person, d: Deal): void {
  const id = q.id as Npc;
  const n = nameOf(id);
  const reply = (k: Reply) => { q.say = ''; q.later = { t: 1.4, text: DEAL[id][k], to: 'me', tone: k === 'nojoin' || k === 'worse' || k === 'part' ? -1 : 1 }; };
  say(m, ASK[d], 3.2, id, d === 'argue' || d === 'part' ? -1 : 1);
  switch (d) {
    case 'meal':
      w.gold -= TREAT;
      bond(w, 'me', id, 6);
      reply('meal');
      log(w, `${J(n, '과', '와')} 같이 밥을 먹었다.`, ['me', id], 1);
      for (const p of [m, q]) p.steps.push({ k: 'do', run: () => dine(w, p, 68) });
      return;
    case 'gift':
      w.gold -= GIFT;
      w.gift[id] = w.day;
      bond(w, 'me', id, 6);
      reply('gift');
      log(w, `${n}에게 선물을 줬다.`, ['me', id], 1);
      note(w, 'gift', 'me', { b: id });
      chip(w, id, GIFT);
      return;
    case 'ask':
      if (rel(w, 'me', id) + stat(w, 'cha') * 5 + rnd(w) * 20 >= JOIN) {
        w.party.push(id);
        reply('join');
        log(w, `${J(n, '이', '가')} 파티에 들어왔다.`, ['me', id], 1);
        note(w, 'join', id, { b: 'me' });
      } else {
        w.asked[id] = w.day;
        reply('nojoin');
        log(w, `${n}에게 파티를 제안했지만 거절당했다.`, ['me', id], 0);
      }
      return;
    case 'argue':
      if (rnd(w) < 0.5) {
        bond(w, 'me', id, 15);
        reply('mend');
        log(w, `${J(n, '과', '와')} 터놓고 이야기해서 화해했다.`, ['me', id], 1);
      } else {
        bond(w, 'me', id, -8);
        reply('worse');
        log(w, `${n}에게 따졌다가 사이가 더 나빠졌다.`, ['me', id], -1);
      }
      return;
    case 'part':
      w.party = w.party.filter((p) => p !== id);
      bond(w, 'me', id, -5);
      reply('part');
      log(w, `${J(n, '이', '가')} 파티를 떠났다.`, ['me', id], 0);
      return;
    case 'soothe':
      soothe(w, id, q);
  }
}
