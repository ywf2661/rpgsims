// 던전 작전 칸: 「내 정보」와 던전 준비 창이 같이 쓴다. 고르면 바로 w.plan이 바뀐다
import { PLAN, PLAN_KEYS, type Plan } from '../data/plan';
import type { World } from '../sim/world';
import { el } from './el';

export function planBox(w: World, changed: () => void): HTMLElement {
  return el('div', { className: 'plan' }, ...PLAN_KEYS.flatMap((k) => {
    const { name, opts } = PLAN[k];
    const pick = el('select', { 'aria-label': name }, ...Object.entries(opts).map(([v, text]) => el('option', { value: v, selected: v === w.plan[k] }, text as string)));
    pick.onchange = () => { (w.plan as Record<keyof Plan, string>)[k] = pick.value; changed(); };
    return [el('span', {}, name), pick];
  }));
}
