// 저장 칸 고르기. now: 지금 하고 있는 칸(없으면 null). 열 칸의 번호를 돌려준다. null이면 하던 게임을 이어 간다
import type { Saves } from '../save';
import { el, refill } from './el';

export function pickSlot(root: HTMLElement, saves: Saves, now: number | null): Promise<number | null> {
  return new Promise((done) => {
    let sure = -1; // 지우기를 한 번 누른 칸
    let picked: number | null = null;
    const list = el('div', { className: 'slots' });
    const shut = el('button', { type: 'button', onclick: () => box.close() }, '닫기');
    const box = el('dialog', { 'aria-label': '저장한 모험' }, el('h1', {}, '저장한 모험'), list, shut);
    const end = (i: number) => { picked = i === now ? null : i; now ??= i; box.close(); };
    // Esc와 뒤로 가기는 막을 수 없다. 이어 갈 게임이 없으면 다시 띄운다
    box.onclose = () => { if (now === null) return box.showModal(); box.remove(); done(picked); };
    const draw = () => {
      shut.hidden = now === null;
      refill(list, ...saves.list().map((s, i) => el('div', { className: 'slot' },
        el('span', {}, el('b', {}, s ? s.name : '빈 칸'), s && el('small', {}, `${s.day}일째 · 은화 ${s.gold}닢`)),
        s && el('button', { type: 'button', 'data-k': `x${i}`, onclick: () => { if (sure !== i) sure = i; else { saves.clear(i); sure = -1; if (now === i) now = null; } draw(); } }, sure === i ? '정말 지울까요?' : '지우기'),
        el('button', { type: 'button', 'data-k': `o${i}`, className: 'go', onclick: () => end(i) }, s || i === now ? '이어하기' : '새로 시작'))));
    };
    draw();
    root.append(box);
    box.showModal();
  });
}
