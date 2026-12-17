// 던전 준비: 장비 닳기, 물약, 도시락, 준비해서 사기
import { CROPS } from '../data/crops';
import { crops } from './farm';
import { pop } from './fight';
import { HUNGRY } from './live';
import { COUNT } from './tale';
import { J, WEAR, gearOf, hpOf, log, mate, maxHpOf, of, setHp, wornOf, type Id, type Person, type World } from './world';
export { WEAR } from './world';
export type { Pack } from './world';

export const POTION = 15; // 물약 한 병
export const POTIONS = 3; // 들 수 있는 물약
export const LUNCH = 6; // 도시락 하나
export const LUNCHES = 6; // 들 수 있는 도시락
const PACKED = 3; // 거둔 것 한 뙈기로 싸는 도시락
const KS = ['weapon', 'armor'] as const;
const GOODS = { weapon: '무기', armor: '갑옷' };
const both = (a: string[]) => (a.length === 2 ? `${J(a[0], '과', '와')} ${a[1]}` : a[0]);

// 나와 파티 동료의 장비가 n칸 닳는다. 0단계 장비는 안 닳는다. 일지는 한 번에 적는다
export function wear(w: World, n: number): void {
  const lines: string[] = [];
  let any = false;
  for (const id of ['me', ...w.party] as Id[]) {
    const gone: string[] = [];
    for (const k of KS) {
      const was = wornOf(w, id, k);
      const now = Math.min(WEAR, was + n);
      if (!gearOf(w, id, k) || now === was) continue;
      any = true;
      if (id === 'me') w.worn[k] = now;
      else (mate(w, id).worn ??= { weapon: 0, armor: 0 })[k] = now;
      if (now >= WEAR) gone.push(GOODS[k]);
    }
    setHp(w, id, hpOf(w, id)); // 다 닳은 갑옷만큼 최대 체력이 준다
    if (gone.length) lines.push(id === 'me' ? `${J(both(gone), '이', '가')} 다 닳았다. 시장에서 고칠 수 있다.` : `${of(id)}${J(both(gone), '이', '가')} 다 닳았다.`);
  }
  if (any && !lines.length) log(w, '장비가 조금 닳았다.', ['me', ...w.party], 0);
  for (const text of lines) log(w, text, ['me', ...w.party], -1);
}

// ── 도시락 ──
// 던전에서 이긴 뒤 배가 고프거나 많이 다친 사람이 하나씩 먹는다
export function snack(w: World, team: Person[]): void {
  if (team[0]?.place !== 'cave1' && team[0]?.place !== 'cave2') return;
  for (const p of team) {
    if (!w.lunch) return;
    if (p.food >= HUNGRY && hpOf(w, p.id) >= maxHpOf(w, p.id) / 2) continue;
    w.lunch--;
    p.food = Math.min(100, p.food + 50);
    setHp(w, p.id, hpOf(w, p.id) + maxHpOf(w, p.id) / 4);
    pop(w, p.x, p.z, '도시락', true);
  }
}
const sack = (w: World) => crops.find((c) => w.farm.bag[c] > 0);
export const packWhy = (w: World): string | null => (!sack(w) ? '거둔 것이 없어요.' : w.lunch > LUNCHES - PACKED ? '도시락은 여섯 개까지 들 수 있어요.' : null);
// 거둔 것 한 뙈기로 도시락을 싼다
export function pack(w: World): void {
  const c = sack(w);
  if (!c || packWhy(w)) return;
  w.farm.bag[c]--;
  w.lunch += PACKED;
  log(w, `거둔 ${CROPS[c].name} 한 뙈기로 도시락 ${COUNT[PACKED - 1]} 개를 쌌다.`, ['me'], 1);
}
