import { expect, test } from 'vitest';
import { DRAFT, type Hero, type Job, type Trait } from '../data/hero';
import { START } from '../data/lines';
import { decode, encode } from '../save';
import { drink, guard, maxHp, raise, retreat, spare, spawn } from './fight';
import { choices, order, walkHere } from './orders';
import { alone, run } from './testkit';
import { createWorld, me, type World } from './world';

const hero = (traits: Trait[], more: Partial<Hero> = {}): Hero => ({ ...DRAFT, name: '나린', traits, ...more });
// 초원에서 괴물 하나만 두고 시작한다
function field(seed: number, traits: Trait[], keep = [0], more: Partial<Hero> = {}): World {
  const w = createWorld(seed, hero(traits, more));
  w.t = 600; // 첫날 아침 10시
  Object.assign(me(w)!, { place: 'meadow', x: 1.5, z: 10.5 });
  spawn(w);
  w.foes = w.foes.filter((f) => keep.includes(f.id));
  alone(w);
  return w;
}
const go = (w: World, sec = 60) => { for (let i = 0; i < sec * 2 && !w.fight; i++) run(w, 0.5); };
const finish = (w: World) => { for (let i = 0; i < 400 && w.fight; i++) run(w, 0.5); };

test('마을 어귀에서 초원으로 나가고 30분이 걸린다', () => {
  const w = createWorld(3, hero(['brave', 'kind']));
  w.t = 600;
  expect(order(w, { k: 'go', to: 'meadow' })).toBeNull();
  run(w, 3);
  expect(me(w)!.place).toBe('meadow');
  expect(w.t).toBeGreaterThan(630);
  expect(w.foes.length).toBeGreaterThan(3);
});
test('1레벨 혼자서도 괴물 한 마리는 열에 아홉 넘게 이기고 은화와 경험치를 얻는다', () => {
  let win = 0;
  for (let s = 1; s <= 20; s++) for (const id of [0, 2]) {
    const w = field(s, ['brave', 'kind'], [id]);
    const gold = w.gold;
    expect(order(w, { k: 'fight', foe: id })).toBeNull();
    go(w);
    expect(w.fight).not.toBeNull();
    finish(w);
    if (w.gold > gold && w.xp > 0 && !w.hurt) win++;
    expect(w.orders).toEqual([]);
  }
  expect(win).toBeGreaterThanOrEqual(36);
});
test('겁이 많으면 물러나고 용감하면 끝까지 싸운다', () => {
  const ran = (t: Trait) => {
    let n = 0;
    for (let s = 1; s <= 10; s++) {
      const w = field(s, [t, 'kind'], [5]); // 대왕슬라임
      order(w, { k: 'fight', foe: 5 });
      go(w);
      finish(w);
      if (w.foes.length && !w.hurt) n++;
    }
    return n;
  };
  expect(ran('timid')).toBeGreaterThanOrEqual(8);
  expect(ran('brave')).toBe(0);
});
test('쓰러지면 집에서 눈을 뜨고, 번 은화 절반을 잃고, 다음 날 저녁까지 초원에 못 간다', () => {
  const w = field(1, ['brave', 'kind'], [5]);
  Object.assign(w, { gold: 50, trip: 20, hp: 1 });
  order(w, { k: 'fight', foe: 5 });
  go(w);
  finish(w);
  expect([me(w)!.place, w.gold, w.day]).toEqual(['home', 40, 1]);
  expect(w.hp).toBeGreaterThan(0);
  expect(w.hurt).toBe(1440 + 18 * 60);
  expect(order(w, { k: 'go', to: 'meadow' })).toBe('다친 데가 나을 때까지는 쉬어야 해요.');
  w.t = w.hurt;
  run(w, 0.1);
  expect(w.hurt).toBe(0);
});
test('후퇴하면 잃는 것 없이 입구로 돌아간다', () => {
  const w = field(2, ['brave', 'kind'], [5]);
  order(w, { k: 'fight', foe: 5 });
  go(w);
  expect(walkHere(w, 3, 10)).toBe('싸우는 중이에요. 물러나려면 후퇴를 누르세요.');
  const gold = w.gold;
  retreat(w);
  run(w, 12);
  expect([w.fight, w.gold, me(w)!.place]).toEqual([null, gold, 'meadow']);
  expect(me(w)!.x).toBeLessThan(2);
});
test('지키면 덜 다친다', () => {
  const lost = (g: boolean) => {
    let n = 0;
    for (let s = 1; s <= 10; s++) {
      const w = field(s, ['brave', 'kind'], [5]);
      order(w, { k: 'fight', foe: 5 });
      go(w);
      if (g) { guard(w); expect(guard(w)).toBe(false); }
      run(w, 8);
      n += maxHp(w) - w.hp;
    }
    return n;
  };
  expect(lost(true)).toBeLessThan(lost(false) * 0.7);
});
test('싸움이 끝나면 시켜 둔 일을 이어서 한다', () => {
  const w = field(4, ['brave', 'kind']);
  const f = w.foes[0];
  order(w, { k: 'walk', place: 'meadow', x: Math.floor(f.x), z: Math.floor(f.z) });
  order(w, { k: 'go', to: 'village' });
  go(w);
  finish(w);
  run(w, 25);
  expect(me(w)!.place).toBe('village');
});
test('레벨이 오르면 스탯을 하나 올릴 수 있고, 저장해도 남는다', () => {
  const w = field(5, ['brave', 'kind']);
  w.xp = 99; // 다음 레벨까지 하나 모자란다
  order(w, { k: 'fight', foe: 0 });
  go(w);
  finish(w);
  expect([w.lv, spare(w), w.hp]).toEqual([2, 1, maxHp(w)]);
  const hp = maxHp(w);
  raise(w, 'vit');
  expect([spare(w), maxHp(w)]).toEqual([0, hp + 5]);
  raise(w, 'vit');
  expect(maxHp(w)).toBe(hp + 5); // 남은 점수가 없다
  const b = decode(encode(w))!;
  expect([b.lv, b.xp, b.hp, b.up, b.slain]).toEqual([w.lv, w.xp, w.hp, w.up, w.slain]);
  expect(b.foes.some((f) => f.id === 0)).toBe(false); // 잡은 괴물은 다음 날 아침에 돌아온다
});
test('싸우기가 생기기 전의 저장도 열린다', () => {
  const d = JSON.parse(encode(createWorld(1, hero(['brave', 'kind']))));
  for (const k of ['hp', 'lv', 'xp', 'hurt', 'up', 'slain', 'dawn', 'trip', 'gear', 'potion']) delete d[k];
  const w = decode(JSON.stringify(d))!;
  expect([w.lv, w.xp, w.hp]).toEqual([1, 0, maxHp(w)]);
});
test('괴물은 아침 8시에 돌아온다', () => {
  const w = createWorld(1, hero(['brave', 'kind']));
  w.foes = w.foes.filter((f) => f.id !== 5);
  w.slain = [5];
  while (w.day < 2 || w.t % 1440 < 490) run(w, 1);
  expect([w.foes.some((f) => f.id === 5), w.slain]).toEqual([true, []]); // 던전 층은 날마다 바뀌어 괴물 수가 다르다
});
test('싸울 때 하는 말도 열네 자를 넘지 않는다', () => {
  for (const s of Object.values(START).flat()) expect([...s].length, s).toBeLessThanOrEqual(14);
});

test('시장에서 물약과 장비를 사면 세지고, 저장해도 남는다', () => {
  const w = createWorld(1, hero(['brave', 'kind']));
  w.t = 600;
  w.gold = 230;
  const f = w.furn.find((q) => q.kind === 'stall')!;
  const texts = () => choices(w, { f }).map((c) => c.text).filter((t) => !t.includes(' 옷 사기')); // 옷은 gear.test.ts에서 본다
  expect(texts()).toEqual(['구경하기', '물약 사기 · 15닢', '새 무기 사기 · 60닢', '새 갑옷 사기 · 60닢']);
  const hp = maxHp(w);
  for (const item of ['potion', 'weapon', 'armor'] as const) expect(order(w, { k: 'buy', f: f.id, item })).toBeNull();
  for (let i = 0; i < 60 && w.orders.length; i++) run(w, 1);
  expect([w.gold, w.potion, w.gear, maxHp(w)]).toEqual([95, 1, { weapon: 1, armor: 1 }, hp + 8]);
  expect(texts()).toContain('최고급 무기 사기 · 150닢');
  expect(order(w, { k: 'buy', f: f.id, item: 'weapon' })).toBe('은화가 모자라요.');
  w.potion = 3;
  expect(order(w, { k: 'buy', f: f.id, item: 'potion' })).toBe('물약은 세 병까지 들 수 있어요.');
  const b = decode(encode(w))!;
  expect([b.gear, b.potion, b.hp]).toEqual([w.gear, w.potion, w.hp]);
});
test('물약은 체력을 절반 채운다', () => {
  const w = field(1, ['brave', 'kind']);
  Object.assign(w, { potion: 1, hp: 5 });
  expect(drink(w)).toBe(true);
  expect([w.potion, w.hp]).toEqual([0, 5 + maxHp(w) / 2]);
  expect(drink(w)).toBe(false);
});
test('내가 위험하면 남은 물약을 알아서 마신다', () => {
  const w = field(2, ['brave', 'kind'], [0]);
  w.potion = 1;
  w.hp = Math.floor(maxHp(w) / 4) + 2;
  const f = w.foes[0];
  Object.assign(me(w)!, { x: f.x + 0.8, z: f.z });
  for (let i = 0; i < 200 && w.potion; i++) run(w, 0.1);
  expect(w.potion).toBe(0);
  expect(w.hp).toBeGreaterThan(maxHp(w) / 2);
});
test('물약이 없으면 마시지 않고 그대로 싸운다', () => {
  const w = field(2, ['brave', 'kind'], [0]);
  w.hp = Math.floor(maxHp(w) / 4) + 2;
  const f = w.foes[0];
  Object.assign(me(w)!, { x: f.x + 0.8, z: f.z });
  expect(() => run(w, 6)).not.toThrow();
  expect(w.potion).toBe(0);
});
test('직업마다 재주를 한 번은 쓰고, 혼자서도 이긴다', () => {
  const NAME: Record<Job, string> = { warrior: '막아서기', monk: '밀쳐내기', ranger: '꿰뚫기', rogue: '뒤치기', wizard: '불덩이', cleric: '치유' };
  for (const job of Object.keys(NAME) as Job[]) {
    const w = field(3, ['brave', 'kind'], [0, 1], { job });
    const seen = new Set<string>();
    if (job === 'cleric') w.hp = 25;
    order(w, { k: 'fight', foe: 0 });
    go(w);
    for (let i = 0; i < 600 && w.fight; i++) { run(w, 0.1); for (const p of w.pops) seen.add(p.text); }
    expect([...seen], job).toContain(NAME[job]);
    expect(w.hurt, job).toBe(0);
  }
});
test('불덩이는 둘레의 괴물까지 맞힌다', () => {
  const w = field(3, ['brave', 'kind'], [0, 1], { job: 'wizard' });
  order(w, { k: 'fight', foe: 0 });
  go(w);
  Object.assign(w.foes[1], { x: w.foes[0].x + 0.5, z: w.foes[0].z, mad: true });
  for (let i = 0; i < 60 && !w.pops.some((p) => p.text === '불덩이'); i++) run(w, 0.1);
  expect(w.pops.some((p) => p.text === '불덩이')).toBe(true);
  expect(w.foes.every((f) => f.hp < 30)).toBe(true);
});
test('욕심이 많으면 싸우다가도 은화를 먼저 줍는다', () => {
  const w = field(3, ['greedy', 'hot'], [5]);
  order(w, { k: 'fight', foe: 5 });
  go(w);
  const gold = w.gold;
  w.drops.push({ x: me(w)!.x, z: me(w)!.z + 3, n: 5 });
  run(w, 3);
  expect([w.gold, !!w.fight]).toEqual([gold + 5, true]);
});
test('스스로 나선 싸움에서는 용감하지 않으면 많이 다치기 전에 물러난다', () => {
  for (let s = 1; s <= 5; s++) {
    const near = (t: Trait[]) => { const w = field(s, t, [5]); Object.assign(me(w)!, { x: 22, z: 6 }); go(w); expect(w.fight).not.toBeNull(); finish(w); return w; };
    const quiet = near(['quiet', 'kind']);
    expect([quiet.hurt, quiet.foes.length], `시드 ${s}`).toEqual([0, 1]);
    expect(quiet.log[0].text).toContain('물러났다');
    expect(near(['brave', 'kind']).hurt, `시드 ${s}`).toBeGreaterThan(0);
  }
});

// ── 벽 너머 ──
import { clear } from './fight';
import { floorOf } from './floor';
import { grid } from './world';
// 오늘 1층에서 4칸 안인데 바위에 가린 두 바닥 칸
function hidden(w: World): [[number, number], [number, number]] {
  const g = grid(w, 'cave1');
  const open = (x: number, z: number) => !g.blocked[z * g.w + x];
  for (let z = 0; z < g.h; z++) for (let x = 2; x < g.w - 2; x++) for (let b = 0; b < g.h; b++) for (let a = x + 2; a < Math.min(g.w, x + 4); a++)
    if (open(x, z) && open(a, b) && Math.hypot(a - x, b - z) < 4 && !clear(g, { x: x + 0.5, z: z + 0.5 }, { x: a + 0.5, z: b + 0.5 })) return [[x, z], [a, b]];
  throw Error('없다');
}
function behind(seed: number, job: Job): World {
  const w = createWorld(seed, hero(['brave', 'kind'], { job }));
  w.t = 1440 + 600;
  w.day = 2;
  const [[x, z], [a, b]] = hidden(w);
  Object.assign(me(w)!, { place: 'cave1', x: x + 0.5, z: z + 0.5, steps: [] });
  spawn(w);
  const f = w.foes.find((q) => q.place === 'cave1' && q.kind === 'skeleton')!;
  Object.assign(f, { x: a + 0.5, z: b + 0.5, home: { x: a + 0.5, z: b + 0.5 }, to: { x: a + 0.5, z: b + 0.5 } });
  w.foes = [f];
  alone(w);
  return w;
}
test('벽 너머 괴물은 덤비지 않고, 시켜서 싸우면 마법사도 벽 너머로 치지 않고 돌아가서 친다', () => {
  for (const seed of [1, 2, 3]) {
    const w = behind(seed, 'wizard');
    const f = w.foes[0];
    const g = grid(w, 'cave1');
    run(w, 1);
    expect(f.mad, `시드 ${seed}`).toBe(false);
    expect(order(w, { k: 'fight', foe: f.id })).toBeNull();
    let hp = f.hp;
    for (let i = 0; i < 1200 && w.foes.length && w.fight !== undefined; i++) {
      run(w, 0.1);
      if (f.hp < hp) expect(clear(g, me(w)!, f), `시드 ${seed}`).toBe(true);
      hp = f.hp;
      if (!w.foes.includes(f)) break;
    }
    expect(w.foes.includes(f), `시드 ${seed}`).toBe(false); // 돌아가서 잡았다
  }
});
test('층마다 이어진 조각이 다르다(괴물 자리도 층이 정한다)', () => {
  const w = createWorld(1, hero(['brave', 'kind']));
  expect(floorOf(w, 'cave1').pieces.length).toBeGreaterThanOrEqual(3);
});
