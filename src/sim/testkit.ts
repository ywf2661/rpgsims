// 시험에서만 쓰는 도우미
import { asleep } from './act';
import { KILLS } from './band';
import { blocked, choose, options, type Choice } from './den';
import { tick } from './live';
import { come } from './comer';
import { COMERS } from '../data/folk';
import { hour, type Id, type Person, type World } from './world';

export const run = (w: World, sec: number) => { for (let i = 0; i < Math.round(sec * 10); i++) tick(w); };
// 멈추고 묻는 것에는 고를 수 있는 것 가운데 맨 앞의 것을 고른다(놔두고 오래 돌릴 때). 다른 일행을 만나면 인사만 한다
export const reply = (w: World) => { if (w.plea) w.plea = null; if (w.ask) choose(w, w.ask === 'meet' ? 'greet' : (Object.keys(options(w)) as Choice[]).find((c) => !blocked(w, c))!); };
// 오늘은 다른 일행이 모험을 떠나지 않고 마주쳐도 묻지 않는다(다른 것을 볼 때)
export const alone = (w: World) => Object.assign(w, { greet: w.day, bag: { day: w.day, n: [KILLS, KILLS, KILLS] } });
// 새 사람이 이미 와서 맞이까지 끝난 마을(오는 알림과 묻는 창이 끼어들지 않게)
export const settled = (w: World) => { for (const id of COMERS) if (w.came[id] === undefined) { come(w, id); w.told[`welcome:${id}`] = w.day; } return w; };
export const until = (w: World, day: number, h: number) => { while (w.day < day || (w.day === day && hour(w) < h)) { tick(w); reply(w); } };
// days일이 끝날 때까지 살면서 굶은 비율과, 자거나 일하는 때를 빼고 같은 걸음에 머문 가장 긴 실제 초를 잰다
export function watch(w: World, days: number, who?: Id, each?: () => void): { low: number; stuck: number } {
  let [low, n, stuck] = [0, 0, 0];
  const same = new Map<Person, { step: unknown; n: number }>();
  while (w.day <= days) {
    tick(w);
    reply(w);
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
