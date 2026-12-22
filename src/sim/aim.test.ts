// 나의 작은 바람(설계 4절, 10절의 1번)
import { expect, test } from 'vitest';
import { AIMS, HERE, LEFT, PAY, type AimK, type Group } from '../data/aims';
import { ALL } from '../data/folk';
import { DRAFT, type Goal, type Trait } from '../data/hero';
import { decode, encode } from '../save';
import { newAims, aimTick, aimWhy, cellText, did, drop, leftOf, orderOf, pursue, wantText, type Aim } from './aim';
import { alone, settled, watch } from './testkit';
import { createWorld, me, pk, type World } from './world';

const DAY = 1440;
const at = (day: number, h: number) => (day - 1) * DAY + h * 60;
function world(seed = 1, traits: Trait[] = ['timid', 'easy'], goal: Goal = 'master', day = 3): World {
  const w = createWorld(seed, { ...DRAFT, name: '나린', traits, goal });
  Object.assign(w, { t: at(day, 9), day, gold: 100 });
  for (const p of w.people) Object.assign(p, { food: 100, sleep: 100, social: 100 });
  w.ev.next = 1e8;
  w.aims = newAims();
  return settled(alone(w));
}
// 그날 아침의 바람(아침마다 칸을 비우고 다시 채운다)
function morning(w: World, day: number): Aim[] {
  Object.assign(w, { t: at(day, 9), day });
  w.aims.cells = [null, null, null];
  w.aims.day = 0;
  aimTick(w);
  return w.aims.cells.filter((a): a is Aim => !!a);
}
const g = (a: Aim) => AIMS[a.k].g;

test('아침에 빈 칸 셋이 찬다. 같은 바람이 없고 싸움은 하나까지, 갈래는 되도록 겹치지 않는다', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const w = world(seed);
    for (let day = 3; day < 13; day++) {
      const a = morning(w, day);
      expect(a.length).toBe(3);
      expect(new Set(a.map((x) => `${x.k}:${x.to}`)).size).toBe(3);
      expect(a.filter((x) => g(x) === 'fight').length).toBeLessThanOrEqual(1);
      expect(new Set(a.map(g)).size).toBe(3); // 다섯 갈래가 늘 고를 만큼 있다
    }
  }
});
test('성격과 목표: 말이 많은 거상은 사람, 말이 없는 부자는 밭과 집이 가장 많다. 던전마스터도 싸움은 하나까지', () => {
  const tally = (traits: Trait[], goal: Goal) => {
    const n: Record<Group, number> = { farm: 0, folk: 0, home: 0, town: 0, fight: 0 };
    for (let seed = 1; seed <= 20; seed++) {
      const w = world(seed, traits, goal);
      for (let day = 3; day < 17; day++) {
        const a = morning(w, day);
        expect(a.filter((x) => g(x) === 'fight').length).toBeLessThanOrEqual(1);
        for (const x of a) n[g(x)]++;
      }
    }
    return n;
  };
  const top = (n: Record<Group, number>) => Object.entries(n).sort((a, b) => b[1] - a[1])[0][0];
  expect(top(tally(['talky', 'kind'], 'trader'))).toBe('folk');
  const rich = tally(['quiet', 'greedy'], 'rich');
  expect(top(rich)).toBe('farm');
  expect(rich.home).toBeGreaterThan(rich.folk); // 갈래는 날마다 셋이 겹치지 않아서 밭과 집 다음으로 다른 갈래가 하나 낀다
  tally(['brave', 'hot'], 'master');
});
test('같은 판, 같은 날이면 같은 바람이다. rnd를 부르지 않는다', () => {
  const [a, b] = [world(4), world(4)];
  const seed = a.seed;
  expect(morning(a, 5)).toEqual(morning(b, 5));
  expect(a.seed).toBe(seed);
});
test('이루면 은화와 일지, 칸이 빈다. 두 시간 뒤 다시 차고 하루 여섯까지', () => {
  const w = world(2);
  morning(w, 3);
  w.aims.cells[0] = { k: 'train', day: 3 };
  const gold = w.gold;
  did(w, 'train');
  expect(w.gold).toBe(gold + 8);
  expect(w.log[0].text).toBe('바라던 대로 훈련장에서 땀을 흘렸다.');
  expect(w.note).toBe('바람을 이뤘어요! 은화 8닢');
  expect(w.aims.cells[0]).toBeNull();
  w.t += 119; aimTick(w);
  expect(w.aims.cells[0]).toBeNull();
  w.t += 2; aimTick(w);
  expect(w.aims.cells[0]).not.toBeNull();
  for (let i = 0; i < 10; i++) { drop(w, 0); w.t += 121; aimTick(w); }
  expect(w.aims.n).toBe(6);
  expect(w.aims.cells[0]).toBeNull();
});
test('작은 바람은 이틀째가 지나면, 큰 바람은 사흘째가 지나면 아침에 사라진다', () => {
  const w = world(3);
  morning(w, 3);
  w.aims.cells = [{ k: 'train', day: 3 }, { k: 'king', day: 3 }, null];
  expect(leftOf(w, w.aims.cells[0]!)).toBe(LEFT[1]);
  expect(leftOf(w, w.aims.cells[1]!)).toBe(LEFT[2]);
  const next = (day: number) => { Object.assign(w, { t: at(day, 9), day }); aimTick(w); return w.aims.cells.map((a) => a && `${a.k}:${a.day}`); };
  expect(next(4)).toContain('train:3');
  expect(next(5)).not.toContain('train:3');
  expect(w.aims.cells.map((a) => a?.k)).toContain('king');
  expect(next(6)).not.toContain('king:3');
});
test('친구 되기, 화해, 동료 구하기는 그렇게 되는 틱에 이룬다', () => {
  const w = world(5);
  morning(w, 3);
  const [a, b] = [ALL[0], ALL[1]];
  w.rel[pk('me', a)] = 20; w.rel[pk('me', b)] = -20;
  w.aims.cells = [{ k: 'friend', to: a, day: 3 }, { k: 'mend', to: b, day: 3 }, { k: 'mate', day: 3 }];
  aimTick(w);
  expect(w.aims.cells.every(Boolean)).toBe(true);
  w.rel[pk('me', a)] = 25; aimTick(w);
  expect(w.aims.cells[0]).toBeNull();
  w.rel[pk('me', b)] = -11; aimTick(w);
  expect(w.aims.cells[1]).toBeNull();
  w.party = [ALL[2]]; aimTick(w);
  expect(w.aims.cells[2]).toBeNull();
  expect(w.log.slice(0, 3).every((l) => l.text.startsWith('바라던 대로'))).toBe(true);
});
test('하러 가기: 막힌 바람은 까닭을 돌려주고, 되면 시킨 일 줄에 넣는다', () => {
  const w = world(6);
  morning(w, 3);
  w.gold = 0;
  const id = ALL.find((n) => w.people.find((p) => p.id === n && !p.hidden))!;
  w.aims.cells = [{ k: 'sow', to: 'pumpkin', day: 3 }, { k: 'train', day: 3 }, { k: 'item', day: 3 }];
  me(w)!.place = 'farm';
  expect(pursue(w, 0)).toBe('은화가 모자라요.');
  me(w)!.place = 'village';
  expect(pursue(w, 1)).toBeNull();
  expect(w.orders.map((o) => o.k)).toEqual(['use']);
  w.orders = [];
  expect(orderOf(w, w.aims.cells[2]!)).toEqual([{ k: 'go', to: 'home' }]);
  me(w)!.place = 'home';
  expect(aimWhy(w, w.aims.cells[2]!)).toBe(HERE.item);
  w.aims.cells[0] = { k: 'talk', to: id, day: 3 };
  expect(orderOf(w, w.aims.cells[0]).at(-1)).toEqual({ k: 'talk', to: id });
});
test('글: 모든 이름으로 칸 글은 10자 안, 메뉴 글은 「싶다.」, 일지 글은 「바라던 대로 …다.」', () => {
  const tos: Record<string, (string | undefined)[]> = { sow: ['carrot', 'wheat', 'pumpkin'] };
  for (const k of Object.keys(AIMS) as AimK[]) {
    const who = tos[k] ?? (['talk', 'meal', 'gift', 'friend', 'mend'].includes(k) ? ALL : [undefined]);
    for (const to of who) {
      const a = { k, to, day: 1 } as Aim;
      expect(cellText(a).length, cellText(a)).toBeLessThanOrEqual(10);
      expect(wantText(a)).toMatch(/싶다\.$/);
      w0.aims.cells[0] = a;
      const gold = w0.gold;
      did(w0, k, to as never);
      expect(w0.gold).toBeGreaterThan(gold);
      expect(w0.log[0].text).toMatch(/^바라던 대로 .*다\.$/);
    }
  }
});
const w0 = world(7);
test('저장: 바람이 없는 예전 저장이 열리고, 바람 셋을 저장하고 읽으면 같다. 표에 없는 바람과 떠난 사람의 바람은 버린다', () => {
  const w = world(8);
  morning(w, 3);
  const back = decode(encode(w))!;
  expect(back.aims).toEqual(w.aims);
  const raw = JSON.parse(encode(w));
  delete raw.aims;
  const old = decode(JSON.stringify(raw))!;
  expect(old.aims.cells).toEqual([null, null, null]);
  expect(old.aims.day).toBe(old.day); // 다음 아침에 찬다
  raw.aims = { ...w.aims, cells: [{ k: 'fly', day: 3 }, { k: 'talk', to: ALL[0], day: 3 }, { k: 'train', day: 3 }] };
  raw.gone = { [ALL[0]]: { day: 2, why: 'call' } };
  const odd = decode(JSON.stringify(raw));
  if (odd) expect(odd.aims.cells).toEqual([null, null, { k: 'train', day: 3 }]);
});
// 아무것도 시키지 않고 산다. 이룬 바람을 센다(놔두면 접지 않으니 done이 는 만큼이 이룬 것이다). 바람을 좇다 멈추는 일이 없는지도 본다
function idle(w: World, to: number): string[] {
  const won: string[] = [];
  let [day, n] = [w.aims.day, 0];
  const { stuck, low } = watch(w, to - 1, 'me', () => {
    const s = w.aims;
    if (s.day !== day) [day, n] = [s.day, 0];
    won.push(...s.done.slice(n));
    n = s.done.length;
  });
  expect(stuck).toBeLessThan(60);
  expect(low).toBeLessThan(0.05);
  return won;
}
test('놔두면 하루에 1.5~4개를 이룬다. 손으로만 바람은 놔둬서 이뤄지지 않는다', () => {
  const won: string[] = [];
  for (let seed = 1; seed <= 10; seed++) won.push(...idle(world(seed, seed % 2 ? ['brave', 'easy'] : ['kind', 'talky'], seed % 3 ? 'master' : 'trader', 2), 9));
  // 2층 주인은 놔두면 좇지 않지만, 동료와 붙어 다니는 일행이 스스로 던전에 내려가 잡으면 이뤄진다
  expect(won.filter((k) => AIMS[k.split(':')[0] as AimK].hand && !k.startsWith('boss'))).toEqual([]);
  expect(won.length / 70).toBeGreaterThanOrEqual(1.5);
  expect(won.length / 70).toBeLessThanOrEqual(4);
  expect(won.reduce((n, k) => n + PAY[AIMS[k.split(':')[0] as AimK].size], 0) / 70).toBeLessThanOrEqual(40); // 놔두면 하루 30~40닢쯤까지
}, 600_000);
