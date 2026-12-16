// 아무것도 안 시켜도 28일을 산다
import { expect, test } from 'vitest';
import { FOLK } from '../data/folk';
import { DRAFT, type Hero, type Trait } from '../data/hero';
import { order } from './orders';
import { tick } from './live';
import { watch } from './testkit';
import { createWorld, hour, me, rel, type World } from './world';

const PAIRS: [Trait, Trait][] = [['timid', 'greedy'], ['brave', 'hot'], ['kind', 'talky'], ['quiet', 'easy']];
const hero = (traits: Trait[], cha = 5): Hero => ({ ...DRAFT, name: '나린', traits, stats: { ...DRAFT.stats, cha }, silver: 60 });

test('시드 스물, 성격 네 짝으로 28일: 굶지 않고, 멈추지 않고, 마을이 비지 않고, 친구가 생긴다', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const w = createWorld(seed, hero(PAIRS[seed % 4]));
    const friends = new Set<string>();
    let empty = 0;
    let noon = 0; // 마지막으로 센 날
    const { low, stuck } = watch(w, 28, undefined, () => {
      for (const id of FOLK) if (rel(w, 'me', id) > 25) friends.add(id);
      if (hour(w) < 13 || noon === w.day) return;
      noon = w.day;
      if (w.people.filter((p) => p.id !== 'me' && p.place === 'village' && !p.hidden).length < 2) empty++;
    });
    const at = `시드 ${seed} ${PAIRS[seed % 4]}`;
    expect(low, at).toBeLessThan(0.05);
    expect(stuck, at).toBeLessThan(30);
    expect(empty, at).toBe(0);
    expect(friends.size, at).toBeGreaterThanOrEqual(1);
  }
}, 120_000);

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
