import { expect, test } from 'vitest';
import { DRAFT, type Hero } from '../data/hero';
import { FOES } from '../data/foes';
import { MATS, type Mat } from '../data/mats';
import { spawn } from './fight';
import { order } from './orders';
import { haulText, wrap } from './tale';
import { alone, beside, run } from './testkit';
import { createWorld, me, type World } from './world';

const hero: Hero = { ...DRAFT, name: '나린', traits: ['brave', 'kind'] };
// 그 장소에 나 혼자, 남길 괴물만 체력 1로 둔다. keep: 괴물 번호, 또는 그날 그 층에서 고를 괴물
function at(seed: number, place: 'meadow' | 'cave1' | 'cave2', keep: number[] | ((w: World) => number[])): World {
  const w = createWorld(seed, hero);
  w.t = 600;
  w.ev.next = 1e8;
  spawn(w);
  if (typeof keep === 'function') keep = keep(w);
  const first = w.foes.find((f) => f.id === (keep as number[])[0])!;
  Object.assign(me(w)!, { place, ...beside(w, first) });
  w.foes = w.foes.filter((f) => (keep as number[]).includes(f.id));
  for (const f of w.foes) f.hp = 1;
  alone(w);
  return w;
}
// 그날 그 층의 괴물 번호(종류로 고른다)
const ids = (place: 'cave1' | 'cave2', kind: string, n = 1) => (w: World) => w.foes.filter((f) => f.place === place && f.kind === kind).slice(0, n).map((f) => f.id);
const bones = ids('cave1', 'skeleton');
const dragon = ids('cave2', 'dragon');
// 남은 괴물을 모두 쓰러뜨린다
function clear(w: World): void {
  for (let n = 0; n < 20 && w.foes.length; n++) {
    order(w, { k: 'fight', foe: w.foes[0].id });
    for (let i = 0; i < 600 && (w.fight || w.orders.length); i++) run(w, 0.1);
  }
}

test('해골은 절반쯤, 용은 늘 재료를 떨어뜨린다', () => {
  let scrap = 0;
  for (let s = 1; s <= 200; s++) {
    const w = at(s, 'cave1', bones);
    clear(w);
    expect(w.foes.length).toBe(0);
    scrap += w.mats.scrap ?? 0;
  }
  expect(scrap).toBeGreaterThan(70);
  expect(scrap).toBeLessThan(130);
  const w = at(1, 'cave2', dragon);
  clear(w);
  expect(w.mats.scale).toBe(1);
});
test('같은 날 잡은 해골은 다시 안 나와 쇠붙이는 잡은 해골 수까지다', () => {
  const w = at(3, 'cave1', ids('cave1', 'skeleton', 4));
  const slain = w.foes.map((f) => f.id);
  clear(w);
  spawn(w);
  expect(w.foes.filter((f) => slain.includes(f.id))).toEqual([]);
  expect(w.mats.scrap ?? 0).toBeLessThanOrEqual(slain.length);
});
test('나오면 챙긴 재료를 한 줄로 적는다', () => {
  expect(haulText({ scrap: 3, scale: 1 })).toBe('낡은 쇠붙이 3개와 용 비늘 1장');
  expect(haulText({ scrap: 2 })).toBe('낡은 쇠붙이 2개');
  expect(haulText({})).toBe('');
  const w = at(1, 'cave2', dragon);
  clear(w);
  wrap(w);
  expect(w.log[0].text).toBe(w.trip ? `은화 ${w.trip}닢을 벌고 용 비늘 1장을 챙겼다.` : '용 비늘 1장을 챙겼다.'); // 은화와 재료는 한 줄
  const v = at(5, 'cave1', bones);
  v.haul = { scrap: 2 };
  clear(v);
  v.haul = { scrap: 2 };
  wrap(v);
  expect(v.log[0].text).toBe(v.trip ? `은화 ${v.trip}닢을 벌고 낡은 쇠붙이 2개를 챙겼다.` : '낡은 쇠붙이 2개를 챙겼다.');
});
test('모두 쓰러져도 재료는 그대로다', () => {
  const w = at(2, 'cave2', dragon);
  w.foes[0].hp = FOES.dragon.hp;
  w.mats = { scrap: 5 };
  order(w, { k: 'fight', foe: w.foes[0].id });
  for (let i = 0; i < 6000 && me(w)!.place === 'cave2'; i++) run(w, 0.1);
  expect(me(w)!.place).toBe('home');
  expect(w.mats.scrap).toBe(5);
});
test('규칙은 재료 이름을 모른다: 표를 바꿔도 돈다', () => {
  const table = MATS as Record<string, { name: string; unit: string }>;
  const before = FOES.bat.drops;
  table.gem = { name: '푸른 보석', unit: '개' };
  FOES.bat.drops = [['gem' as Mat, 1]];
  try {
    const w = at(1, 'meadow', [2]);
    clear(w);
    expect((w.mats as Record<string, number>).gem).toBe(1);
    expect(haulText(w.haul)).toBe('푸른 보석 1개');
  } finally {
    delete table.gem;
    FOES.bat.drops = before;
  }
});
