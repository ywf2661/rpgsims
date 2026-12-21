// 던전 준비 창. 시장과 지도가 같이 쓴다. 동료 몫까지 내가 낸다
import { LUNCH, LUNCHES, POTION, POTIONS, bill, fixCost, prepWhy, usual, type Pack } from '../sim/kit';
import type { World } from '../sim/world';
import { el, refill } from './el';
import { planBox } from './plan';

// done(p, go): p는 살 것(안 사면 null), go는 던전으로 떠나는가
export function prepPanel(w: World, from: 'stall' | 'map', done: (p: Pack | null, go: boolean) => void): HTMLElement {
  let p = usual(w);
  const box = el('div', { className: 'menu ask prep', role: 'dialog', 'aria-label': '던전 준비' });
  const plan = planBox(w, () => {}); // 다시 그려도 고른 것이 남게 한 번만 만든다
  const draw = () => {
    const no = prepWhy(w, p);
    const fix = fixCost(w);
    const step = (k: 'lunch' | 'potion', name: string, held: string, max: number) => {
      const set = (d: number) => { p = { ...p, [k]: p[k] + d }; draw(); };
      return el('div', { className: 'step' },
        el('span', {}, name, el('small', {}, held)),
        el('button', { type: 'button', 'data-k': `${k}-`, 'aria-label': '하나 덜', disabled: p[k] <= 0, onclick: () => set(-1) }, '−'),
        el('b', { 'aria-live': 'polite' }, String(p[k])),
        el('button', { type: 'button', 'data-k': `${k}+`, 'aria-label': '하나 더', disabled: (k === 'lunch' ? w.lunch : w.potion) + p[k] >= max, onclick: () => set(1) }, '+'));
    };
    refill(box,
      el('p', { className: 'stack' }, el('b', {}, '던전 준비'), el('small', {}, '동료 몫까지 내가 내요.')),
      plan,
      step('lunch', `도시락 · 하나에 ${LUNCH}닢`, `가진 것 ${w.lunch}개`, LUNCHES),
      step('potion', `물약 · 한 병에 ${POTION}닢`, `가진 것 ${w.potion}병`, POTIONS),
      el('button', { type: 'button', 'data-k': 'fix', 'aria-pressed': p.fix, disabled: !fix, onclick: () => { p = { ...p, fix: !p.fix }; draw(); } },
        fix ? `장비 고치기 · ${fix}닢` : '장비 고치기', el('small', {}, !fix ? '고칠 장비가 없어요.' : p.fix ? '고쳐요' : '안 고쳐요')),
      el('p', {}, el('b', {}, `모두 ${bill(w, p).sum}닢`), el('small', {}, `가진 은화 ${w.gold}닢`)),
      el('button', { type: 'button', 'data-k': 'last', disabled: !w.pack, onclick: () => { p = usual(w); draw(); } }, '지난번처럼'),
      el('button', { type: 'button', 'data-k': 'buy', disabled: !!no, onclick: () => done(p, from === 'map') }, from === 'map' ? '사고 떠나기' : '사기', no ? el('small', {}, no) : null),
      from === 'map' ? el('button', { type: 'button', 'data-k': 'go', onclick: () => done(null, true) }, '사지 않고 가기') : null,
      el('button', { type: 'button', 'data-k': 'no', onclick: () => done(null, false) }, '그만두기'));
  };
  draw();
  return box;
}
