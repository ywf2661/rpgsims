// 반응: 내가 사람에게 하는 일을 시도 → 뜸 → 터짐 → 여운으로 흘리고, 결과를 넷으로 가른다
import { did } from './aim';
import { leftLately } from './scene';
import { CAST, type Npc } from '../data/folk';
import { FEEL, MOODS, REACT } from '../data/lines';
import { asleep, at } from './act';
import { feudOf } from './arc';
import { note } from './news';
import { findPath } from './path';
import { opener, warmth } from './live';
import { J, bond, grid, has, me, nameOf, pick, rel, rnd, say, stat, type Face, type Person, type World } from './world';

export type Tier = 'best' | 'good' | 'flat' | 'bad';
export type Try = 'talk' | 'gift' | 'meal' | 'ask' | 'argue';
type Why = keyof typeof MOODS | '';

// 틱 초. 보통 속도(1.5배)의 실제 초 × 1.5
export const TRY = 1.5; // ① 시도
export const WAIT = { talk: 0.75, rest: 1.5 }; // ② 뜸
export const POP = 2.5; // ③ 터짐
export const LINGER = 2.25; // ④ 여운
const FAR = '멀리 가 버렸어요.';
export const ASLEEP = '자고 있어요.';
const EMO: Record<Try, string> = { talk: '😆', gift: '😍', meal: '😋', ask: '🤩', argue: '🤗' };
const emoji = (k: Try, t: Tier) => (t === 'best' ? EMO[k] : t === 'good' ? '😊' : t === 'flat' ? '😐' : k === 'argue' ? '😠' : '😒');
const plusOf = (d: number) => Math.sign(d) * (!d ? 0 : Math.abs(d) < 5 ? 1 : Math.abs(d) < 10 ? 2 : 3);
const who = (w: World, id: Npc) => w.people.find((p) => p.id === id)!;

// 사람마다 이레에 하루쯤 컨디션이 나쁘다. 내 이름, 사람, 날짜로 정해서 저장하지 않는다
export function low(w: World, id: Npc): boolean {
  let h = 7;
  for (const c of `${w.hero?.name ?? ''}${id}${w.day}`) h = (h * 31 + c.charCodeAt(0)) | 0;
  return Math.abs(h) % 7 === 0;
}
// 지금 기분. 위에서부터 처음 맞는 것 하나
export function mood(w: World, id: Npc): { v: -1 | 0 | 1; why: Why; text: string } {
  const q = who(w, id);
  const bad = (why: Why, text = MOODS[why as keyof typeof MOODS]) => ({ v: -1 as const, why, text });
  const good = (why: 'wish' | 'fine') => ({ v: 1 as const, why, text: MOODS[why] });
  const f = feudOf(w, id);
  if (f) return bad('feud', MOODS.feud.replace('{N}', J(nameOf(f.a === id ? f.b : f.a), '과', '와')));
  const g = leftLately(w); // 친했던 사람이 떠난 지 사흘 안
  if (g && rel(w, id, g) >= 25) return bad('miss', MOODS.miss.replace('{N}', J(nameOf(g), '이', '가')));
  if (q.food < 55) return bad('hungry');
  if (q.sleep < 45) return bad('sleepy');
  if (low(w, id)) return bad('low');
  if (w.wished[id] === w.day) return good('wish');
  if (q.food >= 70 && q.sleep >= 70 && q.social >= 70) return good('fine');
  return { v: 0, why: '', text: '' };
}
// 낌새. 파티 제안은 들어오는 기준(45)과 같은 눈금이다
export function hint(w: World, id: Npc, k: Try): number {
  const q = who(w, id);
  const r = rel(w, 'me', id);
  const cha = stat(w, 'cha');
  const m = mood(w, id);
  if (k === 'ask') return r + cha * 5 + m.v * 5;
  const mine = (t: Parameters<typeof has>[2]) => has(w, { id: 'me' }, t);
  const theirs = (t: Parameters<typeof has>[2]) => has(w, q, t);
  let h = 5 + cha * 3 + r / 5;
  h += k === 'meal' && m.why === 'hungry' ? 15 : m.v * 15;
  h += (mine(CAST[id].likes) ? 10 : 0) - (mine(CAST[id].hates) ? 10 : 0);
  if (mine('hot') || theirs('hot')) h -= 10;
  if (k === 'talk') h += (theirs('talky') ? 10 : 0) - (theirs('quiet') ? 10 : 0);
  if (k === 'gift') h += (theirs('greedy') ? 15 : 0) - (w.gift[id] === w.day - 1 ? 15 : 0);
  if (k === 'argue') h -= 25;
  return Math.max(-30, Math.min(60, h));
}
export function feel(w: World, id: Npc, k: Try): string {
  const h = hint(w, id, k);
  const [good, bad] = k === 'ask' ? [h >= 45, h + 20 < 45] : [h >= 35, h < 5];
  return good ? FEEL.good : bad ? FEEL.bad : '';
}
export function roll(w: World, id: Npc, k: Try): Tier {
  const h = hint(w, id, k);
  if (k === 'ask') { const s = h + rnd(w) * 20; return s >= 60 ? 'best' : s >= 45 ? 'good' : s >= 35 ? 'flat' : 'bad'; }
  const s = h + rnd(w) * 100;
  return s < 20 ? 'bad' : s < 45 ? 'flat' : s < 100 ? 'good' : 'best';
}

// 등을 돌려 몇 걸음 걸어가는 길
function away(w: World, q: Person, m: Person): Person['steps'][number] | null {
  const [dx, dz] = [q.x - m.x, q.z - m.z];
  const d = Math.hypot(dx, dz) || 1;
  for (const n of [3, 2]) {
    const path = findPath(grid(w, q.place), at(q), [Math.floor(q.x + (dx / d) * n), Math.floor(q.z + (dz / d) * n)]);
    if (path && path.length > 1) return { k: 'walk', path };
  }
  return null;
}
// ①②③을 흘린다. 내 말(①)은 부른 쪽이 띄운다. land는 ③에서 한 번 불리고 결과를 정해 돌려준다
export function scene(w: World, m: Person, q: Person, k: Try, land: () => { t: Tier; d: number } | null): void {
  const hold = q.steps[0]?.k === 'stay' && q.steps[0].face === m ? q.steps[0] : null; // 서서 나를 기다린다
  const wait = TRY + (k === 'talk' ? WAIT.talk : WAIT.rest);
  if (hold) q.steps = [{ k: 'stay', anim: 'idle', dur: wait + 0.5, face: m }];
  const held = q.steps[0];
  q.later = { t: TRY, text: '…', to: m.id, tone: 0 };
  m.steps = [{ k: 'stay', anim: 'talk', dur: wait, face: q }, { k: 'do', run() {
    const left = !w.people.includes(q) || !!w.gone[q.id as Npc]; // 말을 거는 사이에 마을을 떠났다
    if (left || q.hidden || q.place !== m.place || asleep(q)) { if (q.later?.text === '…') q.later = null; if (w.busy) w.note = left ? '마을을 떠났어요.' : asleep(q) ? ASLEEP : FAR; return; }
    const after: Person['steps'][number] = { k: 'stay', anim: 'idle', dur: POP, face: q };
    m.steps.push(after);
    if (hold && q.steps[0] === held) q.steps.shift();
    const from = rel(w, 'me', q.id);
    const r = land();
    if (!r) { if (q.say === '…') q.say = ''; return; }
    show(q, emoji(k, r.t), r.t === 'best', from, rel(w, 'me', q.id));
    if (r.t === 'best') after.anim = 'yes';
    if (r.t === 'bad') m.face = { e: '😓', t: POP + LINGER, hop: false, plus: 0, bar: null }; // 막대가 없어 터질 때만 보인다
    if (!hold) return; // 앉았거나 스프를 든 사람은 이모지와 대답으로만 보여 준다
    const walk = r.t === 'bad' && k !== 'ask' ? away(w, q, m) : null;
    q.steps.unshift(walk ?? { k: 'stay', anim: r.t === 'good' ? 'yes' : r.t === 'best' ? 'idle' : 'fold', dur: POP, face: m });
  } }];
}
// 한 일의 결과를 머리 위에 이모지 하나로 잠깐 띄운다(터질 때만 보인다)
export const mark = (p: Person, e: string, hop = false) => void (p.face = { e, t: POP + LINGER, hop, plus: 0, bar: null });
const show = (q: Person, e: string, hop: boolean, from: number, to: number): Face => (q.face = { e, t: POP + LINGER, hop, plus: plusOf(to - from), bar: [from, to] });
// 뜸 없이 ③④만. from: 바뀌기 전의 사이
export function cheer(w: World, q: Person, from: number, e = '😊'): void {
  const m = me(w);
  if (!m || q.hidden || q.place !== m.place) return;
  show(q, e, false, from, rel(w, 'me', q.id));
}
// 내가 거는 말 한 번
export function greet(w: World, m: Person, q: Person): void {
  const id = q.id as Npc;
  const bad = rel(w, 'me', id) < -12;
  const o = opener(w, m, q, bad);
  say(m, o.text, 3.2, id, o.tone);
  q.say = '';
  for (const x of [m, q]) { x.talkT = 5; x.social = Math.min(100, x.social + 15); }
  if (m.id === 'me') did(w, 'talk', id);
  scene(w, m, q, 'talk', () => {
    const r0 = roll(w, id, 'talk');
    const t = o.fixed ? 'good' : bad && r0 === 'best' ? 'good' : r0; // 돌아온 사람의 이야기는 늘 듣는다
    const base = warmth(w, m);
    const d = { best: base + 5, good: bad ? Math.max(1, base - 4) : base, flat: bad ? 0 : 2, bad: -4 }[t];
    const from = rel(w, 'me', id);
    bond(w, 'me', id, d);
    if (t === 'bad' && rel(w, 'me', id) < 5) note(w, 'snap', 'me', { b: id });
    const text = t === 'good' ? o.reply : pick(w, REACT[id].talk[t]);
    say(q, text, POP, 'me', t === 'bad' || (bad && t === 'good') ? -1 : t === 'flat' ? 0 : 1);
    o.heard?.();
    return { t, d: rel(w, 'me', id) - from };
  });
}
