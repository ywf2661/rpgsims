// 시험에서만 쓰는 도우미
import { asleep } from './act';
import { tick } from './live';
import { hour, type Id, type Person, type World } from './world';

export const run = (w: World, sec: number) => { for (let i = 0; i < Math.round(sec * 10); i++) tick(w); };
export const until = (w: World, day: number, h: number) => { while (w.day < day || (w.day === day && hour(w) < h)) tick(w); };
// days일이 끝날 때까지 살면서 굶은 비율과, 자거나 일하는 때를 빼고 같은 걸음에 머문 가장 긴 실제 초를 잰다
export function watch(w: World, days: number, who?: Id, each?: () => void): { low: number; stuck: number } {
  let [low, n, stuck] = [0, 0, 0];
  const same = new Map<Person, { step: unknown; n: number }>();
  while (w.day <= days) {
    tick(w);
    each?.();
    for (const p of w.people) {
      if (who && p.id !== who) continue;
      const s = p.steps[0];
      const old = same.get(p);
      if (p.hidden || asleep(p) || (s && 'mins' in s) || !old || old.step !== s) same.set(p, { step: s, n: 0 });
      else stuck = Math.max(stuck, ++old.n / 10);
      if (p.hidden) continue;
      n++;
      if (p.food < 10) low++;
    }
  }
  return { low: low / n, stuck };
}
