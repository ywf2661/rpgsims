// 던전: 괴물이 장소마다 살고, 장소 사이를 걸어서 오간다
import { expect, test } from 'vitest';
import type { Npc } from '../data/folk';
import { DRAFT, type Hero, type Trait } from '../data/hero';
import type { Mood, Plan } from '../data/plan';
import { PLACES } from '../data/places';
import { step, travel } from './act';
import { decode, encode } from '../save';
import { choose, options, type Choice } from './den';
import { maxHp, maxHpOf, retreat, spawn } from './fight';
import { order } from './orders';
import { alone, beside, run } from './testkit';
import { chestOf } from './floor';
import { createWorld, grid, me, type World } from './world';

const hero = (traits: Trait[], more: Partial<Hero> = {}): Hero => ({ ...DRAFT, name: '나린', traits, ...more });
// 둘째 날 아침 10시, 나와 동료가 place의 (x, z)에 서 있다
function at(seed: number, place: 'meadow' | 'cave1' | 'cave2', x: number, z: number, mates: Npc[] = [], traits: Trait[] = ['brave', 'kind'], more: Partial<Hero> = {}): World {
  const w = createWorld(seed, hero(traits, more));
  w.t = 1440 + 600;
  w.day = 2;
  w.party = mates;
  for (const [i, p] of w.people.entries()) {
    if (p.id !== 'me' && !mates.includes(p.id as Npc)) continue;
    Object.assign(p, { place, x: x + (i % 2) * 0.3, z: z + (i % 3) * 0.5, hidden: '', steps: [], food: 90, sleep: 90 });
  }
  w.dawn = 1;
  spawn(w);
  alone(w);
  return w;
}
const finish = (w: World) => { for (let i = 0; i < 1200 && w.fight; i++) run(w, 0.5); };
// 오늘 1층의 첫 괴물(주인 말고) 곁에 나와 동료를 세운다
function byFoe(seed: number, mates: Npc[] = []): World {
  const w = at(seed, 'cave1', 1, 6, mates);
  const f = w.foes.find((q) => q.place === 'cave1')!;
  for (const p of w.people) if (p.place === 'cave1') Object.assign(p, beside(w, f, 2));
  return w;
}

test('던전 2층에서 마을까지 걸어서 돌아간다', () => {
  const w = at(1, 'cave2', 1, 7);
  const m = me(w)!;
  expect(travel(w, m, 'village')).toBe(true);
  const seen: string[] = [];
  for (let i = 0; i < 4000 && m.steps.length; i++) { step(m, 0.3); if (seen.at(-1) !== m.place) seen.push(m.place); }
  expect(seen).toEqual(['cave2', 'cave1', 'meadow', 'village']);
});
test('모든 길이 서로 이어지고 벽에 막힌 칸이 없다', () => {
  const w = createWorld(1);
  for (const id of ['cave1', 'cave2'] as const) {
    const P = PLACES[id];
    for (const e of P.exits) expect(PLACES[e.to].exits.some((x) => x.to === id && x.cell.join() === e.arrive.join()), `${id}→${e.to}`).toBe(true);
    const g = grid(w, id);
    for (const e of P.exits) expect(g.blocked[e.cell[1] * g.w + e.cell[0]]).toBe(0);
  }
});
test('괴물은 제 장소에서만 덤빈다', () => {
  const w = byFoe(2);
  for (let i = 0; i < 80 && !w.fight; i++) run(w, 0.1);
  expect(w.fight).not.toBeNull();
  const mad = w.foes.filter((f) => f.mad);
  expect(mad.length).toBeGreaterThan(0);
  expect(mad.every((f) => f.place === 'cave1')).toBe(true);
});
test('던전에 있는 동안은 아침 8시가 지나도 괴물이 되살아나지 않는다', () => {
  const w = at(3, 'cave1', 1, 9);
  const id = w.foes.find((f) => f.place === 'cave1')!.id;
  w.slain = [id];
  w.foes = w.foes.filter((f) => f.id !== id);
  w.t = 1440 * 2 + 470; // 셋째 날 7시 50분
  w.day = 3;
  Object.assign(me(w)!, { x: 1.5, z: 9.5, steps: [{ k: 'stay', anim: 'idle', dur: 999 }] });
  w.foes = w.foes.filter((f) => f.place !== 'cave1'); // 싸우지 않게
  run(w, 30);
  expect(w.slain).toContain(id);
});
test('괴물도 사람도 벽을 뚫고 가지 않는다', () => {
  const w = byFoe(4, ['dorga']);
  const g = grid(w, 'cave1');
  const bad: string[] = [];
  for (let i = 0; i < 1200; i++) {
    run(w, 0.1);
    for (const o of [...w.foes.filter((f) => f.place === 'cave1'), ...w.people.filter((p) => p.place === 'cave1' && !p.hidden)]) {
      const [x, z] = [Math.floor(o.x), Math.floor(o.z)];
      if (g.blocked[z * g.w + x]) bad.push(`${x},${z}`);
    }
  }
  expect(bad).toEqual([]);
});
test('후퇴하면 이 층의 들어온 길로 물러난다', () => {
  const w = byFoe(5);
  run(w, 8);
  expect(w.fight).not.toBeNull();
  retreat(w);
  for (let i = 0; i < 300 && me(w)!.x >= 2; i++) run(w, 0.1); // 층이 넓어 입구까지 몇 초 걸린다
  expect([w.fight, me(w)!.place]).toEqual([null, 'cave1']);
  expect(me(w)!.x).toBeLessThan(2);
});
// 용 앞에 서서 싸운다
function dragon(seed: number, mates: Npc[], lv: number): World {
  const w = at(seed, 'cave2', 1, 6, mates, ['brave', 'kind'], { stats: { str: 6, dex: 6, wis: 6, vit: 6, cha: 3 } });
  const boss = w.foes.find((f) => f.kind === 'dragon')!;
  for (const p of w.people) if (p.place === 'cave2') Object.assign(p, { x: boss.x - 3, z: boss.z }); // 주인 자리는 늘 문 줄이라 왼쪽 세 칸은 바닥
  w.lv = lv;
  w.hp = 20 + 6 * 5 + lv * 4;
  for (const id of mates) { w.mates[id] = { lv, xp: 0, hp: 0, hurt: 0 }; w.mates[id]!.hp = maxHpOf(w, id); }
  w.ask = null;
  w.seen = ['lair'];
  w.foes = w.foes.filter((f) => f.kind === 'dragon');
  order(w, { k: 'fight', foe: w.foes[0].id });
  for (let i = 0; i < 120 && !w.fight; i++) run(w, 0.5);
  w.pled = true; // 동료가 위험해도 묻지 않는다
  finish(w);
  return w;
}
test('1레벨 혼자서는 용을 못 이기고, 3레벨 셋이면 자주 이긴다', () => {
  const pairs: Npc[][] = [['dorga', 'rowen'], ['miren', 'azel'], ['dorga', 'sera']];
  const won = (mates: Npc[], lv: number, n: number) => { let k = 0; for (let s = 1; s <= n; s++) if (!dragon(s, mates, lv).foes.some((f) => f.kind === 'dragon')) k++; return k; };
  expect(won([], 1, 10)).toBe(0);
  const [low, high] = [1, 3].map((lv) => pairs.reduce((n, m) => n + won(m, lv, 6), 0));
  expect(low).toBeLessThanOrEqual(6); // 18번 가운데. 괴물 번호가 바뀌어 첫 공격 박자가 달라졌다(5단계에서 용을 다시 맞춘다)
  expect(high).toBeGreaterThanOrEqual(10);
  expect(high).toBeLessThanOrEqual(17); // 5단계에서 용을 다시 맞춘다
}, 30000);
test('던전에서 다 쓰러지면 집에서 깨고 이번에 번 은화의 절반을 잃는다', () => {
  const w = byFoe(6);
  w.trip = 40;
  w.gold = 100;
  run(w, 8);
  w.hp = 1;
  finish(w);
  expect([me(w)!.place, w.gold]).toEqual(['home', 80]);
});
test('초원에서 던전 1층으로 가도 이번에 번 은화는 그대로 센다', () => {
  const w = at(7, 'meadow', 26, 10);
  w.foes = [];
  w.trip = 25;
  order(w, { k: 'go', to: 'cave1' });
  run(w, 5);
  expect([me(w)!.place, w.trip]).toEqual(['cave1', 25]);
});

// ── 상자 앞, 주인의 방 앞: 묻지 않고 작전대로 ──
// 상자 바로 옆에 선다. 1층 괴물은 다 치웠다. 연 데까지 돌린다
function chest(seed: number, dex = 3, mood: Mood = 'normal'): World {
  const w = at(seed, 'cave1', 1, 6, [], ['brave', 'kind'], { stats: { ...DRAFT.stats, dex } });
  const [sx, sz] = chestOf(w)!.stand;
  Object.assign(me(w)!, { x: sx + 0.5, z: sz + 0.5 });
  w.plan.mood = mood;
  w.foes = w.foes.filter((f) => f.place !== 'cave1');
  w.gold = 0;
  for (let i = 0; i < 100 && w.loot !== w.dawn; i++) run(w, 0.1);
  return w;
}
test('상자 곁에 가면 묻지 않고 연다', () => {
  const w = chest(1);
  expect([w.ask, w.loot]).toEqual([null, w.dawn]);
  expect(w.gold).toBeGreaterThanOrEqual(35);
});
test('조심이면 살펴서 열어 함정에 안 걸린다', () => {
  for (let s = 1; s <= 10; s++) {
    const w = chest(s, 3, 'careful');
    expect(w.hp, `${s}`).toBe(maxHp(w));
    expect(w.log.find((l) => l.text.includes('상자'))!.text).toMatch(/^한참 살펴보고 상자를 열었다\. 은화 \d+닢(과 물약 한 병)?을 찾았다\.$/);
  }
});
test('몰아치기면 바로 열고, 민첩이 낮을수록 함정에 자주 걸린다', () => {
  const traps = (dex: number) => { let n = 0; for (let s = 1; s <= 40; s++) if (chest(s, dex, 'rush').log.some((l) => l.text.startsWith('상자를 바로 열다가 함정'))) n++; return n; };
  const [clumsy, deft] = [traps(3), traps(8)];
  expect(clumsy).toBeGreaterThan(deft + 6);
  expect(deft).toBeGreaterThan(0);
});
test('보통이면 함정 걱정이 적을 때(민첩 8)만 바로 연다', () => {
  expect(chest(1, 8).log.some((l) => l.text.startsWith('한참 살펴보고'))).toBe(false);
  expect(chest(1, 3).log.some((l) => l.text.startsWith('한참 살펴보고'))).toBe(true);
});
// 1층 끝에서 주인의 방으로 들어간다
function lair(seed: number, hp: number, back: Plan['back'] = 'low'): World {
  const w = at(seed, 'cave1', 29, 7, ['dorga']); // 주인 방의 문 줄, 계단 가까이
  w.plan.back = back;
  w.foes = w.foes.filter((f) => f.place !== 'cave1');
  w.hp = hp;
  w.mates.dorga = { lv: 1, xp: 0, hp: maxHpOf(w, 'dorga'), hurt: 0 };
  order(w, { k: 'go', to: 'cave2' });
  for (let i = 0; i < 100 && !w.seen.includes('lair'); i++) run(w, 0.1);
  return w;
}
test('주인의 방에 들어설 때 많이 다친 사람이 있으면 한 시간 쉬고 들어간다', () => {
  const w = lair(3, 8); // 많이 다치면: 2분의 1 아래
  expect([w.ask, me(w)!.place]).toEqual([null, 'cave2']);
  expect(w.hp).toBeGreaterThan(8);
  expect(w.log.map((l) => l.text)).toContain('주인의 방 앞에서 한 시간 쉬었다.');
  const fine = lair(3, maxHp(lair(3, 1)));
  expect(fine.log.map((l) => l.text)).not.toContain('주인의 방 앞에서 한 시간 쉬었다.');
  const rested = (back: Plan['back']) => lair(3, 15, back).log.some((l) => l.text === '주인의 방 앞에서 한 시간 쉬었다.'); // 체력 10분의 4쯤
  expect([rested('half'), rested('never')]).toEqual([true, false]);
});
test('쉬고도 기준 아래면 들어가지 않고 1층으로 돌아간다', () => {
  const w = lair(3, 1, 'half');
  run(w, 3);
  expect([w.ask, me(w)!.place, w.fight]).toEqual([null, 'cave1', null]);
  expect(w.log.map((l) => l.text)).toContain('주인의 방 앞에서 돌아섰다.');
});
test('상자를 연 날과 던전에 있는 것은 저장된다', () => {
  const w = chest(4);
  const b = decode(encode(w))!;
  expect([b.loot, me(b)!.place]).toEqual([w.loot, 'cave1']);
  const d = JSON.parse(encode(w));
  delete d.loot;
  expect(decode(JSON.stringify(d))!.loot).not.toBe(w.dawn);
});
test('놔두면 동료와 함께일 때 던전에도 가고, 혼자서는 안 간다', () => {
  const visits = (mates: Npc[]) => {
    let n = 0;
    for (let s = 1; s <= 8; s++) { // 판마다 0~4번으로 들쭉날쭉해서 여덟 판을 합쳐 본다
      const w = createWorld(s, hero(['brave', 'hot']));
      w.lv = 3;
      w.party = mates;
      if (!mates.length) w.plan.mood = 'careful'; // 보통이면 마주친 일행과 함께 싸우다 그 일행과 들어가기도 한다
      for (const id of mates) w.mates[id] = { lv: 3, xp: 0, hp: 60, hurt: 0 };
      const m = me(w)!;
      let was = '';
      while (w.day <= 4) {
        run(w, 0.1);
        if (w.plea) w.plea = null;
        if (w.ask) choose(w, w.ask === 'event' ? (Object.keys(options(w))[0] as Choice) : ({ chest: 'careful', lair: 'go', share: 'even', quarrel: 'calm', meet: 'greet', build: 'inn', errand: 'wave', thief: 'hush', welcome: 'warm' } as const)[w.ask]);
        if (m.place === 'cave1' && was !== 'cave1') n++;
        was = m.place;
      }
    }
    return n;
  };
  expect(visits([])).toBe(0);
  expect(visits(['dorga', 'rowen'])).toBeGreaterThanOrEqual(6);
}, 60000);

// ── 나들이에서 돌아오면 일지를 묶는다 ──
test('나들이에서 돌아오면 싸울 때마다 적은 줄을 몇 줄로 묶는다', () => {
  const w = at(8, 'meadow', 2, 10, [], ['brave', 'kind'], { stats: { ...DRAFT.stats, str: 8, vit: 8 } });
  w.hp = 200;
  w.foes = w.foes.filter((f) => [0, 1, 2].includes(f.id)); // 슬라임 둘, 박쥐 하나
  for (const id of [0, 1, 2]) { order(w, { k: 'fight', foe: id }); for (let i = 0; i < 400 && w.foes.some((f) => f.id === id); i++) run(w, 0.5); }
  expect(w.log.filter((l) => l.text.includes('물리치고')).length).toBeGreaterThanOrEqual(2);
  const trip = w.trip;
  order(w, { k: 'go', to: 'village' });
  for (let i = 0; i < 600 && me(w)!.place !== 'village'; i++) run(w, 0.5);
  const texts = w.log.map((l) => l.text);
  expect(texts.filter((t) => t.includes('물리치고'))).toEqual([]);
  expect(texts).toContain('초원에서 슬라임 두 마리와 박쥐 한 마리를 물리쳤다.');
  expect(texts).toContain(`모두 합쳐 은화 ${trip}닢을 벌었다.`);
});
test('쓰러져 실려 와도 잡은 것은 묶어 적는다', () => {
  const w = at(1, 'cave1', 4, 12);
  w.foes = w.foes.filter((f) => f.place === 'cave1');
  w.hp = 400;
  run(w, 2);
  for (let i = 0; i < 400 && !w.log.some((l) => l.text.includes('물리치고')); i++) run(w, 0.5);
  w.hp = maxHp(w);
  for (let i = 0; i < 400 && !w.fight; i++) run(w, 0.5); // 다음 싸움에서 쓰러진다
  w.hp = 1;
  for (const f of w.foes) f.hp = 999;
  for (let i = 0; i < 400 && me(w)!.place !== 'home'; i++) run(w, 0.5);
  expect(w.hurt).toBeGreaterThan(0);
  const texts = w.log.map((l) => l.text);
  expect(texts.filter((t) => t.includes('물리치고'))).toEqual([]);
  expect(texts.some((t) => /^던전에서 .+ 물리쳤다\.$/.test(t))).toBe(true);
  expect(texts.some((t) => t.startsWith('모두 합쳐'))).toBe(false);
});
test('말 많은 내가 초원에서 싸워도 다른 곳의 괴물은 끌려오지 않는다', () => {
  const w = at(1, 'meadow', 12, 7, [], ['talky', 'easy']);
  const dragon = w.foes.find((f) => f.kind === 'dragon')!;
  const slime = w.foes.find((f) => f.place === 'meadow')!;
  Object.assign(slime, { x: 13.5, z: 7.5 });
  for (let i = 0; i < 50 && !w.fight; i++) run(w, 0.1);
  expect(w.fight).not.toBeNull();
  expect(w.foes.filter((f) => f.mad && f.place !== 'meadow')).toEqual([]);
  expect(dragon.mad).toBe(false);
});
