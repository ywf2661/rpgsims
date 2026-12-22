// 던전 준비: 장비 닳기, 물약, 도시락, 준비해서 사기
import { CROPS } from '../data/crops';
import { crops } from './farm';
import { pop } from './fight';
import { go } from './act';
import { DEN_LV, HUNGRY } from './live';
import { isCave } from './floor';
import { COUNT } from './tale';
import { mark } from './react';
import { offToday } from './errand';
import { J, WEAR, gearOf, hour, hpOf, log, mate, maxHpOf, of, setHp, wornOf, type Id, type Pack, type Person, type World } from './world';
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
  for (const id of ['me', ...w.party.filter((q) => !offToday(w, q))] as Id[]) { // 오늘 빠진 동료는 함께 가지 않았다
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
  if (!isCave(team[0]?.place ?? null)) return;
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
export function pack(w: World): boolean {
  const c = sack(w);
  if (!c || packWhy(w)) return false;
  w.farm.bag[c]--;
  w.lunch += PACKED;
  log(w, `거둔 ${CROPS[c].name} 한 뙈기로 도시락 ${COUNT[PACKED - 1]} 개를 쌌다.`, ['me'], 1);
  return true;
}

// ── 준비해서 사기 ──
const FIX = 4; // 닳은 한 칸을 고치는 값(단계마다)
const crew = (w: World): Id[] => ['me', ...w.party];
// 나와 동료의 닳은 장비를 모두 고치는 값. half: 대장간 안에서 고치면 절반
export function fixCost(w: World, half = false): number {
  const n = crew(w).reduce((a, id) => a + KS.reduce((b, k) => b + wornOf(w, id, k) * FIX * gearOf(w, id, k), 0), 0);
  return half ? Math.ceil(n / 2) : n;
}
const mendAll = (w: World) => { for (const id of crew(w)) if (id === 'me') w.worn = { weapon: 0, armor: 0 }; else mate(w, id).worn = { weapon: 0, armor: 0 }; };
// 대장간에서 나와 동료의 장비를 절반 값에 고친다
export const mendWhy = (w: World): string | null => (!fixCost(w, true) ? '고칠 장비가 없어요.' : w.gold < fixCost(w, true) ? '은화가 모자라요.' : null);
export function mend(w: World): boolean {
  if (mendWhy(w)) return false;
  w.gold -= fixCost(w, true);
  mendAll(w);
  log(w, '대장간에서 장비를 고쳤다.', ['me'], 1);
  return true;
}
export function bill(w: World, p: Pack): { lunch: number; potion: number; fix: number; sum: number } {
  const [lunch, potion, fix] = [p.lunch * LUNCH, p.potion * POTION, p.fix ? fixCost(w) : 0];
  return { lunch, potion, fix, sum: lunch + potion + fix };
}
export function prepWhy(w: World, p: Pack): string | null {
  if (!p.lunch && !p.potion && !p.fix) return '고른 것이 없어요.';
  if (w.lunch + p.lunch > LUNCHES) return '도시락은 여섯 개까지 들 수 있어요.';
  if (w.potion + p.potion > POTIONS) return '물약은 세 병까지 들 수 있어요.';
  if (p.fix && !fixCost(w)) return '고칠 장비가 없어요.';
  return w.gold < bill(w, p).sum ? '은화가 모자라요.' : null;
}
// 처음 고를 것: 지난번 준비를 지금 들 수 있는 만큼. 지난번이 없으면 사람 수만큼 도시락, 물약이 없으면 하나, 닳았으면 고치기
export function usual(w: World): Pack {
  const p = w.pack ?? { lunch: Math.max(0, crew(w).length - w.lunch), potion: w.potion ? 0 : 1, fix: true };
  return { lunch: Math.min(p.lunch, LUNCHES - w.lunch), potion: Math.min(p.potion, POTIONS - w.potion), fix: p.fix && fixCost(w) > 0 };
}
export function buy(w: World, p: Pack): boolean {
  if (prepWhy(w, p)) return false;
  w.gold -= bill(w, p).sum;
  w.lunch += p.lunch;
  w.potion += p.potion;
  if (p.fix) mendAll(w);
  w.pack = { ...p };
  const items = [...(p.lunch ? [`도시락 ${COUNT[p.lunch - 1]} 개`] : []), ...(p.potion ? [`물약 ${COUNT[p.potion - 1]} 병`] : [])];
  log(w, items.length ? `시장에서 ${J(both(items), '을', '를')} 샀다.${p.fix ? ' 장비도 고쳤다.' : ''}` : '시장에서 장비를 고쳤다.', ['me'], 1);
  return true;
}

// ── 놔두면 준비하기 ──
const SPARE = 20; // 준비하고도 이만큼은 남긴다
const SHUT = 20; // 시장에서 준비를 사는 것은 8시부터 이때까지. 돌아와서 다음 나들이를 준비하기도 한다
// 놔두면 살 것: 지난번 준비가 아니라 모자란 것만(사람 수만큼 도시락, 물약 하나, 닳은 장비 고치기)
const lack = (w: World): Pack => ({ lunch: Math.max(0, crew(w).length - w.lunch), potion: w.potion ? 0 : 1, fix: fixCost(w) > 0 });
// 동료와 던전에 갈 만한 나는 마을에 있을 때 모자란 것을 시장에서 산다
export function stock(w: World, p: Person): [score: number, name: string, act: () => boolean][] {
  const h = hour(w);
  if (p.id !== 'me' || p.place !== 'village' || h < 8 || h >= SHUT || w.lv < DEN_LV || !w.party.length) return [];
  const want = lack(w);
  if (prepWhy(w, want) || w.gold < bill(w, want).sum + SPARE) return [];
  const f = w.furn.find((q) => q.kind === 'stall' && q.place === 'village');
  const i = f ? f.by.findIndex((b) => !b) : -1;
  return f && i >= 0 ? [[60, 'prep', () => go(w, p, f, i, { anim: 'use', dur: 1.5, icon: '🛒', done: () => mark(p, buy(w, lack(w)) ? '🎒' : '😥') })]] : [];
}
