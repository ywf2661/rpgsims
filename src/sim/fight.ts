// 싸움: 괴물이 다가오면 알아서 싸운다. 지키기와 후퇴만 내가 정한다
import { FOES, type FoeKind } from '../data/foes';
import { JOBS, type Job, type Stat } from '../data/hero';
import { BACK, FLEE, LOOT, START } from '../data/lines';
import { PLACES } from '../data/places';
import { stop, walkTo } from './act';
import { DT, J, has, log, maxHp, pick, rnd, say, stat, type Foe, type Person, type World } from './world';
export { maxHp, spawn } from './world';

const SEE = 4.5; // 이 안에 들어오면 덤빈다(칸)
const EVERY = 1.2; // 내가 치는 사이(초)
const GUARD = 10;
const COOL = 20; // 지키기를 다시 쓰기까지
const CALM = 14; // 후퇴한 뒤 괴물이 안 쫓아오는 동안
const SKILL = 10; // 재주를 다시 쓰기까지
const TRICK: Record<Job, string> = { warrior: '막아서기', monk: '밀쳐내기', ranger: '꿰뚫기', rogue: '뒤치기', wizard: '불덩이', cleric: '치유' };
const LV_MAX = 5;
const COUNT = ['한', '두', '세', '네', '다섯', '여섯'];

export const need = (lv: number) => lv * 60; // 다음 레벨까지
// 아직 안 올린 스탯 점수
export const spare = (w: World) => w.lv - 1 - Object.values(w.up).reduce((a, b) => a + b, 0);
export function raise(w: World, k: Stat): void { if (spare(w) > 0) w.up[k] = (w.up[k] ?? 0) + 1; }
export function guard(w: World): boolean {
  if (!w.fight || w.fight.cool > 0) return false;
  Object.assign(w.fight, { guard: GUARD, cool: COOL });
  return true;
}
// 물약 한 병이 체력을 절반 채운다
export function drink(w: World): boolean {
  if (!w.potion || w.hp >= maxHp(w)) return false;
  w.potion--;
  w.hp = Math.min(maxHp(w), w.hp + maxHp(w) / 2);
  return true;
}
const mad = (w: World) => w.foes.filter((f) => f.mad);
const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const pop = (w: World, x: number, z: number, text: string, mine: boolean) => { w.pops.push({ x, z, text, mine }); if (w.pops.length > 12) w.pops.shift(); };

function begin(w: World, m: Person): void {
  stop(w, m);
  w.busy = false; // 하던 일은 줄에 남아서 싸움이 끝나면 이어서 한다
  w.fight = { foe: null, pick: false, own: !w.orders.length, cd: 0.3, lag: has(w, m, 'easy') ? 1 : 0, guard: 0, cool: 0, hurtT: 0, skill: 1, wall: 0, won: [], got: 0 };
  say(m, pick(w, START[pick(w, w.hero!.traits)]));
  if (has(w, m, 'talky')) for (const f of w.foes) if (dist(f, m) < SEE + 3) f.mad = true; // 말을 걸어 끌어온다
}
function leave(w: World, m: Person): void {
  w.fight = null;
  for (const f of w.foes) f.mad = false;
  Object.assign(m, { anim: 'idle', hold: null });
}
function take(w: World, d: World['drops'][number]): void {
  w.drops.splice(w.drops.indexOf(d), 1);
  w.gold += d.n;
  w.trip += d.n;
  if (w.fight) w.fight.got += d.n;
  pop(w, d.x, d.z, `+${d.n}닢`, true);
}
export function retreat(w: World): void {
  const m = w.people.find((p) => p.id === 'me')!;
  if (!w.fight) return;
  for (const d of [...w.drops]) take(w, d);
  const got = w.fight.got;
  leave(w, m);
  w.calm = CALM;
  w.orders = [];
  walkTo(w, m, PLACES.meadow.exits[0].cell);
  log(w, got ? `은화 ${got}닢만 챙기고 싸움에서 물러났다.` : '싸움에서 물러났다.', ['me'], 0);
}
// 슬라임 두 마리와 박쥐 한 마리
function listed(won: FoeKind[]): string {
  if (won.length === 1) return FOES[won[0]].name;
  const a = [...new Set(won)].map((k) => `${FOES[k].name} ${COUNT[won.filter((q) => q === k).length - 1]} 마리`);
  return a.length === 2 ? `${J(a[0], '과', '와')} ${a[1]}` : a.join(', ');
}
function win(w: World, m: Person): void {
  for (const d of [...w.drops]) take(w, d);
  const { won, got } = w.fight!;
  leave(w, m);
  log(w, `${J(listed(won), '을', '를')} 물리치고 은화 ${got}닢을 주웠다.`, ['me'], 1);
  w.xp += won.reduce((n, k) => n + FOES[k].xp, 0);
  while (w.lv < LV_MAX && w.xp >= need(w.lv)) {
    w.xp -= need(w.lv++);
    w.hp = maxHp(w);
    log(w, `${w.lv}레벨이 됐다. 스탯을 하나 올릴 수 있다.`, ['me'], 1);
    w.note = `${w.lv}레벨이 됐어요! 내 정보에서 스탯을 올려 보세요.`;
  }
}
// 쓰러지면 내 집에서 눈을 뜬다. 죽지 않는다
function fall(w: World, m: Person, f: Foe): void {
  const lost = Math.floor(w.trip / 2);
  leave(w, m);
  w.drops = [];
  w.orders = [];
  w.gold -= Math.min(w.gold, lost);
  w.trip = 0;
  w.hurt = w.day * 1440 + 18 * 60;
  w.hp = Math.ceil(maxHp(w) / 4);
  Object.assign(m, { place: 'home', x: 2.5, z: 2.5, say: '' });
  log(w, `${FOES[f.kind].name}에게 맞고 쓰러졌다. 눈을 떠 보니 집이었다.${lost ? ` 은화 ${lost}닢이 없어졌다.` : ''}`, ['me'], -1);
  w.note = '쓰러져서 집으로 실려 왔어요. 내일 저녁이면 다 나아요.';
}

function toward(p: { x: number; z: number; dir: number }, to: { x: number; z: number }, d: number): void {
  const n = dist(p, to);
  if (n < 0.01) return;
  p.dir = Math.atan2(to.x - p.x, to.z - p.z);
  const k = Math.min(1, d / n);
  p.x += (to.x - p.x) * k;
  p.z += (to.z - p.z) * k;
}
// 한 틱. 내가 싸우는 중이면 true
export function brawl(w: World, m: Person): boolean {
  if (m.place !== 'meadow') return false;
  w.calm = Math.max(0, w.calm - DT);
  if (!w.calm) for (const f of w.foes) if (!f.mad && dist(f, m) < SEE) { f.mad = true; if (!w.fight) begin(w, m); }
  for (const f of w.foes) if (!f.mad) roam(w, f);
  if (!w.fight) return false;
  const F = w.fight;
  for (const k of ['cd', 'lag', 'guard', 'cool', 'hurtT', 'skill', 'wall'] as const) F[k] = Math.max(0, F[k] - DT);

  for (const f of mad(w)) {
    f.cd -= DT;
    if (dist(f, m) > 1.2) { toward(f, m, FOES[f.kind].speed * DT); continue; }
    f.dir = Math.atan2(m.x - f.x, m.z - f.z);
    if (f.cd > 0) continue;
    f.cd = FOES[f.kind].every;
    const n = Math.max(1, Math.round(FOES[f.kind].hit * (0.8 + rnd(w) * 0.4) * (F.guard || F.wall ? 0.5 : 1)));
    w.hp -= n;
    pop(w, m.x, m.z, `-${n}`, true);
    if (!has(w, m, 'easy') && !F.guard) { F.hurtT = 0.25; F.cd += 0.15; } // 느긋하면 맞아도 안 끊긴다
    if (w.hp <= 0) { fall(w, m, f); return true; }
  }
  if (has(w, m, 'timid') && w.hp < maxHp(w) / 2) { say(m, FLEE); retreat(w); return true; }
  if (F.own && !has(w, m, 'brave') && w.hp < maxHp(w) / 4) { say(m, BACK); retreat(w); return true; } // 시키지 않은 싸움에서는 알아서 몸을 사린다
  act(w, m);
  return true;
}
function act(w: World, m: Person): void {
  const F = w.fight!;
  m.hold = 'weapon';
  m.anim = F.hurtT ? 'hit' : 'idle';
  if (F.lag) return;
  const run = (has(w, m, 'hot') ? 4.2 : 3) * DT;
  // 욕심이 많으면 싸우다가도 은화부터 줍는다
  const coin = has(w, m, 'greedy') && w.drops[0];
  if (coin) {
    if (m.say !== LOOT) say(m, LOOT, 1.5);
    toward(m, coin, run);
    m.anim = 'run';
    if (dist(m, coin) < 0.3) take(w, coin);
    return;
  }
  // 말이 없으면 처음 고른 적을 끝까지 친다. 아니면 가까운 적부터. 내가 고른 적이 먼저다
  const foes = mad(w).sort((a, b) => dist(a, m) - dist(b, m));
  let f = F.pick || has(w, m, 'quiet') ? foes.find((q) => q.id === F.foe) : undefined;
  if (!f) { f = foes[0]; F.pick = false; }
  if (!f) return;
  F.foe = f.id;
  const job = w.hero!.job;
  const far = job === 'ranger' || job === 'wizard' || job === 'cleric';
  if (dist(f, m) > (far ? 5 : 1.5)) { toward(m, f, run); m.anim = 'run'; return; }
  m.dir = Math.atan2(f.x - m.x, f.z - m.z);
  if (!F.hurtT) m.anim = job === 'warrior' ? 'sword' : far ? 'spell' : 'punch';
  if (F.cd) return;
  F.cd = EVERY * (F.guard ? 2 : 1);
  const all = F.skill ? null : skill(w, m, f);
  if (all) { F.skill = SKILL; pop(w, m.x, m.z, TRICK[job], true); }
  for (const q of all ?? [f]) strike(w, m, q, all && job === 'rogue' ? 2 : 1);
  if (all && job === 'monk') { const d = dist(f, m) || 1; f.x = keep(f.x + ((f.x - m.x) / d) * 2.5, 'w'); f.z = keep(f.z + ((f.z - m.z) / d) * 2.5, 'h'); f.cd += 0.8; }
  if (!mad(w).length) win(w, m);
}
const keep = (v: number, k: 'w' | 'h') => Math.max(0.5, Math.min(PLACES.meadow[k] - 0.5, v));
// 직업 재주: 맞힐 괴물들을 돌려준다. 지금 쓸 데가 없으면 null
function skill(w: World, m: Person, f: Foe): Foe[] | null {
  const foes = mad(w);
  switch (w.hero!.job) {
    case 'warrior': w.fight!.wall = 4; return [f];
    case 'ranger': { // 노린 괴물 뒤로 한 줄
      const [a, b] = [Math.sin(m.dir), Math.cos(m.dir)];
      return foes.filter((q) => q === f || (Math.abs((q.x - m.x) * b - (q.z - m.z) * a) < 0.8 && (q.x - m.x) * a + (q.z - m.z) * b > 0));
    }
    case 'wizard': return foes.filter((q) => dist(q, f) < 2);
    case 'cleric':
      if (w.hp > maxHp(w) * 0.7) return null;
      w.hp = Math.min(maxHp(w), w.hp + maxHp(w) * 0.3);
      return [];
    default: return [f];
  }
}
function strike(w: World, m: Person, f: Foe, k: number): void {
  const job = w.hero!.job;
  const twice = rnd(w) < stat(w, 'dex') * 0.02;
  const n = Math.round((2 + stat(w, JOBS[job].stat) + w.lv + w.gear.weapon * 2) * (0.8 + rnd(w) * 0.4) * (twice ? 2 : 1) * k);
  f.hp -= n;
  f.hitT = 0.3;
  pop(w, f.x, f.z, twice ? `${n}!` : String(n), false);
  if (job === 'ranger' || job === 'wizard' || job === 'cleric') { w.shots.push({ x: m.x, z: m.z, tx: f.x, tz: f.z }); if (w.shots.length > 12) w.shots.shift(); }
  if (f.hp > 0) return;
  const [a, b] = FOES[f.kind].silver;
  w.drops.push({ x: f.x, z: f.z, n: a + Math.floor(rnd(w) * (b - a + 1)) });
  w.foes.splice(w.foes.indexOf(f), 1);
  w.slain.push(f.id);
  w.fight!.won.push(f.kind);
  w.orders = w.orders.filter((o) => o.k !== 'fight' || o.foe !== f.id);
}
// 자기 자리 둘레를 어슬렁거린다
function roam(w: World, f: Foe): void {
  f.hitT = 0;
  if ((f.cd -= DT) <= 0) { f.cd = 2 + rnd(w) * 4; f.to = { x: f.home.x + rnd(w) * 3 - 1.5, z: f.home.z + rnd(w) * 3 - 1.5 }; }
  toward(f, f.to, FOES[f.kind].speed * 0.5 * DT);
}
