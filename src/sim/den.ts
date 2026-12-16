// 던전에서 멈추고 묻는 순간: 보물 상자 앞, 던전 주인의 방 앞. 한 번 나갈 때 종류마다 한 번 묻는다
import { CHEST } from '../data/places';
import { stop, travel } from './act';
import { hpOf, log, maxHp, maxHpOf, me, rnd, say, setHp, stat, type Ask, type Person, type World } from './world';

export type Choice = 'careful' | 'quick' | 'leave' | 'go' | 'rest' | 'back';
export const CHOICES: Record<Ask, Partial<Record<Choice, string>>> = {
  chest: { careful: '조심히 연다', quick: '바로 연다', leave: '두고 간다' },
  lair: { go: '들어간다', rest: '한 시간 쉬고 들어간다', back: '돌아간다' },
};
export const TITLE: Record<Ask, [title: string, more: string]> = {
  chest: ['보물 상자가 있어요.', '함정이 있을지도 몰라요.'],
  lair: ['던전 주인의 방이에요.', '작은 용이 지키고 있어요.'],
};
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
  if (c === 'rest') {
    w.t += REST;
    for (const id of ['me' as const, ...w.party.filter((q) => !w.mates[q]?.hurt)]) setHp(w, id, hpOf(w, id) + maxHpOf(w, id) / 3); // 뒤따라오는 동료도 함께 쉰다
    log(w, '주인의 방 앞에서 한 시간 쉬었다.', ['me'], 0);
  }
  if (c === 'back') { stop(w, m); w.orders = []; travel(w, m, 'cave1'); }
  return true;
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
