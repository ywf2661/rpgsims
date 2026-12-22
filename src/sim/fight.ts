// 싸움: 괴물이 다가오면 나와 동료가 알아서 싸운다. 지키기와 후퇴만 내가 정한다
import { did } from './aim';
import type { Npc } from '../data/folk';
import { FOES } from '../data/foes';
import { MATS } from '../data/mats';
import { JOBS, type Job, type Stat } from '../data/hero';
import { BACK, FLEE, LOOT, RUN, START } from '../data/lines';
import { PLACES, wild, type PlaceId } from '../data/places';
import { stop, walkTo } from './act';
import { findPath, seeThrough, walkable, type Grid } from './path';
import { listed, wrap } from './tale';
import { note } from './news';
import { slewWith } from './wish';
import { snack, wear } from './kit';
import { offToday } from './errand';
import type { Mood } from '../data/plan';
import { BOSS, CAVES, depthOf, isCave } from './floor';
import { DT, J, bond, edgeOf, grid, has, hpOf, log, lvOf, mate, maxHp, maxHpOf, nameOf, pick, rnd, say, setHp, sheet, statOf, type Fight, type Id, type Foe, type Person, type Side, type World } from './world';
export { hpOf, lvOf, maxHp, maxHpOf, spawn } from './world';

const EVERY = 1.2; // 치는 사이(초)
// 싸우는 태도: see 이 안에 들어오면 덤빈다(칸), every 치는 사이에 곱한다, taken 받는 피해에 곱한다
const MOOD: Record<Mood, { see: number; every: number; taken: number }> = {
  careful: { see: 3, every: 1.15, taken: 0.9 },
  normal: { see: 4.5, every: 1, taken: 1 },
  rush: { see: 5.5, every: 0.85, taken: 1.15 },
};
const SEE = MOOD.normal.see; // 말이 많으면 이보다 3칸 더 끌어온다
const SPOT = 2; // 동료 자리: 괴물이 칠 사람을 고를 때 나와의 거리에 더하고 뺀다
const GUARD = 10;
const COOL = 20; // 지키기를 다시 쓰기까지
const CALM = 14; // 후퇴한 뒤 괴물이 안 쫓아오는 동안
const SKILL = 10; // 재주를 다시 쓰기까지
const TRICK: Record<Job, string> = { warrior: '막아서기', monk: '밀쳐내기', ranger: '꿰뚫기', rogue: '뒤치기', wizard: '불덩이', cleric: '치유' };
const LV_MAX = 5;
const [POISON, VENOM] = [4, 1.5]; // 독: 남는 초, 초마다 잃는 체력
const CHEER = 3; // 함께 이겨서 가까워지는 것은 하루에 이만큼까지
const exitOf = (place: PlaceId) => PLACES[place].exits[0].cell; // 들어온 길

export const need = (lv: number) => lv * lv * 100; // 다음 레벨까지
// 아직 안 올린 스탯 점수
export const spare = (w: World) => w.lv - 1 - Object.values(w.up).reduce((a, b) => a + b, 0);
export function raise(w: World, k: Stat): void { if (spare(w) > 0) w.up[k] = (w.up[k] ?? 0) + 1; }
export function guard(w: World): boolean {
  if (!w.fight || w.fight.cool > 0) return false;
  Object.assign(w.fight, { guard: GUARD, cool: COOL });
  return true;
}
// 물약 한 병이 체력을 절반 채운다
export function sip(w: World, id: Id): boolean {
  if (!w.potion || hpOf(w, id) >= maxHpOf(w, id)) return false;
  w.potion--;
  setHp(w, id, hpOf(w, id) + maxHpOf(w, id) / 2);
  const p = w.people.find((q) => q.id === id);
  if (p) pop(w, p.x, p.z, '물약', true);
  return true;
}
export const drink = (w: World) => sip(w, 'me'); // 화면의 물약 단추
// 물러날 때: [싸우다 물러나는 체력, 나들이에서 돌아오는 체력]. 우리 편 누구라도 이 아래면 다 같이 물러난다.
// 정하는 것은 나라서, 싸우는 중에는 내가 용감하면 한 단계 낮게, 겁 많으면 한 단계 높게 본다. 동료가 처음 위험할 때는 물러나기보다 작전대로 먼저 손쓴다(plead)
export const LIMIT = { half: [0.5, 0.6], low: [0.25, 0.5], never: [0, 0.3] } as const;
const STEPS = ['half', 'low', 'never'] as const;
export function limit(w: World, at: 'fight' | 'trip'): number {
  const me = { id: 'me' as const };
  const lean = at === 'fight' ? (has(w, me, 'brave') ? 1 : 0) - (has(w, me, 'timid') ? 1 : 0) : 0; // 성격은 싸우는 중에만 기준을 옮긴다
  const i = STEPS.indexOf(w.plan.back) + lean;
  return LIMIT[STEPS[Math.max(0, Math.min(2, i))]][at === 'fight' ? 0 : 1];
}
export const low = (w: World, id: Id, at: 'fight' | 'trip') => hpOf(w, id) < maxHpOf(w, id) * limit(w, at);
const mad = (w: World) => w.foes.filter((f) => f.mad);
const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
export const pop = (w: World, x: number, z: number, text: string, mine: boolean) => { w.pops.push({ x, z, text, mine }); if (w.pops.length > 12) w.pops.shift(); };
const far = (job: Job) => job === 'ranger' || job === 'wizard' || job === 'cleric';

// 나와 같은 곳에 있는 우리 편(동료와 함께 싸우기로 한 일행). 내가 맨 앞이다
export function crew(w: World): Person[] {
  const m = w.people.find((p) => p.id === 'me')!;
  return [m, ...w.people.filter((p) => p.id !== 'me' && p.place === m.place && !p.hidden && ((w.party.includes(p.id as Npc) && !offToday(w, p.id)) || w.guests.includes(p.id as Npc)) && !mate(w, p.id as Npc).hurt)];
}
const newSide = (w: World, p: Person): Side => ({ foe: null, pick: false, cd: 0.3, lag: has(w, p, 'easy') ? 1 : 0, hurtT: 0, skill: 1, down: false, out: false });
const standing = (s: Side | undefined) => !!s && !s.down && !s.out;

function begin(w: World, team: Person[]): void {
  w.busy = false; // 하던 일은 줄에 남아서 싸움이 끝나면 이어서 한다
  const F: Fight = { side: {}, own: !w.orders.length, guard: 0, cool: 0, wall: 0, won: [], got: 0, cover: null, hold: null };
  w.fight = F;
  for (const p of team) { stop(w, p); F.side[p.id] = newSide(w, p); }
  say(team[0], pick(w, START[pick(w, w.hero!.traits)]));
  for (const p of team) if (has(w, p, 'talky')) for (const f of w.foes) if (f.place === p.place && dist(f, p) < SEE + 3) f.mad = true; // 말을 걸어 끌어온다
}
function leave(w: World, team: Person[]): void {
  w.fight = null;
  for (const f of w.foes) f.mad = false;
  for (const p of team) Object.assign(p, { anim: 'idle', hold: null });
}
function take(w: World, d: World['drops'][number]): void {
  w.drops.splice(w.drops.indexOf(d), 1);
  w.gold += d.n;
  w.trip += d.n;
  if (w.fight) w.fight.got += d.n;
  pop(w, d.x, d.z, `+${d.n}닢`, true);
}
export function retreat(w: World): void {
  if (!w.fight) return;
  const team = crew(w);
  for (const d of [...w.drops]) take(w, d);
  const got = w.fight.got;
  for (const p of team) if (w.fight.side[p.id]?.down) setHp(w, p.id, maxHpOf(w, p.id) / 4); // 부축해서 데리고 나온다
  leave(w, team);
  w.calm = CALM;
  w.orders = [];
  for (const p of team) walkTo(w, p, exitOf(p.place));
  log(w, got ? `은화 ${got}닢만 챙기고 싸움에서 물러났다.` : '싸움에서 물러났다.', ['me'], 0);
}
function win(w: World, team: Person[]): void {
  for (const d of [...w.drops]) take(w, d);
  const { won, got, side } = w.fight!;
  if (!won.length) { leave(w, team); if (got) log(w, `은화 ${got}닢을 주웠다.`, ['me'], 1); return; } // 잡은 것 없이 괴물이 물러났다
  const big = won.find((k) => k === 'dragon' || k === 'king');
  if (big) note(w, 'boss', 'me', { f: big });
  if (big === 'king') { slewWith(w, team.map((p) => p.id)); did(w, 'king'); }
  if (team[0].place === 'meadow') did(w, 'hunt');
  else if (won.length) note(w, 'hunt', 'me', { f: won[0] }); // 하루 한 번
  leave(w, team);
  log(w, `${J(listed(won), '을', '를')} 물리치고 은화 ${got}닢을 주웠다.`, ['me'], 1);
  w.log[0].won = { cave: team[0].place !== 'meadow', kinds: won };
  const xp = won.reduce((n, k) => n + FOES[k].xp, 0);
  for (const p of team) if (side[p.id]?.down) setHp(w, p.id, Math.ceil(maxHpOf(w, p.id) / 4)); // 쓰러졌던 사람도 일어난다
  snack(w, team);
  gain(w, xp);
  for (const p of team.slice(1)) {
    const id = p.id as Npc;
    const o = mate(w, id);
    o.xp += xp;
    while (o.lv < LV_MAX && o.xp >= need(o.lv)) {
      o.xp -= need(o.lv++);
      o.hp = maxHpOf(w, id);
      log(w, `${J(nameOf(id), '이', '가')} ${o.lv}레벨이 됐다.`, ['me', id], 1);
    }
  }
  // 함께 이기면 서로 가까워진다
  if (team.length < 2) return;
  if (w.cheer[0] !== w.day) w.cheer = [w.day, 0];
  if (w.cheer[1]++ >= CHEER) return;
  team.forEach((a, i) => team.slice(i + 1).forEach((b) => bond(w, a.id, b.id, 3)));
}
// 모두 쓰러지면 내 집에서 눈을 뜬다. 죽지 않는다. 동료는 자기 집에서 다음 날 저녁까지 쉰다
function fall(w: World, team: Person[], f: Foe): void {
  wrap(w, true);
  const lost = Math.floor(w.trip / 2);
  const down = team.filter((p) => p.id !== 'me' && w.fight!.side[p.id]?.down);
  leave(w, team);
  w.drops = [];
  w.orders = [];
  w.gold -= Math.min(w.gold, lost);
  w.trip = 0;
  w.haul = {};
  w.hurt = w.day * 1440 + 18 * 60;
  if (w.delve) wear(w, 2); // 던전에 다녀온 한 칸과 쓰러진 한 칸
  w.delve = false;
  w.hp = Math.ceil(maxHp(w) / 4);
  Object.assign(team[0], { place: 'home', x: 2.5, z: 2.5, say: '' });
  for (const p of down) {
    const o = mate(w, p.id as Npc);
    Object.assign(o, { hurt: w.hurt, hp: Math.ceil(maxHpOf(w, p.id) / 4) });
    stop(w, p);
    Object.assign(p, { place: 'village', hidden: 'home', say: '', later: null });
  }
  log(w, `${FOES[f.kind].name}에게 맞고 ${team.length > 1 ? '모두 ' : ''}쓰러졌다. 눈을 떠 보니 집이었다.${lost ? ` 은화 ${lost}닢이 없어졌다.` : ''}`, ['me'], -1);
  w.note = '쓰러져서 집으로 실려 왔어요. 내일 저녁이면 다 나아요.';
}

// 곧장 다가간다. 벽에 막히면 벽을 따라 미끄러진다
// 둘 사이에 바위가 없나(벽 너머로는 보지도 치지도 못한다)
export function clear(g: Grid, a: { x: number; z: number }, b: { x: number; z: number }): boolean {
  const n = Math.ceil(dist(a, b) / 0.25);
  for (let i = 1; i < n; i++) if (!seeThrough(g, Math.floor(a.x + ((b.x - a.x) * i) / n), Math.floor(a.z + ((b.z - a.z) * i) / n))) return false;
  return true;
}
// 보이면 곧장, 가려 있으면 길을 찾아 한 칸씩 다가간다
function chase(p: { x: number; z: number; dir: number }, to: { x: number; z: number }, d: number, g: Grid): void {
  if (clear(g, p, to)) return toward(p, to, d, g);
  const path = findPath(g, [Math.floor(p.x), Math.floor(p.z)], [Math.floor(to.x), Math.floor(to.z)]);
  toward(p, path && path.length > 1 ? { x: path[1][0] + 0.5, z: path[1][1] + 0.5 } : to, d, g);
}
function toward(p: { x: number; z: number; dir: number }, to: { x: number; z: number }, d: number, g: Grid): void {
  const n = dist(p, to);
  if (n < 0.01) return;
  p.dir = Math.atan2(to.x - p.x, to.z - p.z);
  const k = Math.min(1, d / n);
  const [x, z] = [p.x + (to.x - p.x) * k, p.z + (to.z - p.z) * k];
  const ok = (a: number, b: number) => walkable(g, Math.floor(a), Math.floor(b));
  if (ok(x, z)) Object.assign(p, { x, z });
  else if (ok(x, p.z)) p.x = x;
  else if (ok(p.x, z)) p.z = z;
}
// 괴물이 칠 사람: 가장 가까운 사람. 그 사람이 많이 다쳤으면 곁의 용감한 사람이 막아선다
function target(w: World, f: Foe, up: Person[]): Person | undefined {
  const lean = w.plan.spot === 'front' ? SPOT : -SPOT; // 앞에서 막으면 동료를, 뒤에서 도우면 나를 먼저 친다
  const d = (p: Person) => dist(p, f) + (p.id === 'me' && up.length > 1 ? lean : 0);
  let t = [...up].sort((a, b) => d(a) - d(b))[0];
  if (t && t.id === w.fight!.cover && up[0]?.id === 'me') t = up[0]; // 내가 막아선 동료 대신 나를 친다
  if (!t || hpOf(w, t.id) >= maxHpOf(w, t.id) / 3) return t;
  return up.find((p) => p !== t && has(w, p, 'brave') && dist(p, t) < 3) ?? t;
}
// 한 틱. 내가 싸우는 중이면 true
export function brawl(w: World, m: Person): boolean {
  if (!wild(m.place)) return false;
  w.calm = Math.max(0, w.calm - DT);
  const team = crew(w);
  const g = grid(w, m.place);
  const here = w.foes.filter((f) => f.place === m.place);
  const see = MOOD[w.plan.mood].see;
  for (const f of here) {
    const spite = w.calm && FOES[f.kind].quirk === 'grudge' && !f.grudge; // 앙심: 물러나 쉬는 동안에도 한 번 더 덤빈다
    if (f.mad || (w.calm && !spite) || !team.some((p) => dist(f, p) < see && clear(g, f, p))) continue;
    if (spite) f.grudge = true;
    f.mad = true;
    if (!w.fight) begin(w, team);
  }
  for (const f of here) if (!f.mad) roam(w, f, g);
  if (!w.fight) return false;
  for (const p of team) if (p.id !== 'me' && !w.went.includes(p.id as Npc)) w.went.push(p.id as Npc); // 나눌 때 몫을 받는다
  const F = w.fight;
  for (const k of ['guard', 'cool', 'wall'] as const) F[k] = Math.max(0, F[k] - DT);
  for (const p of team) {
    const s = (F.side[p.id] ??= newSide(w, p)); // 싸우는 중에 온 동료
    for (const k of ['cd', 'lag', 'hurtT', 'skill'] as const) s[k] = Math.max(0, s[k] - DT);
    if (s.poison && standing(s)) { s.poison = Math.max(0, s.poison - DT); const hp = hpOf(w, p.id); setHp(w, p.id, Math.max(Math.min(1, hp), hp - VENOM * DT)); } // 독은 쓰러질 만큼 깎지 않는다
  }
  const up = () => team.filter((p) => standing(F.side[p.id]));
  if (!up().length && mad(w).length) { fall(w, team, mad(w)[0]); return true; } // 쓰러지지 않은 사람도 모두 입구로 물러나 있다

  for (const f of mad(w)) {
    f.cd -= DT;
    const t = target(w, f, up());
    if (!t) continue;
    if (dist(f, t) > 1.2 || !clear(g, f, t)) { chase(f, t, FOES[f.kind].speed * DT, g); continue; }
    f.dir = Math.atan2(t.x - f.x, t.z - f.z);
    if (f.cd > 0) continue;
    f.cd = FOES[f.kind].every;
    const n = Math.max(1, Math.round(FOES[f.kind].hit * (0.8 + rnd(w) * 0.4) * (F.guard || F.wall ? 0.5 : 1) * MOOD[w.plan.mood].taken));
    const s = F.side[t.id]!;
    setHp(w, t.id, hpOf(w, t.id) - n);
    if (FOES[f.kind].quirk === 'poison') s.poison = POISON;
    pop(w, t.x, t.z, `-${n}`, true);
    if (!has(w, t, 'easy') && !F.guard) { s.hurtT = 0.25; s.cd += 0.15; } // 느긋하면 맞아도 안 끊긴다
    if (hpOf(w, t.id) > 0) {
      const hp = hpOf(w, t.id) / maxHpOf(w, t.id);
      if (t.id !== 'me' && !w.pled && hp < 1 / 4) { w.pled = true; plead(w, t.id as Npc); continue; } // 동료가 처음 위험하면 작전대로
      if (hp < (w.plan.potion === 'use' ? 1 / 2 : 1 / 4)) sip(w, t.id); // 그 밖에는 남은 물약을 알아서 마신다
      continue;
    }
    s.down = true;
    if (F.hold === t.id) { bond(w, 'me', t.id, -8); log(w, `버티라고 했지만 ${J(nameOf(t.id), '이', '가')} 쓰러졌다.`, ['me', t.id], -1); note(w, 'hold', 'me', { b: t.id }); }
    else note(w, 'fell', t.id);
    Object.assign(t, { anim: 'lay', hold: null, say: '' });
    if (!up().length) { fall(w, team, f); return true; }
  }
  const mine = F.side.me!;
  if (standing(mine)) {
    if (has(w, m, 'timid') && w.hp < maxHp(w) / 2) { say(m, FLEE); retreat(w); return true; }
  }
  if (team.some((p) => standing(F.side[p.id]) && low(w, p.id, 'fight') && (p.id === 'me' || w.pled))) { if (standing(mine)) say(m, BACK); retreat(w); return true; } // 물러날 때 작전
  for (const p of team.slice(1)) {
    const s = F.side[p.id]!;
    if (standing(s) && has(w, p, 'timid') && hpOf(w, p.id) < maxHpOf(w, p.id) / 2) { s.out = true; say(p, RUN[p.id as Npc]); }
  }
  for (const p of team) { act(w, p, F.side[p.id]!, g); if (!w.fight) return true; }
  if (!mad(w).length) win(w, team);
  return true;
}
function act(w: World, m: Person, S: Side, g: Grid): void {
  const F = w.fight!;
  const run = (has(w, m, 'hot') ? 4.2 : 3) * DT;
  if (S.down) { m.anim = 'lay'; return; }
  if (S.out) { // 입구 쪽으로 물러나 지켜본다
    const [ex, ez] = exitOf(m.place);
    const to = { x: ex + 1.5, z: ez + 0.5 + (m.id.length % 3) - 1 };
    m.hold = null;
    m.anim = dist(m, to) > 0.2 ? 'run' : 'idle';
    toward(m, to, run, g);
    return;
  }
  m.hold = 'weapon';
  m.anim = S.hurtT ? 'hit' : 'idle';
  if (S.lag) return;
  const ward = m.id === 'me' && F.cover && w.people.find((p) => p.id === F.cover);
  if (ward && dist(m, ward) > 1.2) { chase(m, ward, run, g); m.anim = 'run'; return; } // 막아선 동료 곁으로 간다
  // 욕심이 많으면 싸우다가도 은화부터 줍는다. 괴물 발밑의 은화는 괴물을 치운 뒤에
  const coin = has(w, m, 'greedy') && w.drops.find((d) => !mad(w).some((f) => dist(f, d) < 1.5));
  if (coin) {
    if (m.say !== LOOT && m.id === 'me') say(m, LOOT, 1.5);
    chase(m, coin, run, g);
    m.anim = 'run';
    if (dist(m, coin) < 0.3) take(w, coin);
    return;
  }
  // 말이 없으면 처음 고른 적을 끝까지 친다. 아니면 가까운 적부터. 내가 고른 적이 먼저다
  const job = sheet(w, m.id).job;
  const foes = mad(w).sort((a, b) => dist(a, m) - dist(b, m));
  let f = S.pick || has(w, m, 'quiet') ? foes.find((q) => q.id === S.foe) : undefined;
  if (!f) { f = aimAt(w, m, foes, job); S.pick = false; }
  if (!f) return;
  S.foe = f.id;
  if (dist(f, m) > (far(job) ? 5 : 1.5) || !clear(g, m, f)) { chase(m, f, run, g); m.anim = 'run'; return; }
  m.dir = Math.atan2(f.x - m.x, f.z - m.z);
  if (!S.hurtT) m.anim = job === 'warrior' ? 'sword' : far(job) ? 'spell' : 'punch';
  if (S.cd) return;
  S.cd = EVERY * MOOD[w.plan.mood].every * (F.guard ? 2 : 1);
  const all = S.skill ? null : skill(w, m, f)?.filter((q) => clear(g, m, q)) ?? null; // 재주도 벽 너머로는 닿지 않는다
  if (all) { S.skill = SKILL; pop(w, m.x, m.z, TRICK[job], true); }
  for (const q of all ?? [f]) strike(w, m, q, all && job === 'rogue' ? 2 : 1);
  if (all && job === 'monk') { const d = dist(f, m) || 1; const to = { x: f.x + ((f.x - m.x) / d) * 9, z: f.z + ((f.z - m.z) / d) * 9 }; for (let i = 0; i < 5; i++) toward(f, to, 0.5, g); f.dir += Math.PI; f.cd += 0.8; } // 밀쳐내도 벽 너머로는 안 간다
}
// 노릴 상대 작전. foes는 가까운 차례. 약한 놈: 칠 수 있는 거리+2 안에서 체력이 가장 적은 놈, 센 놈: 가장 센 종류 가운데 가장 가까운 놈
function aimAt(w: World, m: Person, foes: Foe[], job: Job): Foe | undefined {
  if (w.plan.aim === 'strong') { const top = Math.max(...foes.map((q) => FOES[q.kind].hp)); return foes.find((q) => FOES[q.kind].hp === top); }
  const near = foes.filter((q) => dist(q, m) <= (far(job) ? 5 : 1.5) + 2);
  return near.length ? near.reduce((a, b) => (b.hp < a.hp ? b : a)) : foes[0];
}
// 직업 재주: 맞힐 괴물들을 돌려준다. 지금 쓸 데가 없으면 null
function skill(w: World, m: Person, f: Foe): Foe[] | null {
  const foes = mad(w);
  switch (sheet(w, m.id).job) {
    case 'warrior': w.fight!.wall = 4; return [f];
    case 'ranger': { // 노린 괴물 뒤로 한 줄
      const [a, b] = [Math.sin(m.dir), Math.cos(m.dir)];
      return foes.filter((q) => q === f || (Math.abs((q.x - m.x) * b - (q.z - m.z) * a) < 0.8 && (q.x - m.x) * a + (q.z - m.z) * b > 0));
    }
    case 'wizard': return foes.filter((q) => dist(q, f) < 2);
    case 'cleric': { // 가장 많이 다친 우리 편을 고친다
      const ratio = (p: Person) => hpOf(w, p.id) / maxHpOf(w, p.id);
      const q = crew(w).filter((p) => standing(w.fight!.side[p.id])).sort((a, b) => ratio(a) - ratio(b))[0];
      if (!q || ratio(q) > 0.7) return null;
      setHp(w, q.id, hpOf(w, q.id) + maxHpOf(w, q.id) * 0.3);
      return [];
    }
    default: return [f];
  }
}
function strike(w: World, m: Person, f: Foe, k: number): void {
  const job = sheet(w, m.id).job;
  const twice = rnd(w) < statOf(w, m.id, 'dex') * 0.02;
  const n = Math.round((2 + statOf(w, m.id, JOBS[job].stat) + lvOf(w, m.id) + edgeOf(w, m.id, 'weapon') * 2) * (0.8 + rnd(w) * 0.4) * (twice ? 2 : 1) * k);
  f.hp -= n;
  f.hitT = 0.3;
  pop(w, f.x, f.z, twice ? `${n}!` : String(n), false);
  if (far(job)) { w.shots.push({ x: m.x, z: m.z, tx: f.x, tz: f.z, job }); if (w.shots.length > 12) w.shots.shift(); }
  if (f.hp > 0) return;
  const [a, b] = FOES[f.kind].silver;
  w.drops.push({ x: f.x, z: f.z, n: a + Math.floor(rnd(w) * (b - a + 1)) });
  for (const [k, p] of FOES[f.kind].drops ?? []) {
    if (p < 1 && rnd(w) >= p) continue;
    w.mats[k] = (w.mats[k] ?? 0) + 1;
    w.haul[k] = (w.haul[k] ?? 0) + 1;
    pop(w, f.x, f.z, `+${MATS[k].name}`, true);
  }
  w.foes.splice(w.foes.indexOf(f), 1);
  w.slain.push(f.id);
  if (isCave(f.place) && f.kind === BOSS[depthOf(f.place)]) beat(w, depthOf(f.place));
  w.fight!.won.push(f.kind);
  w.orders = w.orders.filter((o) => o.k !== 'fight' || o.foe !== f.id);
}
// 층 주인을 이겼다. 그 층이 가장 깊이 열린 층이면 아래층이 열린다
function beat(w: World, d: number): void {
  w.deep.beat[d] = w.dawn;
  if (d === 2) did(w, 'boss');
  if (d !== w.deep.open || d >= CAVES.length) return;
  w.deep.open = d + 1;
  log(w, `던전 ${d + 1}층으로 내려가는 길이 열렸다.`, ['me'], 1);
}
// 자기 자리 둘레를 어슬렁거린다
function roam(w: World, f: Foe, g: Grid): void {
  f.hitT = 0;
  if ((f.cd -= DT) <= 0) { f.cd = 2 + rnd(w) * 4; f.to = { x: f.home.x + rnd(w) * 3 - 1.5, z: f.home.z + rnd(w) * 3 - 1.5 }; }
  toward(f, f.to, FOES[f.kind].speed * 0.5 * DT, g);
}
// ── 동료가 위험할 때(예전 저장의 물음과 작전) ──
export type Answer = 'cover' | 'potion' | 'hold';
export const ANSWERS: Record<Answer, string> = { cover: '내가 막아선다', potion: '물약을 준다', hold: '버티라고 한다' };
export const pleaWhy = (w: World, a: Answer): string | null => (a === 'potion' && !w.potion ? '물약이 없어요.' : null);
// 고른 대로 하고 시간을 다시 흐르게 한다. 고를 수 없으면 false
export function answer(w: World, a: Answer): boolean {
  const id = w.plea;
  if (!id || !w.fight || pleaWhy(w, a)) return false;
  reply(w, id, a);
  w.plea = null;
  return true;
}
// 동료가 처음 위험할 때 묻지 않고 작전대로: 물약을 바로 쓰고 물약이 있으면 건넨다, 아니면 앞에서 막기면 막아선다, 아니면 버티라고 한다
export function plead(w: World, id: Npc): void {
  reply(w, id, w.plan.potion === 'use' && w.potion ? 'potion' : w.plan.spot === 'front' ? 'cover' : 'hold');
}
function reply(w: World, id: Npc, a: Answer): void {
  const F = w.fight!;
  const m = w.people.find((p) => p.id === 'me')!;
  const n = nameOf(id);
  if (a === 'cover') {
    F.cover = id;
    bond(w, 'me', id, 8);
    say(m, '내 뒤로 와!');
    log(w, `${n} 앞을 막아섰다.`, ['me', id], 1);
    note(w, 'cover', 'me', { b: id });
  } else if (a === 'potion') {
    w.potion--;
    setHp(w, id, hpOf(w, id) + maxHpOf(w, id) / 2);
    say(m, '이거 마셔!');
    log(w, `${n}에게 물약을 건넸다.`, ['me', id], 1);
  } else {
    F.hold = id;
    say(m, '조금만 버텨!');
  }
}
// 동료가 다 나았는가. 낫는 때가 지나면 체력을 채운다
export function mend(w: World): void {
  for (const [id, o] of Object.entries(w.mates)) if (o.hurt && w.t >= o.hurt) Object.assign(o, { hurt: 0, hp: maxHpOf(w, id as Npc) });
}
// 경험치를 얻는다. 차면 레벨이 오른다
export function gain(w: World, xp: number): void {
  w.xp += xp;
  while (w.lv < LV_MAX && w.xp >= need(w.lv)) {
    w.xp -= need(w.lv++);
    w.hp = maxHp(w);
    log(w, `${w.lv}레벨이 됐다. 스탯을 하나 올릴 수 있다.`, ['me'], 1);
    w.note = `${w.lv}레벨이 됐어요! 내 정보에서 스탯을 올려 보세요.`;
  }
}
