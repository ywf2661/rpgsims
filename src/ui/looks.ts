// 겉모습 고르기. 캐릭터 만들기와 「내 정보」에서 같이 쓴다. 치장이라 점수가 들지 않는다
import { JOBS, keys, type Color, type Hero, type Job } from '../data/hero';
import { HAIRS, HAIR_COLORS, SKINS, wearOf } from '../data/looks';
import type { View } from '../render/scene';
import { el } from './el';
import { STYLES } from '../data/decor';

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

// house: 집 모양도 고른다(캐릭터 만들기에서만)
export function lookPanel(h: Hero, view: View, set: (c: Partial<Hero>) => void, outfits: Job[], house = false): Node[] {
  const pick = (k: string, on: boolean, change: Partial<Hero>, label: string | null, ...kids: (Node | string)[]) => {
    const b = el('button', { type: 'button', 'data-k': k, 'aria-pressed': on, onclick: () => set(change) }, ...kids);
    if (label) b.setAttribute('aria-label', label);
    return b;
  };
  const face = (c: Partial<Hero>) => el('img', { src: view.face(wearOf({ ...h, ...c })), alt: '' });
  const dot = (color: string) => el('span', { className: 'dot', style: `background:${color}` });
  return [
    el('h2', {}, '머리 모양'),
    el('div', { className: 'hairs' }, ...keys(HAIRS).map((hair) => pick(`h-${hair}`, h.hair === hair, { hair }, null, face({ hair }), el('small', {}, HAIRS[hair].name)))),
    el('h2', {}, '머리색'),
    HAIRS[h.hair].dyed
      ? el('div', { className: 'dots' }, ...HAIR_COLORS.map((c, i) => pick(`hc${i}`, h.hairColor === i, { hairColor: i }, `머리색 ${i + 1}`, dot(c))))
      : el('p', { className: 'hint' }, '이 머리 모양은 색을 바꿀 수 없어요.'),
    el('h2', {}, '피부색'),
    el('div', { className: 'dots' }, ...SKINS.map((c, i) => pick(`s${i}`, h.skin === i, { skin: i }, `피부색 ${i + 1}`, dot(c)))),
    ...(outfits.length > 1 ? [el('h2', {}, '옷'), el('div', { className: 'grid' }, ...outfits.map((outfit) => pick(`o-${outfit}`, h.outfit === outfit, { outfit }, null, el('b', {}, `${JOBS[outfit].name} 옷`))))] : []),
    el('h2', {}, '옷 색'),
    el('div', { className: 'colors' }, ...([0, 1, 2, 3] as Color[]).map((color) => pick(`c${color}`, h.color === color, { color }, `옷 색 ${color + 1}`, face({ color })))),
    ...(house ? [el('h2', {}, '집 모양'), el('div', { className: 'houses' }, ...STYLES.map((s, i) => pick(`house${i}`, h.house === i, { house: i }, null, dot(hex(s.roof)), dot(hex(s.wall)), el('b', {}, s.name))))] : []),
  ];
}
