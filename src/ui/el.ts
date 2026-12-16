// 화면 조각 만들기. 글은 언제나 글자로만 넣는다
type Props = Record<string, unknown>;
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...kids: (Node | string | null)[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k in e && !k.startsWith('aria')) Object.assign(e, { [k]: v });
    else if (v !== false && v !== undefined) e.setAttribute(k, String(v));
  }
  for (const c of kids) if (c !== null) e.append(c);
  return e;
}
// 다시 그려도 누르던 단추에 초점이 남게 한다(data-k로 찾는다)
export function refill(box: HTMLElement, ...kids: (Node | string | null)[]): void {
  const k = box.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.k : undefined;
  box.replaceChildren(...kids.filter((c) => c !== null));
  if (k) box.querySelector<HTMLElement>(`[data-k="${k}"]`)?.focus();
}
// 탭. 방향키로도 옮긴다
export function tabs<K extends string>(names: Record<K, string>, pick: (k: K) => void): { bar: HTMLElement; show(k: K): void } {
  const ks = Object.keys(names) as K[];
  const bs = ks.map((k) => el('button', { type: 'button', role: 'tab', onclick: () => pick(k) }, names[k]));
  const bar = el('div', { className: 'tabs', role: 'tablist' }, ...bs);
  bar.addEventListener('keydown', (e) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    const i = bs.indexOf(document.activeElement as HTMLButtonElement);
    if (!step || i < 0) return;
    e.preventDefault();
    const n = (i + step + ks.length) % ks.length;
    pick(ks[n]);
    bs[n].focus();
  });
  return { bar, show(k) { ks.forEach((q, i) => { bs[i].setAttribute('aria-selected', String(q === k)); bs[i].tabIndex = q === k ? 0 : -1; }); } };
}
