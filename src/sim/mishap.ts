// 사고 넷: 일마다 언제 벌어지는지, 어디서, 무엇을 고르고, 어떻게 끝나는지. 흐름은 event.ts가 맡는다
import { DRY, EASY, SAY } from '../data/events';
import { GATE } from '../data/places';
import { go, seat, travel, walkTo } from './act';
import { KINDS, finish, odds } from './event';
import { center, hour, log, pick, rnd, stat, type Anim, type Person, type World } from './world';

type Want = [score: number, name: string, act: () => boolean];
const say = (w: World, lines: string[], tone: -1 | 0 | 1) => log(w, pick(w, lines), ['me'], tone);

// ── 주점에 술이 떨어졌다 ──
const FETCH = 20; // 이웃 마을에서 사 오는 값
const ROAD = 240; // 다녀오는 시간(분)
// 그날 저녁 주점의 모습. tasty: 맛있는 술, odd: 이상한 술, tea: 차를 마신다, sour: 투덜거린다
function tavern(w: World, v: 'tasty' | 'odd' | 'tea' | 'sour'): void {
  const until = Math.floor(w.t / 1440) * 1440 + 22 * 60;
  w.ev.marks = w.ev.marks.filter((m) => m.k !== 'tavern');
  if (until > w.t && hour(w) >= 9) w.ev.marks.push({ k: 'tavern', until, v });
}
KINDS.dry = {
  mood: 'bad', say: SAY.dry,
  weight: () => 1,
  spot: (w) => {
    const k = w.furn.find((f) => f.kind === 'keg');
    if (!k) return null;
    const [x, z] = center(k);
    return { place: k.place, x, z: z + 1.2 };
  },
  title: () => [DRY.title, DRY.more],
  choices: DRY.choices,
  why: (w, c) => (c === 'fetch' && w.gold < FETCH ? DRY.gold : c === 'brew' && !w.farm.bag.wheat ? DRY.wheat : null),
  hint: (_, c) => (c === 'fetch' ? DRY.fetch : c === 'brew' ? DRY.brew : EASY.cha),
  pose: (c) => (c === 'tea' ? 'talk' : 'use'),
  // 사 오려면 마을 어귀까지 걸어가서 네 시간 뒤에 돌아온다
  go: (w, p, c) => {
    if (c !== 'fetch' || (p.place !== 'village' && !travel(w, p, 'village'))) return false;
    const back = () => { w.t += ROAD; finish(w); };
    p.steps.push({ k: 'do', run: () => { if (walkTo(w, p, GATE)) p.steps.push({ k: 'do', run: back }); else back(); } });
    return true;
  },
  act: (w, c) => {
    const e = SAY.dry.end;
    if (c === 'fetch') { w.gold -= Math.min(FETCH, w.gold); say(w, e.fetch, 1); tavern(w, 'tasty'); return; }
    if (c === 'brew') {
      w.farm.bag.wheat--;
      const tasty = rnd(w) < 0.5;
      say(w, tasty ? e.tasty : e.odd, tasty ? 1 : 0);
      tavern(w, tasty ? 'tasty' : 'odd');
      return;
    }
    const ok = rnd(w) < odds(stat(w, 'cha'));
    say(w, ok ? e.tea : e.sulk, ok ? 1 : -1);
    tavern(w, ok ? 'tea' : 'sour');
  },
  auto: (w) => { say(w, SAY.dry.end.auto, 0); tavern(w, 'sour'); },
};
// 술이 떨어진 날 저녁(18~22시) 주점에 있는 마을 사람의 몸짓
export function evening(w: World, p: Person): Want[] {
  if (p.id === 'me' || p.place !== 'tavern' || hour(w) < 18) return [];
  const m = w.ev.marks.find((q) => q.k === 'tavern' && q.until > w.t);
  if (!m) return [];
  if (m.v === 'tea') return [[85, 'cheer', () => { const s = seat(w, p, false); return !!s && go(w, p, ...s, { anim: 'sit', dur: 9 }); }]];
  const anim: Anim = m.v === 'tasty' ? 'talk' : m.v === 'odd' ? pick(w, ['kata', 'lay'] as const) : 'fold';
  return [[85, 'cheer', () => { p.steps.push({ k: 'stay', anim, dur: 6 }); return true; }]];
}
