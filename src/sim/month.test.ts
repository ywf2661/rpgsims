// 아무것도 안 시켜도 28일을 산다
import { expect, test } from 'vitest';
import { FOLK } from '../data/folk';
import { DRAFT, type Hero, type Trait } from '../data/hero';
import { order } from './orders';
import { tick } from './live';
import { wet } from './season';
import { reply, watch } from './testkit';
import { createWorld, hour, me, rel, type World } from './world';

const PAIRS: [Trait, Trait][] = [['timid', 'greedy'], ['brave', 'hot'], ['kind', 'talky'], ['quiet', 'easy']];
const hero = (traits: Trait[], cha = 5): Hero => ({ ...DRAFT, name: '나린', traits, stats: { ...DRAFT.stats, cha }, silver: 60 });

test('시드 스물, 성격 네 짝으로 28일: 굶지 않고, 멈추지 않고, 마을이 비지 않고, 친구가 생긴다', () => {
  let bare = 0; // 낮에 마을이 빈 날(맑은 날만)
  for (let seed = 1; seed <= 20; seed++) {
    const w = createWorld(seed, hero(PAIRS[seed % 4]));
    const friends = new Set<string>();
    let empty = 0;
    let noon = 0; // 마지막으로 센 날
    const { low, stuck } = watch(w, 28, undefined, () => {
      for (const id of FOLK) if (rel(w, 'me', id) > 25) friends.add(id);
      if (hour(w) < 13 || noon === w.day) return;
      noon = w.day;
      if (wet(w)) return; // 비나 눈이 오는 날은 일부러 마을이 빈다
      if (w.people.filter((p) => p.id !== 'me' && p.place === 'village' && !p.hidden).length < 2) empty++;
    });
    const at = `시드 ${seed} ${PAIRS[seed % 4]}`;
    expect(low, at).toBeLessThan(0.05);
    expect(stuck, at).toBeLessThan(30);
    expect(empty, at).toBeLessThanOrEqual(2); // 작전을 넣고 우연의 차례가 바뀌어 시드 8이 2가 되었다(마을 사람들이 스스로 동굴과 밭에 간 날)
    bare += empty;
    expect(friends.size, at).toBeGreaterThanOrEqual(1);
  }
  expect(bare).toBeLessThanOrEqual(4); // 560일 가운데. 손님을 넣고 우연의 차례가 바뀌어 1에서 4가 되었다. 정오의 평균 인원은 4.08에서 4.07로 같고, 빈 날은 모두 손님과 상관없었다(시드 21~60은 1에서 2)
}, 300_000); // 느린 컴퓨터에서 혼자 돌려도 4분 가까이 걸린다

// 사흘 동안 날마다 같은 사람에게 말을 세 번 건다
function court(w: World, id: (typeof FOLK)[number]): number {
  let best = -100;
  const talks: Record<number, number> = {};
  const m = me(w)!;
  while (w.day <= 4) {
    if (w.day > 1 && !w.orders.length && (talks[w.day] ?? 0) < 3) {
      const q = w.people.find((p) => p.id === id)!;
      if (!q.hidden && q.place !== m.place) order(w, { k: 'go', to: m.place === 'village' ? q.place : 'village' });
      else if (!q.hidden && !order(w, { k: 'talk', to: id })) talks[w.day] = (talks[w.day] ?? 0) + 1;
    }
    tick(w);
    reply(w);
    best = Math.max(best, rel(w, 'me', id));
  }
  return best;
}
test('매력이 낮든 높든, 날마다 말을 걸면 사흘 안에 적어도 셋과 친구가 된다', () => {
  for (const cha of [3, 8]) {
    const made = FOLK.filter((id) => court(createWorld(11, hero(['brave', 'easy'], cha)), id) > 25);
    expect(made.length, `매력 ${cha}: ${made}`).toBeGreaterThanOrEqual(3);
  }
}, 60_000);

// 날마다 그 사람에게 여러 번 말을 걸고, 은화가 있으면 선물하고, 친구가 되면 파티를 제안한다. 파티에 들어온 날(못 들어오면 99)
function recruit(w: World, id: (typeof FOLK)[number]): number {
  const talks: Record<number, number> = {};
  while (w.day <= 3 && !w.party.length) {
    const q = w.people.find((p) => p.id === id)!;
    const m = me(w)!;
    if (!w.orders.length && !q.hidden) {
      if (q.place !== m.place) order(w, { k: 'go', to: m.place === 'village' ? q.place : 'village' });
      else if (rel(w, 'me', id) >= 25 && w.asked[id] !== w.day) order(w, { k: 'deal', to: id, d: 'ask' });
      else if (w.gold >= 10 + 8 && w.gift[id] !== w.day) order(w, { k: 'deal', to: id, d: 'gift' }); // 밥값은 남긴다
      else if ((talks[w.day] ?? 0) < 8 && !order(w, { k: 'talk', to: id })) talks[w.day] = (talks[w.day] ?? 0) + 1;
    }
    tick(w);
    reply(w);
  }
  return w.party.length ? w.day : 99;
}
test('스탯과 은화를 어느 쪽에 몰아도 사흘 안에 동료 한 명을 사귈 수 있다', () => {
  const builds: Partial<Hero>[] = [{ stats: { ...DRAFT.stats, str: 8, vit: 8 }, silver: 20 }, { stats: { ...DRAFT.stats, cha: 8 }, silver: 20 }, { stats: { ...DRAFT.stats }, silver: 200 }];
  for (const [i, b] of builds.entries()) {
    const days = FOLK.map((id) => recruit(createWorld(3 + i, { ...hero(['quiet', 'timid']), ...b }), id));
    expect(days.filter((d) => d <= 3).length, `${i}: ${days}`).toBeGreaterThanOrEqual(3);
  }
}, 60_000);
