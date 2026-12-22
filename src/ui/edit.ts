// 꾸미는 화면: 서랍에서 고르고, 방에서 끌어 옮기고, 돌리고, 치운다. 「다 됐다」에서 값을 낸다
import { COZY, FLOORS, ITEMS, STYLES, TIERS, WALLS, type Item, type ItemId, type Sort } from '../data/decor';
import { add, begin, cancel, cost, cozy, cozyNote, finish, move, paint, remove, shelf, turn, why } from '../sim/deco';
import type { Floor } from '../sim/home';
import { center, size, type Furn, type World } from '../sim/world';
import type { View } from '../render/scene';
import { el, refill } from './el';
import { icon, type Icon } from './icons';

type Tab = Sort | 'paint:wall' | 'paint:floor';
const TABS: [Tab, string, Icon][] = [['bed', '침대', 'bed'], ['table', '식탁', 'table'], ['seat', '의자', 'seat'], ['kitchen', '부엌', 'kitchen'], ['light', '조명', 'light'], ['store', '수납', 'store'], ['wall', '벽걸이', 'wall'], ['rug', '깔개', 'rug'], ['deco', '장식', 'deco'], ['paint:wall', '벽지', 'paint'], ['paint:floor', '바닥', 'floor']];
const SLOP = 8; // 이만큼 움직여야 끄는 것으로 본다(px)

export function createEdit(w: World, view: View, place: Floor, on: { done(): void }) {
  const d = begin(w);
  let tab: Tab = 'bed';
  let sel: Furn | null = null;
  let say = '';
  let drag: { id: number; f: Furn; sx: number; sy: number; dx: number; dz: number; to: { x: number; z: number; no: string | null } | null } | null = null;

  const title = el('b');
  const sub = el('small');
  const meter = el('span', { className: 'cozy', role: 'img' });
  const note = el('small', { className: 'say', role: 'status' });
  const sorts = el('div', { className: 'sorts', role: 'tablist', 'aria-label': '종류' });
  const goods = el('div', { className: 'goods' });
  const tools = el('div', { className: 'tools' });
  const acts = el('div', { className: 'acts' },
    el('button', { type: 'button', 'data-k': 'turn', onclick: () => { say = turn(w, sel!) ?? ''; draw(); } }, icon('turn'), '돌리기'),
    el('button', { type: 'button', 'data-k': 'away', onclick: () => { const no = remove(w, d, sel!); say = no ?? ''; if (!no) sel = null; draw(); } }, icon('trash'), '치우기'),
    el('button', { type: 'button', 'data-k': 'more', onclick: () => { sel = null; say = ''; draw(); } }, icon('grid'), '다른 물건'));
  const quit = el('button', { type: 'button', onclick: () => { cancel(w, d); on.done(); } }, '그만두기');
  const done = el('button', { type: 'button', className: 'done', onclick: () => { const no = finish(w, d); if (no) { say = no; draw(); } else on.done(); } });
  const panel = el('section', { className: 'deco pick', 'aria-label': '꾸미기' }, el('div', { className: 'head' }, el('p', {}, title, sub), meter), note, sorts, goods, tools, acts, el('div', { className: 'foot' }, quit, done));
  const pic = (k: ItemId) => el('img', { src: view.thing(k), alt: '' });
  const swatch = (css: string, locked: boolean) => el('span', { className: 'pic', style: `background:${css}` }, locked ? icon('lock', 28) : null);

  const shadow = (f: Furn | null) => { if (!f) return view.ghost(null, true); const [a, b] = size(f); view.ghost({ x: f.x, z: f.z, w: a, d: b }, true); };
  function draw(): void {
    const n = cozy(w);
    const t = COZY.findLastIndex((c) => n >= c.at);
    const next = COZY[t + 1];
    const part = next ? (n - COZY[t].at) / (next.at - COZY[t].at) : 1;
    title.textContent = `${TIERS[w.home.tier - 1].name} · ${COZY[t].name}`;
    sub.textContent = cozyNote(w);
    panel.className = `deco ${sel ? 'place' : 'pick'}`;
    meter.setAttribute('aria-label', next ? `${next.name}까지 ${Math.round(part * 100)}%` : '가장 아늑해요');
    meter.replaceChildren(...[0, 1, 2, 3, 4].map((i) => el('i', { className: i < Math.round(part * 5) ? 'on' : '' })));
    const price = cost(w, d);
    const short = w.gold < price;
    const warn = sel ? '' : say || (short ? '은화가 모자라요.' : '');
    note.textContent = warn || (sel ? '' : '방에 놓인 물건을 누르면 다시 옮길 수 있어요.');
    note.classList.toggle('hint', !warn);
    done.textContent = price ? `다 됐다 −${price}닢` : '다 됐다';
    done.setAttribute('aria-disabled', String(short));
    done.classList.toggle('dim', short);
    const tabs = TABS.filter(([k]) => !(k === 'kitchen' && place === 'upstairs'));
    refill(sorts, ...tabs.map(([k, name, i]) => el('button', { type: 'button', role: 'tab', 'data-k': k, 'aria-selected': String(k === tab), onclick: () => { tab = k; say = ''; draw(); } }, icon(i), name)));
    if (tab.startsWith('paint:')) {
      const part = tab.slice(6) as 'wall' | 'floor';
      const table = part === 'wall' ? WALLS : FLOORS;
      refill(goods, ...Object.entries(table).map(([id, p]) => {
        const use = w.home[part] === id;
        const tag = use ? '쓰는 중' : p.tier > w.home.tier ? `${TIERS[p.tier - 1].name}부터` : !id || d.was.bag[`${part}:${id}`] ? '가진 것' : `${p.price}닢`;
        const style = STYLES[w.hero?.house ?? 0];
        const css = part === 'wall' ? `#${(('color' in p && p.color) || style.wall).toString(16).padStart(6, '0')}` : `hsl(${('hue' in p && p.hue) || style.floor} 35% ${('light' in p && p.light) || style.light}%)`;
        return el('button', { type: 'button', 'data-k': `${part}:${id}`, 'aria-pressed': String(use), className: p.tier > w.home.tier ? 'locked' : '', onclick: () => { say = paint(w, d, part, id) ?? ''; draw(); } }, swatch(css, p.tier > w.home.tier), el('b', {}, p.name), el('small', {}, tag, p.pretty ? el('em', {}, `아늑함 +${p.pretty}`) : null));
      }));
    } else {
      refill(goods, ...(Object.keys(ITEMS) as ItemId[]).filter((k) => ITEMS[k].sort === tab && (!(ITEMS[k] as Item).gift || !!w.home.bag[k])).map((k) => el('button', { // 받은 것은 창고에 있을 때만
        type: 'button', 'data-k': k, className: ITEMS[k].tier > w.home.tier ? 'locked' : '',
        onclick: () => { const r = add(w, d, k, place); if (typeof r === 'string') say = r; else { sel = r; say = ''; } draw(); },
      }, el('span', { className: 'pic' }, pic(k), ITEMS[k].tier > w.home.tier ? icon('lock', 28) : null), el('b', {}, ITEMS[k].name), el('small', {}, shelf(w, k), el('em', {}, `아늑함 +${ITEMS[k].pretty}`)))));
    }
    if (sel) refill(tools, pic(sel.item!), el('div', {}, el('b', {}, ITEMS[sel.item!].name), el('small', { className: say ? 'no' : '' }, say || '끌어서 옮기거나 돌릴 수 있어요.')));
    if (!drag?.to) shadow(sel);
  }
  draw();

  return {
    panel,
    // 빈 곳을 눌렀다
    tap(): void { sel = null; say = ''; draw(); },
    // 이 층의 물건 위에서 눌렀으면 잡는다(참이면 화면을 밀지 않는다)
    down(e: PointerEvent): boolean {
      const id = view.hit(w, e.clientX, e.clientY).f;
      const f = w.furn.find((q) => q.id === id && q.place === place && q.item);
      if (!f) return false;
      const c = view.floor(e.clientX, e.clientY);
      const [x, z] = center(f);
      drag = { id: e.pointerId, f, sx: e.clientX, sy: e.clientY, dx: c ? x - c.x : 0, dz: c ? z - c.z : 0, to: null };
      return true;
    },
    move(e: PointerEvent): void {
      if (!drag || e.pointerId !== drag.id || (!drag.to && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < SLOP)) return;
      const c = view.floor(e.clientX, e.clientY);
      if (!c) return;
      const [a, b] = size(drag.f);
      const x = Math.round(c.x + drag.dx - a / 2);
      const z = Math.round(c.z + drag.dz - b / 2);
      drag.to = { x, z, no: why(w, drag.f.item!, place, x, z, drag.f.r, drag.f) };
      view.ghost({ x, z, w: a, d: b }, !drag.to.no);
    },
    up(e: PointerEvent): void {
      if (!drag || e.pointerId !== drag.id) return;
      const { f, to } = drag;
      drag = null;
      sel = f;
      say = to ? (to.no ?? move(w, f, to.x, to.z, f.r) ?? '') : '';
      draw();
    },
    busy: () => !!drag,
    // 어떤 길로 닫히든 「그만두기」와 같다
    quit(): void { drag = null; cancel(w, d); view.ghost(null, true); },
  };
}
