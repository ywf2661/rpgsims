import { expect, test } from 'vitest';
import { DRAFT, type Hero } from '../data/hero';
import { FOES } from '../data/foes';
import { MATS, type Mat } from '../data/mats';
import { spawn } from './fight';
import { order } from './orders';
import { haulText, wrap } from './tale';
import { alone, run } from './testkit';
import { createWorld, me, type World } from './world';

const hero: Hero = { ...DRAFT, name: '나린', traits: ['brave', 'kind'] };
// 그 장소에 나 혼자, 남길 괴물만 체력 1로 둔다
function at(seed: number, place: 'meadow' | 'cave1' | 'cave2', keep: number[]): World {
  const w = createWorld(seed, hero);
  w.t = 600;
  w.ev.next = 1e8;
  spawn(w);
  const first = w.foes.find((f) => f.id === keep[0])!;
  Object.assign(me(w)!, { place, x: first.x + 1, z: first.z });
  w.foes = w.foes.filter((f) => keep.includes(f.id));
  for (const f of w.foes) f.hp = 1;
  alone(w);
  return w;
}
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
    const w = at(s, 'cave1', [6]);
    clear(w);
    expect(w.foes.length).toBe(0);
    scrap += w.mats.scrap ?? 0;
  }
  expect(scrap).toBeGreaterThan(70);
  expect(scrap).toBeLessThan(130);
  const w = at(1, 'cave2', [12]);
  clear(w);
  expect(w.mats.scale).toBe(1);
});
test('같은 날 같은 해골은 다시 안 나와 하루 쇠붙이는 4개까지다', () => {
  const w = at(3, 'cave1', [6, 7, 8, 10]);
  clear(w);
  spawn(w);
  expect(w.foes.filter((f) => f.kind === 'skeleton')).toEqual([]);
  expect(w.mats.scrap ?? 0).toBeLessThanOrEqual(4);
});
test('나오면 챙긴 재료를 한 줄로 적는다', () => {
  expect(haulText({ scrap: 3, scale: 1 })).toBe('낡은 쇠붙이 3개와 용 비늘 1장');
  expect(haulText({ scrap: 2 })).toBe('낡은 쇠붙이 2개');
  expect(haulText({})).toBe('');
  const w = at(1, 'cave2', [12]);
  clear(w);
  wrap(w);
  expect(w.log[0].text).toBe('용 비늘 1장을 챙겼다.');
  const v = at(5, 'cave1', [6]);
  v.haul = { scrap: 2 };
  clear(v);
  v.haul = { scrap: 2 };
  wrap(v);
  expect(v.log[0].text).toBe('낡은 쇠붙이 2개를 챙겼다.');
});
test('모두 쓰러져도 재료는 그대로다', () => {
  const w = at(2, 'cave2', [12]);
  w.foes[0].hp = FOES.dragon.hp;
  w.mats = { scrap: 5 };
  order(w, { k: 'fight', foe: 12 });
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
