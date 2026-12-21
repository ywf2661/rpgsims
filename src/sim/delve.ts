// 그날만의 일: 내가 던전 층에 들어서면 그날 그 층의 일이 작전과 성격대로 저절로 풀린다(아무것도 묻지 않는다)
// 줄은 바로 적지 않고 w.tale에 모았다가 돌아올 때 tale.ts의 wrap이 다섯 줄 안으로 묶어 적는다
import { GUEST, PARTY } from '../data/guests';
import { NOBODY, TALES, TRADER_FEE } from '../data/delve';
import { chestSilver, team } from './den';
import { caveId, depthOf, EXTRA_AT, floorKey, floorOf, hash, type Cave, type Ev } from './floor';
import { POTION, POTIONS } from './kit';
import { J, bond, fact, foeAt, has, hpOf, maxHpOf, nameOf, pick, rnd, setHp, statOf, type Deed, type Id, type World } from './world';

const CAREFUL = 20; // 조심이면 함정을 찾느라 쓰는 분
const CUT = 0.3; // 함정에 걸리면 잃는 체력(최대의 몫)

// 같은 일의 줄 가운데 요즘 가장 덜 쓴 것. 사흘 안에 같은 줄이 되풀이되지 않게
export function line(w: World, key: string, v: { n?: number; a?: string; x?: string; s?: number }): string {
  const all = TALES[key];
  const texts = all.map((f) => f({ n: 0, a: '', x: '', s: 0, ...v }, J));
  const when = (t: string) => w.log.find((l) => l.text === t && l.day >= w.day - 2)?.day ?? -Infinity;
  const order = texts.map((_, i) => texts[(i + w.day) % texts.length]);
  return order.reduce((a, b) => (when(b) < when(a) ? b : a));
}
const tell = (w: World, text: string, tone: -1 | 0 | 1, ids: Id[] = ['me'], k?: string) => w.tale.push({ text, tone, ids, k });
// 그날 일로 괴물을 더 세운다. 번호는 층 칸의 12번부터
function raise(w: World, place: Cave, n: number): number[] {
  const ids: number[] = [];
  for (const [j, [kind, x, z]] of floorOf(w, place).extra.slice(0, n).entries()) {
    const id = caveId(place, EXTRA_AT + j);
    if (w.foes.some((f) => f.id === id)) continue;
    w.foes.push(foeAt(kind, place, x, z, id));
    ids.push(id);
  }
  return ids;
}
// 갇힌 모험가: 용사 파티가 다녀간 판이면 그중 한 사람
const stranger = (w: World, place: Cave) => (w.ev.hero?.n ? GUEST[PARTY[hash(floorKey(w, place), 'who') % PARTY.length]].name : NOBODY);

export function meet(w: World, place: Cave, ev: Ev | null = floorOf(w, place).event): void {
  const k = `ev:${floorKey(w, place)}`;
  if (!ev || w.days[k] !== undefined) return;
  fact(w, k);
  const n = depthOf(place);
  const ids = team(w);
  const { mood } = w.plan;
  const any = (t: Parameters<typeof has>[2]) => ids.find((id) => has(w, { id }, t));
  if (ev === 'fork') {
    const fine = ids.every((id) => hpOf(w, id) > (maxHpOf(w, id) * 2) / 3);
    if (mood === 'rush' || (mood === 'normal' && fine)) deed(w, { k: 'fork', place, ids: raise(w, place, 2), who: '', first: null });
    else tell(w, line(w, 'forkSafe', { n }), 0);
  } else if (ev === 'trapped') {
    const who = stranger(w, place);
    if (any('kind') || mood === 'rush' || !any('timid')) {
      const first = w.plan.spot === 'back' ? (ids.find((id) => id !== 'me' && has(w, { id }, 'brave')) as Deed['first']) ?? null : null; // 뒤에 둔 용감한 동료가 먼저 뛰어든다
      deed(w, { k: 'trapped', place, ids: raise(w, place, 3), who, first });
    } else {
      tell(w, line(w, 'passed', { n, a: who }), -1);
      for (const id of w.party) if (has(w, { id }, 'kind')) bond(w, 'me', id, -2); // 착한 동료는 서운하다
    }
  } else if (ev === 'trap') trap(w, n, ids);
  else if (ev === 'trader') {
    const fee = POTION + TRADER_FEE;
    if (w.plan.potion === 'use' && w.potion < POTIONS && w.gold >= fee) {
      Object.assign(w, { potion: w.potion + 1, gold: w.gold - fee, spent: w.spent + fee });
      tell(w, line(w, 'bought', { n, s: fee }), 0);
    } else tell(w, line(w, 'browsed', { n }), 0);
  } else {
    for (const id of ids) setHp(w, id, hpOf(w, id) + maxHpOf(w, id) / 4);
    tell(w, line(w, 'spring', { n }), 1);
  }
}
function deed(w: World, d: Deed): void {
  w.deeds.push(d);
  w.tale.push({ deed: d });
}
// 조심이면 미리 찾아 피한다. 아니면 느긋한 동료가 밟거나, 민첩이 가장 높은 사람이 알아채는지 굴린다
function trap(w: World, n: number, ids: Id[]): void {
  if (w.plan.mood === 'careful') { w.t += CAREFUL; tell(w, line(w, 'trapSeen', { n }), 0); return; }
  const easy = ids.find((id) => id !== 'me' && has(w, { id }, 'easy'));
  let hit: Id | null = null;
  if (easy) {
    hit = easy;
    bond(w, 'me', easy, -2);
    tell(w, line(w, 'trapEasy', { n, x: nameOf(easy) }), -1, ['me', easy]);
  } else {
    const best = ids.reduce((a, b) => (statOf(w, b, 'dex') > statOf(w, a, 'dex') ? b : a));
    if (rnd(w) < Math.max(0.05, 0.62 - statOf(w, best, 'dex') * 0.065)) {
      hit = pick(w, ids);
      tell(w, hit === 'me' ? line(w, 'trapHitMe', { n }) : line(w, 'trapHit', { n, x: nameOf(hit) }), -1, ['me', hit]);
    } else tell(w, best === 'me' ? line(w, 'trapDodgedMe', { n }) : line(w, 'trapDodged', { n, x: nameOf(best) }), 1, ['me', best]);
  }
  if (hit) { const hp = hpOf(w, hit); setHp(w, hit, Math.min(hp, Math.max(1, hp - Math.round(maxHpOf(w, hit) * CUT)))); }
}
// 돌아올 때: 덧붙은 괴물을 다 잡았으면 상자나 사례를 받는다. home이면 쓰러져 실려 온 것이다
export function settle(w: World, d: Deed, home: boolean): { text: string; tone: -1 | 0 | 1; ids: Id[] } {
  const n = depthOf(d.place);
  const done = !home && d.ids.every((id) => w.slain.includes(id));
  const [lo, hi] = d.k === 'fork' ? chestSilver(n) : [10 + n * 5, 20 + n * 5]; // 위험한 길 끝 상자는 그 층 상자만큼, 사례는 깊을수록 많이
  const s = done ? lo + Math.floor(rnd(w) * (hi - lo + 1)) : 0;
  w.gold += s;
  w.trip += s;
  if (d.k === 'fork') return { text: line(w, done ? 'forkWon' : 'forkLost', { n, s }), tone: done ? 1 : 0, ids: ['me'] };
  if (!done) return { text: line(w, 'failed', { n, a: d.who }), tone: -1, ids: ['me'] };
  if (d.first) { bond(w, 'me', d.first, 2); return { text: line(w, 'savedFirst', { n, a: d.who, x: nameOf(d.first) }), tone: 1, ids: ['me', d.first] }; }
  return { text: line(w, 'saved', { n, a: d.who, s }), tone: 1, ids: ['me'] };
}
// 누군가 많이 다쳐서 돌아갈 때 한 줄(나들이에 한 번)
export function hurtHome(w: World, id: Id): void {
  if (w.tale.some((t) => 'k' in t && t.k === 'hurt')) return;
  tell(w, id === 'me' ? line(w, 'hurtMe', {}) : line(w, 'hurt', { x: nameOf(id) }), 0, ['me', id], 'hurt');
}
