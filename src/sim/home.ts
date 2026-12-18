// 내 집 늘리기: 조건, 맡기기. 단계와 값은 decor.ts, 재료는 mats.ts의 표만 돈다
import type { Npc } from '../data/folk';
import { TIERS } from '../data/decor';
import { MATS, type Mat } from '../data/mats';
import { J, living, log, rel, type World } from './world';
import { STAGE } from './town';

export const FRIEND = 25; // 이만큼 가까워야 집 짓는 일을 도우러 온다
// 나와 친구인 사람, 가까운 차례
export const friendsOf = (w: World): Npc[] => living(w).filter((id) => rel(w, 'me', id) >= FRIEND).sort((a, b) => rel(w, 'me', b) - rel(w, 'me', a));
const next = (w: World) => TIERS[w.home.tier];

export type Lack = { text: string; ok: boolean };
// 다음 단계에 드는 것과 가진 것. 다음 단계가 없으면 null
export function lacks(w: World): Lack[] | null {
  const c = next(w)?.cost;
  if (!c) return null;
  const mats = Object.entries(c.mats) as [Mat, number][];
  const pals = friendsOf(w).length;
  return [
    { text: `${J(STAGE[c.stage], '이', '가')} 되면`, ok: w.town.stage >= c.stage },
    { text: `은화 ${w.gold}/${c.gold}닢`, ok: w.gold >= c.gold },
    ...mats.map(([k, n]) => ({ text: `${MATS[k].name} ${w.mats[k] ?? 0}/${n}${MATS[k].unit}`, ok: (w.mats[k] ?? 0) >= n })),
    { text: `친구 ${pals}/${c.hands}명`, ok: pals >= c.hands },
  ];
}
export const canCommission = (w: World): boolean => !w.home.build && !!lacks(w)?.every((l) => l.ok);
// 은화와 재료를 내고 내일을 집 짓는 날로 잡는다
export function commission(w: World): boolean {
  if (!canCommission(w)) return false;
  const t = next(w);
  const c = t.cost!;
  w.gold -= c.gold;
  for (const [k, n] of Object.entries(c.mats) as [Mat, number][]) w.mats[k] = (w.mats[k] ?? 0) - n;
  w.home.build = w.day + 1;
  log(w, `집을 ${J(t.name, '으로', '로')} 늘리기로 했다. 내일 친구들이 도와주러 온다.`, ['me'], 1);
  return true;
}
