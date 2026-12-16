import { expect, test } from 'vitest';
import { until } from '../sim/testkit';
import { tick } from '../sim/live';
import { createWorld } from '../sim/world';
import { FOLK } from './folk';
import { CUE, TALK } from './lines';

const MAX = 14;
test('대사 수와 길이', () => {
  for (const id of FOLK) {
    const { good, bad } = TALK[id];
    expect([good.length, bad.length], id).toEqual([10, 5]);
    expect(new Set([...good, ...bad]).size, id).toBe(15);
    for (const s of [...good, ...bad, ...Object.values(CUE[id]).flat()]) expect(s.length, s).toBeLessThanOrEqual(MAX);
  }
});
test('말을 걸면 대답하고, 같은 말이 금방 되풀이되지 않는다', () => {
  const w = createWorld(1);
  const lines = new Set(FOLK.flatMap((id) => [...TALK[id].good, ...TALK[id].bad]));
  const prev = new Map<string, string>();
  const said: string[] = [];
  let replies = 0;
  until(w, 2, 8);
  while (w.day <= 4) {
    tick(w);
    for (const p of w.people) {
      if (p.say === prev.get(p.id)) continue;
      prev.set(p.id, p.say);
      if (lines.has(p.say)) said.push(p.say);
      if ([...CUE[p.id as 'fin'].yes, ...CUE[p.id as 'fin'].no].includes(p.say)) replies++;
    }
  }
  expect(said.length).toBeGreaterThan(20);
  expect(replies).toBeGreaterThan(said.length * 0.5);
  said.forEach((s, i) => expect(said.slice(Math.max(0, i - 4), i)).not.toContain(s));
});
