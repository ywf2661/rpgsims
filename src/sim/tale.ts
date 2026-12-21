// 일지 묶기: 나들이에서 싸울 때마다 적은 줄을 돌아올 때 몇 줄로 줄인다
import { FOES, type FoeKind } from '../data/foes';
import { MATS, type Mat } from '../data/mats';
import { note } from './news';
import { DEAL, GRUMBLE } from '../data/lines';
import { J, bond, has, log, me, nameOf, type Id, type World } from './world';
import { settle } from './delve';

export const COUNT = ['한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
// 슬라임 두 마리와 박쥐 한 마리 / 슬라임, 박쥐 두 마리, 해골 한 마리
export function listed(won: FoeKind[]): string {
  if (won.length === 1) return FOES[won[0]].name;
  const a = [...new Set(won)].map((k) => { const n = won.filter((q) => q === k).length; return `${FOES[k].name} ${COUNT[n - 1] ?? n} 마리`; });
  return a.length === 1 ? a[0] : a.length === 2 ? `${J(a[0], '과', '와')} ${a[1]}` : a.join(', ');
}
// 낡은 쇠붙이 3개와 용 비늘 1장 / 낡은 쇠붙이 2개. 표의 차례로
export function haulText(h: Partial<Record<Mat, number>>): string {
  const a = (Object.keys(MATS) as Mat[]).filter((k) => h[k]).map((k) => `${MATS[k].name} ${h[k]}${MATS[k].unit}`);
  return a.length < 3 ? a.map((s, i) => (i < a.length - 1 ? J(s, '과', '와') : s)).join(' ') : a.join(', ');
}
// 나들이가 끝났다. home: 쓰러져 실려 왔다(번 은화는 따로 적는다)
// 함께 싸운 동료와 은화를 벌어 돌아왔으면 은화 나누기 작전대로 나눈다
export function split(w: World): void {
  const ids = w.went.filter((id) => w.party.includes(id) || w.guests.includes(id));
  if (w.trip <= 0 || !ids.length) return;
  w.cut = { n: w.trip, ids };
  share(w, w.plan.share); // 묻지 않고 작전대로 나눈다
}
export const TALE_MAX = 5; // 나들이 하나를 묶는 줄
type Line = { text: string; tone: -1 | 0 | 1; ids: Id[] };
// 그날 일 줄, 싸움 한 줄, 은화와 재료 한 줄. 다섯 줄을 넘으면 그날 일 줄을 앞에서부터 남긴다
export function wrap(w: World, home = false): void {
  const tale = w.tale.map((t) => ('deed' in t ? settle(w, t.deed, home) : t));
  w.tale = [];
  w.deeds = [];
  const won = w.log.filter((l) => l.won).reverse(); // 일찍 잡은 것부터
  if (!won.length && !tale.length) return;
  w.log = w.log.filter((l) => !l.won);
  const sum: Line[] = [];
  const ks = (cave: boolean) => won.filter((l) => l.won!.cave === cave).flatMap((l) => l.won!.kinds);
  const [field, cave] = [ks(false), ks(true)].map((k) => (k.length ? J(listed(k), '을', '를') : ''));
  if (field || cave) sum.push({ text: field && cave ? `초원에서 ${field}, 던전에서 ${cave} 물리쳤다.` : `${field ? '초원' : '던전'}에서 ${field || cave} 물리쳤다.`, tone: 1, ids: ['me'] });
  const got = haulText(w.haul);
  const silver = !home && w.trip;
  if (silver || got) sum.push({ text: silver && got ? `은화 ${w.trip}닢을 벌고 ${J(got, '을', '를')} 챙겼다.` : silver ? `모두 합쳐 은화 ${w.trip}닢을 벌었다.` : `${J(got, '을', '를')} 챙겼다.`, tone: 1, ids: ['me'] });
  for (const l of [...tale.slice(0, TALE_MAX - sum.length), ...sum]) log(w, l.text, l.ids, l.tone);
}
export type Share = 'even' | 'some' | 'keep';
// 나와 동료 몫. [욕심 많은 동료, 인심 좋은 동료, 나머지]의 사이 변화
const FAIR: Record<Share, { give: (n: number, k: number) => number; d: [number, number, number] }> = {
  even: { give: (n, k) => Math.floor(n / (k + 1)), d: [8, 5, 5] },
  some: { give: (n) => Math.max(1, Math.round(n / 10)), d: [-6, 0, -2] },
  keep: { give: () => 0, d: [-12, -3, -6] },
};
export function share(w: World, c: Share): void {
  const { n, ids } = w.cut!;
  w.cut = null;
  const { give, d } = FAIR[c];
  const each = Math.min(give(n, ids.length), Math.floor(w.gold / ids.length));
  w.gold -= each * ids.length;
  const names = ids.map(nameOf);
  const all = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')}, ${names.at(-1)}`;
  log(w, c === 'even' ? `번 은화 ${n}닢을 ${J(all, '과', '와')} 똑같이 나눴다.` : c === 'some' ? `번 은화 ${n}닢 가운데 ${each}닢씩 ${all}에게 줬다.` : `번 은화 ${n}닢을 내가 다 가졌다.`, ['me', ...ids], c === 'even' ? 1 : c === 'keep' ? -1 : 0);
  if (c !== 'some') note(w, c, 'me', { to: ids });
  const m = me(w)!;
  for (const id of ids) {
    const q = w.people.find((p) => p.id === id)!;
    const v = has(w, q, 'greedy') ? d[0] : has(w, q, 'kind') ? d[1] : d[2];
    if (v && !q.hidden && q.place === m.place) q.later = { t: 0.8 + ids.indexOf(id) * 1.2, text: v > 0 ? DEAL[id].gift : GRUMBLE[id], to: 'me', tone: v > 0 ? 1 : -1 };
    if (v) bond(w, 'me', id, v); // 이 때문에 떠나면 떠나는 말을 한다
  }
}
