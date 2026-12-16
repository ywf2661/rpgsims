// 저장 칸 고르기. now: 지금 하고 있는 칸(없으면 null). 열 칸의 번호를 돌려준다
import type { Saves } from '../save';
import { el, refill } from './el';

export function pickSlot(root: HTMLElement, saves: Saves, now: number | null): Promise<number> {
  return new Promise((done) => {
    let sure = -1; // 지우기를 한 번 누른 칸
    const list = el('div', { className: 'slots' });
    const box = el('dialog', { 'aria-label': '저장한 모험' }, el('h1', {}, '저장한 모험'), list);
    const end = (i: number) => { box.close(); box.remove(); done(i); };
    box.oncancel = (e) => { e.preventDefault(); if (now !== null) end(now); };
    const draw = () => refill(list, ...saves.list().map((s, i) => el('div', { className: 'slot' },
      el('span', {}, el('b', {}, s ? s.name : '빈 칸'), s && el('small', {}, `${s.day}일째 · 은화 ${s.gold}닢`)),
      s && el('button', { type: 'button', 'data-k': `x${i}`, onclick: () => { if (sure !== i) sure = i; else { saves.clear(i); sure = -1; if (now === i) now = null; } draw(); } }, sure === i ? '정말 지울까요?' : '지우기'),
      el('button', { type: 'button', 'data-k': `o${i}`, className: 'go', onclick: () => end(i) }, s ? '이어하기' : '새로 시작'))));
    draw();
    root.append(box);
    box.showModal();
  });
}
