// 던전에서 멈추고 묻는 순간: 보물 상자 앞, 던전 주인의 방 앞. 한 번 나갈 때 종류마다 한 번 묻는다
import { CHEST } from '../data/places';
import { stop, travel } from './act';
import { DEAL, GRUMBLE } from '../data/lines';
import { J, bond, has, hpOf, log, maxHp, maxHpOf, me, nameOf, rnd, say, setHp, stat, type Ask, type Person, type World } from './world';

export type Choice = 'careful' | 'quick' | 'leave' | 'go' | 'rest' | 'back' | 'even' | 'some' | 'keep';
export const CHOICES: Record<Ask, Partial<Record<Choice, string>>> = {
  chest: { careful: '조심히 연다', quick: '바로 연다', leave: '두고 간다' },
  lair: { go: '들어간다', rest: '한 시간 쉬고 들어간다', back: '돌아간다' },
  share: { even: '똑같이 나눈다', some: '조금씩 준다', keep: '내가 다 갖는다' },
};
export function title(w: World): [title: string, more: string] {
  if (w.ask === 'share') return ['은화를 어떻게 나눌까요?', `이번에 함께 ${w.cut!.n}닢을 벌었어요.`];
  return w.ask === 'chest' ? ['보물 상자가 있어요.', '함정이 있을지도 몰라요.'] : ['던전 주인의 방이에요.', '작은 용이 지키고 있어요.'];
}
const CAREFUL = 30; // 조심히 여는 데 드는 시간(분)
const REST = 60;

// 오늘 아직 안 연 상자가 있고, 이번에 나와서 묻지 않았나
export const chestLeft = (w: World) => w.loot !== w.dawn && !w.seen.includes('chest');
// 상자 곁에 서면 묻는다. 싸우는 중에는 안 묻는다
export function peek(w: World, m: Person): void {
  if (m.place !== CHEST.place || w.fight || !chestLeft(w)) return;
  const [x, z] = CHEST.cell;
  if (Math.hypot(m.x - x - 0.5, m.z - z - 0.5) > 1.6) return;
  w.ask = 'chest';
  w.seen.push('chest');
}
// 고른 대로 하고 시간을 다시 흐르게 한다. 지금 고를 수 없는 것이면 false
export function choose(w: World, c: Choice): boolean {
  const a = w.ask;
  if (!a || !(c in CHOICES[a])) return false;
  const m = me(w)!;
  w.ask = null;
  if (a === 'chest') { if (c !== 'leave') open(w, m, c === 'careful'); return true; }
  if (a === 'share') { share(w, c as Share); return true; }
  if (c === 'rest') {
    w.t += REST;
    for (const id of ['me' as const, ...w.party.filter((q) => !w.mates[q]?.hurt)]) setHp(w, id, hpOf(w, id) + maxHpOf(w, id) / 3); // 뒤따라오는 동료도 함께 쉰다
    log(w, '주인의 방 앞에서 한 시간 쉬었다.', ['me'], 0);
  }
  if (c === 'back') { stop(w, m); w.orders = []; travel(w, m, 'cave1'); }
  return true;
}
type Share = 'even' | 'some' | 'keep';
// 나와 동료 몫. [욕심 많은 동료, 인심 좋은 동료, 나머지]의 사이 변화
const FAIR: Record<Share, { give: (n: number, k: number) => number; d: [number, number, number] }> = {
  even: { give: (n, k) => Math.floor(n / (k + 1)), d: [8, 5, 5] },
  some: { give: (n) => Math.max(1, Math.round(n / 10)), d: [-6, 0, -2] },
  keep: { give: () => 0, d: [-12, -3, -6] },
};
function share(w: World, c: Share): void {
  const { n, ids } = w.cut!;
  w.cut = null;
  const { give, d } = FAIR[c];
  const each = Math.min(give(n, ids.length), Math.floor(w.gold / ids.length));
  w.gold -= each * ids.length;
  const m = me(w)!;
  for (const id of ids) {
    const q = w.people.find((p) => p.id === id)!;
    const v = has(w, q, 'greedy') ? d[0] : has(w, q, 'kind') ? d[1] : d[2];
    if (v) bond(w, 'me', id, v);
    if (v && !q.hidden && q.place === m.place) q.later = { t: 0.8 + ids.indexOf(id) * 1.2, text: v > 0 ? DEAL[id].gift : GRUMBLE[id], to: 'me', tone: v > 0 ? 1 : -1 };
  }
  const names = ids.map(nameOf);
  const all = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')}, ${names.at(-1)}`;
  log(w, c === 'even' ? `번 은화 ${n}닢을 ${J(all, '과', '와')} 똑같이 나눴다.` : c === 'some' ? `번 은화 ${n}닢 가운데 ${each}닢씩 ${all}에게 줬다.` : `번 은화 ${n}닢을 내가 다 가졌다.`, ['me', ...ids], c === 'even' ? 1 : c === 'keep' ? -1 : 0);
}
// 은화 35~50닢, 반쯤은 물약도 한 병. 바로 열면 민첩이 낮을수록 함정에 걸린다
function open(w: World, m: Person, careful: boolean): void {
  w.loot = w.dawn;
  if (careful) w.t += CAREFUL;
  const trap = !careful && rnd(w) < Math.max(0.05, 0.62 - stat(w, 'dex') * 0.065);
  if (trap) { w.hp = Math.max(1, w.hp - Math.round(maxHp(w) * 0.3)); say(m, '아야!'); }
  const n = 35 + Math.floor(rnd(w) * 16);
  w.gold += n;
  w.trip += n;
  const potion = w.potion < 3 && rnd(w) < 0.5;
  if (potion) w.potion++;
  const found = `은화 ${n}닢${potion ? '과 물약 한 병' : ''}을 찾았다.`;
  log(w, careful ? `한참 살펴보고 상자를 열었다. ${found}` : trap ? `상자를 바로 열다가 함정에 걸렸다. ${found}` : `상자를 바로 열었다. ${found}`, ['me'], trap ? -1 : 1);
}
