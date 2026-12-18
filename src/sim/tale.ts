// 일지 묶기: 나들이에서 싸울 때마다 적은 줄을 돌아올 때 몇 줄로 줄인다
import { FOES, type FoeKind } from '../data/foes';
import { MATS, type Mat } from '../data/mats';
import { J, log, type World } from './world';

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
// 함께 싸운 동료와 은화를 벌어 돌아왔으면 어떻게 나눌지 묻는다
export function split(w: World): void {
  const ids = w.went.filter((id) => w.party.includes(id) || w.guests.includes(id));
  if (w.trip <= 0 || !ids.length) return;
  w.cut = { n: w.trip, ids };
  w.ask = 'share';
}
export function wrap(w: World, home = false): void {
  const won = w.log.filter((l) => l.won).reverse(); // 일찍 잡은 것부터
  if (!won.length) return;
  w.log = w.log.filter((l) => !l.won);
  for (const [cave, name] of [[false, '초원'], [true, '던전']] as const) {
    const ks = won.filter((l) => l.won!.cave === cave).flatMap((l) => l.won!.kinds);
    if (ks.length) log(w, `${name}에서 ${J(listed(ks), '을', '를')} 물리쳤다.`, ['me'], 1);
  }
  if (!home && w.trip) log(w, `모두 합쳐 은화 ${w.trip}닢을 벌었다.`, ['me'], 1);
  const got = haulText(w.haul);
  if (got) log(w, `${J(got, '을', '를')} 챙겼다.`, ['me'], 1);
}
