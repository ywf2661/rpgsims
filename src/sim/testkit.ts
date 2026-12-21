// 시험에서만 쓰는 도우미
import { asleep } from './act';
import { KILLS } from './band';
import { blocked, choose, options, type Choice } from './den';
import { tick } from './live';
import { room, come } from './comer';
import { COMERS } from '../data/folk';
import { clear } from './fight';
import { grid, hour, type Id, type Person, type World } from './world';
import type { PlaceId } from '../data/places';

export const run = (w: World, sec: number) => { for (let i = 0; i < Math.round(sec * 10); i++) tick(w); };
// 멈추고 묻는 것에는 고를 수 있는 것 가운데 맨 앞의 것을 고른다(놔두고 오래 돌릴 때). 다른 일행을 만나면 인사만 한다
export const reply = (w: World) => { if (w.plea) w.plea = null; if (w.ask) choose(w, w.ask === 'meet' ? 'greet' : (Object.keys(options(w)) as Choice[]).find((c) => !blocked(w, c))!); };
// 오늘은 다른 일행이 모험을 떠나지 않고 마주쳐도 묻지 않는다(다른 것을 볼 때)
export const alone = (w: World) => Object.assign(w, { greet: w.day, bag: { day: w.day, n: [KILLS, KILLS, KILLS] } });
// 새 사람이 이미 와서 맞이까지 끝난 마을(오는 알림과 묻는 창이 끼어들지 않게)
export const settled = (w: World) => { for (const id of COMERS.slice(0, room(w))) if (w.came[id] === undefined) { come(w, id); w.told[`welcome:${id}`] = w.told[`stay:${id}`] = w.day; } return w; }; // 지금 마을 단계에서 함께 살 수 있는 만큼, 차례대로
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
// 괴물 곁의 걸을 수 있고 괴물이 보이는 칸 가운데. 던전 층은 날마다 바뀌므로 자리를 층에서 읽는다
export function beside(w: World, f: { x: number; z: number; place: PlaceId }, far = 1): { x: number; z: number } {
  const g = grid(w, f.place);
  const [fx, fz] = [Math.floor(f.x), Math.floor(f.z)];
  for (let r = far; r <= far + 3; r++) for (const [a, b] of [[-r, 0], [r, 0], [0, -r], [0, r], [-r, -r], [r, r], [-r, r], [r, -r]]) {
    const [x, z] = [fx + a, fz + b];
    if (x >= 0 && z >= 0 && x < g.w && z < g.h && !g.blocked[z * g.w + x] && clear(g, f, { x: x + 0.5, z: z + 0.5 })) return { x: x + 0.5, z: z + 0.5 };
  }
  throw Error('곁에 설 칸이 없다');
}
