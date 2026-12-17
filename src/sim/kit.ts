// 던전 준비: 장비 닳기, 물약, 도시락, 준비해서 사기
import { J, WEAR, gearOf, hpOf, log, mate, of, setHp, wornOf, type Id, type World } from './world';
export { WEAR } from './world';
export type { Pack } from './world';

export const POTION = 15; // 물약 한 병
export const POTIONS = 3; // 들 수 있는 물약
export const LUNCH = 6; // 도시락 하나
export const LUNCHES = 6; // 들 수 있는 도시락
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
