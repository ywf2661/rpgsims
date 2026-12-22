// 엉뚱한 일 둘: 하늘에서 별이 떨어졌다, 호박이 사람만 해졌다. 흐름은 event.ts가 맡는다
import { CROPS } from '../data/crops';
import { ODDS, PUMPKIN, STAR } from '../data/events';
import { KINDS, THEN, later } from './event';
import { add } from './town';
import { bond, center, living, log, pick, rnd, say, type World } from './world';

const DAY = 1440;
const after = (w: World, n: number, h: number) => (w.day - 1 + n) * DAY + h * 60; // n일 뒤 h시
const tell = (w: World, lines: string[], tone: 0 | 1 = 1) => log(w, pick(w, lines), ['me'], tone);

// ── 별 ──
export const STAR_AT = { x: 17.5, z: 13.5 }; // 광장 동쪽. 그림(village.ts)도 여기에 그린다
const SELL = 60;
const KEEP = 10; // 그대로 두면 오르는 살림
const LAMP = 6; // 아젤의 등불이 서면 오르는 살림
const azel = (w: World) => living(w).includes('azel');
// 그대로 둔다: 살림이 오르고, 이틀 뒤 떠돌이 상인이 온다
function keep(w: World): void {
  w.ev.star = { c: 'stone', t: w.t };
  add(w, KEEP);
  later(w, { k: 'peddler', at: after(w, 2, 10) });
}
KINDS.star = {
  mood: 'odd', say: ODDS.star, hours: [19, 21],
  weight: (w) => (w.day >= 3 && w.town.stage <= 1 && w.ev.last.star === undefined ? 3 : 0), // 한 판에 한 번. 저녁에만 시작해 드물어서 무게를 높였다
  spot: () => ({ place: 'village', ...STAR_AT }),
  title: () => [STAR.title, STAR.more],
  choices: STAR.choices,
  why: (w, c) => (c === 'azel' && !azel(w) ? STAR.away : null),
  hint: (_, c) => STAR[c as 'dig' | 'keep' | 'azel'],
  pose: (c) => (c === 'dig' ? 'kneel' : c === 'keep' ? 'idle' : 'talk'),
  act: (w, c) => {
    tell(w, ODDS.star.end[c as 'dig' | 'keep' | 'azel']);
    if (c === 'keep') return keep(w);
    if (c === 'dig') { w.gold += SELL; w.ev.star = { c: 'pit', t: w.t }; return; }
    w.ev.star = { c: 'azel', t: w.t };
    later(w, { k: 'azel', at: after(w, 3, 8) });
  },
  auto: (w) => { tell(w, ODDS.star.end.auto, 0); keep(w); },
};
// 사흘 뒤 아침: 반은 광장에 등불이 서고, 반은 실험이 터진다. 그사이 아젤이 떠났으면 아무 일도 없다
THEN.azel = (w) => {
  if (!azel(w)) return;
  const lamp = rnd(w) < 0.5;
  w.ev.star = { c: lamp ? 'lamp' : 'boom', t: w.t };
  tell(w, ODDS.star.end[lamp ? 'lamp' : 'boom'], lamp ? 1 : 0);
  if (lamp) add(w, LAMP);
  const p = w.people.find((q) => q.id === 'azel' && !q.hidden);
  if (p) say(p, pick(w, lamp ? STAR.lamp : STAR.boom));
};

// ── 호박 ──
const BIG = DAY; // 다 자라기 하루 전부터 커질 수 있다. 넓게 잡았더니 호박을 거둘 때마다 커졌다
const DEAR = 2; // 비싸게 팔면 평소의 몇 배
const SHARE = 4; // 나눠 먹으면 모두와 오르는 사이
export const PUMP_AT = { x: 13.5, z: 10 }; // 호박집 자리(내 밭)
const big = (w: World) => w.farm.beds.findIndex((b) => b?.crop === 'pumpkin' && w.t >= b.ripe - BIG);
const dear = () => CROPS.pumpkin.price * DEAR;
const eat = (w: World) => { const b = w.farm.beds[w.ev.on?.bed ?? 0]; if (b) b.crop = null; }; // 씨는 남는다
KINDS.pumpkin = {
  mood: 'odd', say: ODDS.pumpkin,
  weight: (w) => (big(w) >= 0 ? 1 : 0),
  spot: (w) => {
    const bed = big(w);
    const f = w.furn.filter((q) => q.kind === 'plot')[bed];
    if (!f) return null;
    const [x, z] = center(f);
    return { place: f.place, x, z: z + 1.6, bed };
  },
  title: () => [PUMPKIN.title, PUMPKIN.more],
  choices: PUMPKIN.choices,
  why: (w, c) => (c === 'house' && w.ev.pump !== undefined ? PUMPKIN.have : null),
  hint: (_, c) => (c === 'sell' ? PUMPKIN.sell(dear()) : PUMPKIN[c as 'share' | 'house']),
  pose: (c) => (c === 'sell' ? 'talk' : 'use'),
  act: (w, c) => {
    eat(w);
    if (c === 'sell') { w.gold += dear(); log(w, pick(w, ODDS.pumpkin.end.sell).replace('{N}', String(dear())), ['me'], 1); return; }
    tell(w, ODDS.pumpkin.end[c as 'share' | 'house']);
    if (c === 'house') { w.ev.pump = w.day; return; }
    for (const id of living(w)) bond(w, 'me', id, SHARE);
  },
  auto: (w) => { eat(w); tell(w, ODDS.pumpkin.end.auto, 0); },
};
