// 깊어지는 층: 3~5층, 변종과 버릇, 주인을 이기면 열리는 층, 사흘 뒤 다시 나오는 주인
import { expect, test } from 'vitest';
import type { Npc } from '../data/folk';
import { FOES, type FoeKind } from '../data/foes';
import { DRAFT, type Hero } from '../data/hero';
import { MATS } from '../data/mats';
import { PLACES } from '../data/places';
import { decode, encode } from '../save';
import { travel } from './act';
import { chestSilver, open as openChest } from './den';
import { brawl, retreat, spawn } from './fight';
import { CAVES, caveId, chestOf, depthOf, floorOf, type Cave } from './floor';
import { atlas, order } from './orders';
import { alone, run } from './testkit';
import { createWorld, hpOf, maxHpOf, me, setHp, shut, type World } from './world';

const hero = (more: Partial<Hero> = {}): Hero => ({ ...DRAFT, name: '나린', traits: ['brave', 'kind'], ...more });
function inCave(place: Cave, mates: Npc[] = [], lv = 5): World {
  const w = createWorld(3, hero());
  Object.assign(w, { t: 1440 + 600, day: 2, dawn: 1, party: mates, lv });
  w.hp = maxHpOf(w, 'me');
  for (const id of mates) w.mates[id] = { lv, xp: 0, hp: 0, hurt: 0 };
  for (const id of mates) setHp(w, id, maxHpOf(w, id));
  for (const p of w.people) if (p.id === 'me' || mates.includes(p.id as Npc)) Object.assign(p, { place, x: 1.5, z: 6.5, hidden: '', steps: [], food: 90, sleep: 90 });
  w.deep.open = 5;
  spawn(w);
  alone(w);
  return w;
}

test('던전은 다섯 층이고 위아래로 이어진다', () => {
  expect(CAVES).toEqual(['cave1', 'cave2', 'cave3', 'cave4', 'cave5']);
  for (const [i, c] of CAVES.entries()) {
    const to = PLACES[c].exits.map((e) => e.to);
    expect(to[0]).toBe(i ? CAVES[i - 1] : 'meadow'); // 첫 길이 들어온 길
    if (i < 4) expect(to).toContain(CAVES[i + 1]);
  }
});
test('층마다 괴물과 주인은 7절의 표대로', () => {
  const MOB: Record<number, FoeKind[]> = { 3: ['moss', 'venom', 'skeleton'], 4: ['dark', 'venom', 'moss'], 5: ['dark', 'blaze', 'fire'] };
  const BOSS: Record<number, FoeKind> = { 3: 'mossKing', 4: 'knight', 5: 'red' };
  for (const d of [3, 4, 5]) {
    const seen = new Set<FoeKind>();
    for (let root = 1; root <= 10; root++) for (let dawn = 0; dawn < 5; dawn++) {
      const f = floorOf({ root, dawn }, CAVES[d - 1]);
      for (const [k] of f.foes.slice(0, -1)) seen.add(k);
      expect(f.foes.at(-1)![0]).toBe(BOSS[d]);
    }
    expect([...seen].sort()).toEqual([...MOB[d]].sort());
  }
  for (const k of ['moss', 'venom', 'dark', 'mossKing', 'knight', 'blaze', 'fire', 'red'] as FoeKind[]) expect(FOES[k].name).toBeTruthy();
  expect(FOES.venom.quirk).toBe('poison');
  expect(FOES.dark.quirk).toBe('grudge');
  expect([MATS.moss.name, MATS.ember.name]).toEqual(['이끼 덩이', '불씨 비늘']);
});
test('처음에는 1·2층만 열려 있고, 2층 주인을 이기면 3층이 열리며 일지에 적는다', () => {
  const w = createWorld(3, hero());
  expect(w.deep.open).toBe(2);
  expect(shut(w, 'cave2')).toBe(false);
  expect(shut(w, 'cave3')).toBe(true);
  const v = inCave('cave2');
  v.deep.open = 2;
  const boss = v.foes.find((f) => f.place === 'cave2' && f.kind === 'dragon')!;
  v.foes = v.foes.filter((f) => f === boss);
  Object.assign(me(v)!, { x: boss.x - 1, z: boss.z });
  boss.hp = 1;
  for (let i = 0; i < 400 && v.foes.length; i++) run(v, 0.1);
  expect(v.deep.open).toBe(3);
  expect(v.deep.beat[2]).toBe(v.dawn);
  expect(v.log.some((l) => l.text === '던전 3층으로 내려가는 길이 열렸다.')).toBe(true);
});
test('열리지 않은 층으로는 시킨 일도 길찾기도 못 간다', () => {
  const w = inCave('cave2');
  w.deep.open = 2;
  w.been.push('cave3');
  expect(order(w, { k: 'go', to: 'cave3' })).not.toBeNull();
  expect(travel(w, me(w)!, 'cave3')).toBe(false);
  expect(atlas(w).some((a) => a.to === 'cave3')).toBe(false); // 지도에는 열린 층만
  w.deep.open = 3;
  expect(atlas(w).find((a) => a.to === 'cave3')!.why).toBe('걸어서만 갈 수 있어요.');
});
test('주인은 이긴 날부터 사흘 뒤 아침에 다시 나온다', () => {
  const w = inCave('cave3');
  const boss = () => w.foes.some((f) => f.place === 'cave3' && f.kind === 'mossKing');
  w.deep.beat[3] = 1;
  for (const [dawn, there] of [[1, false], [2, false], [3, false], [4, true]] as const) {
    w.dawn = dawn;
    w.slain = [];
    spawn(w);
    expect(boss(), `dawn ${dawn}`).toBe(there);
  }
});
test('상자는 층마다 있고 깊을수록 은화가 많다(1층 35~50, 5층 90~120)', () => {
  expect(chestSilver(1)).toEqual([35, 50]);
  expect(chestSilver(5)).toEqual([90, 120]);
  for (let d = 2; d <= 5; d++) expect(chestSilver(d)[0]).toBeGreaterThan(chestSilver(d - 1)[0]);
  const w = inCave('cave4');
  const c = chestOf(w, 'cave4')!;
  Object.assign(me(w)!, { x: c.stand[0] + 0.5, z: c.stand[1] + 0.5 });
  const gold = w.gold;
  openChest(w, me(w)!, true);
  expect(w.gold - gold).toBeGreaterThanOrEqual(chestSilver(4)[0]);
  expect(w.deep.loot[4]).toBe(w.dawn);
});
test('예전 저장은 1·2층이 열린 것으로 읽고, 연 상자 날을 잊지 않는다', () => {
  const w = createWorld(3, hero());
  w.loot = 0;
  const d = JSON.parse(encode(w));
  delete d.deep;
  const v = decode(JSON.stringify(d))!;
  expect(v.deep.open).toBe(2);
  expect(v.loot).toBe(0);
  w.deep = { open: 4, beat: { 2: 0, 3: 1 }, loot: { 3: 1 } };
  expect(decode(encode(w))!.deep).toEqual(w.deep);
  const bad = JSON.parse(encode(w));
  bad.deep.open = 9;
  expect(decode(JSON.stringify(bad))).toBeNull();
});
test('놔두면 층을 다 치운 뒤 열린 다음 층으로, 층 레벨이 되면 내려간다', () => {
  const w = inCave('cave3', ['dorga', 'rowen']);
  w.foes = w.foes.filter((f) => f.place !== 'cave3');
  w.deep.loot[3] = w.dawn; // 상자도 열었다
  run(w, 40);
  expect(w.trod).toContain('cave4');
  const v = inCave('cave3', ['dorga', 'rowen'], 4); // 4층은 5레벨부터
  v.foes = v.foes.filter((f) => f.place !== 'cave3');
  v.deep.loot[3] = v.dawn;
  run(v, 40);
  expect(v.trod).not.toContain('cave4');
});
test('독 박쥐에게 맞으면 몇 초 동안 조금씩 체력이 준다(1 아래로는 안 간다)', () => {
  const w = inCave('cave3');
  w.foes = [];
  w.foes.push({ id: caveId('cave3', 0), kind: 'venom', place: 'cave3', x: 2.5, z: 6.5, hp: 999, dir: 0, home: { x: 2.5, z: 6.5 }, to: { x: 2.5, z: 6.5 }, cd: 0, hitT: 0, mad: false });
  w.plan.back = 'never';
  for (let i = 0; i < 60 && !w.fight?.side.me?.poison; i++) run(w, 0.1);
  expect(w.fight?.side.me?.poison).toBeGreaterThan(0);
  w.foes[0].cd = 99; // 더 치지 않는다
  const hp = w.hp;
  run(w, 2);
  expect(w.hp).toBeLessThan(hp);
  setHp(w, 'me', 1.2);
  run(w, 3);
  expect(w.hp).toBeGreaterThanOrEqual(1);
});
test('검은 해골은 물러난 뒤 쉬는 동안에도 한 번 더 덤빈다', () => {
  const mk = (kind: FoeKind) => {
    const w = inCave('cave4');
    w.foes = [{ id: caveId('cave4', 0), kind, place: 'cave4', x: 3.5, z: 6.5, hp: 999, dir: 0, home: { x: 3.5, z: 6.5 }, to: { x: 3.5, z: 6.5 }, cd: 5, hitT: 0, mad: false }];
    run(w, 0.5);
    retreat(w);
    me(w)!.steps = [];
    Object.assign(me(w)!, { x: 2.5, z: 6.5 });
    w.foes[0].mad = false;
    brawl(w, me(w)!);
    return !!w.fight;
  };
  expect(mk('dark')).toBe(true);
  expect(mk('skeleton')).toBe(false);
});
test('모든 던전 괴물 번호는 저장 검사(0~99) 안이다', () => {
  for (const c of CAVES) expect(caveId(c, 15)).toBeLessThanOrEqual(99);
  expect(depthOf('cave5')).toBe(5);
  expect(hpOf).toBeTruthy();
});
test('잡은 괴물 없이 싸움이 끝나면 일지에 빈 줄을 적지 않는다', () => {
  const w = inCave('cave4');
  w.foes = [{ id: caveId('cave4', 0), kind: 'dark', place: 'cave4', x: 3.5, z: 6.5, hp: 999, dir: 0, home: { x: 3.5, z: 6.5 }, to: { x: 3.5, z: 6.5 }, cd: 5, hitT: 0, mad: false }];
  run(w, 0.5);
  expect(w.fight).not.toBeNull();
  w.foes[0].mad = false;
  w.calm = 99;
  w.foes[0].grudge = true;
  run(w, 0.2);
  expect(w.fight).toBeNull();
  expect(w.log.some((l) => l.text.startsWith('을(를)') || l.text.includes('물리치고 은화 0닢'))).toBe(false);
});
