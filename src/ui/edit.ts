// 꾸미는 화면: 서랍에서 고르고, 방에서 끌어 옮기고, 돌리고, 치운다. 「다 됐다」에서 값을 낸다
import { COZY, FLOORS, ITEMS, TIERS, WALLS, type Item, type ItemId, type Sort } from '../data/decor';
import { add, begin, cancel, cost, cozy, finish, move, paint, remove, shelf, turn, why } from '../sim/deco';
import type { Floor } from '../sim/home';
import { center, size, type Furn, type World } from '../sim/world';
import type { View } from '../render/scene';
import { el, refill } from './el';

type Tab = Sort | 'paint:wall' | 'paint:floor';
const TABS: [Tab, string][] = [['bed', '침대'], ['table', '식탁'], ['seat', '의자'], ['kitchen', '부엌'], ['light', '조명'], ['store', '수납'], ['wall', '벽걸이'], ['rug', '깔개'], ['deco', '장식'], ['paint:wall', '벽지'], ['paint:floor', '바닥']];
const SLOP = 8; // 이만큼 움직여야 끄는 것으로 본다(px)

export function createEdit(w: World, view: View, place: Floor, on: { done(): void }) {
  const d = begin(w);
  let tab: Tab = 'bed';
  let sel: Furn | null = null;
  let say = '';
  let drag: { id: number; f: Furn; sx: number; sy: number; dx: number; dz: number; to: { x: number; z: number; no: string | null } | null } | null = null;

  const title = el('b');
  const meter = el('span', { className: 'cozy', role: 'img' });
  const note = el('small', { role: 'status' });
  const sorts = el('div', { className: 'sorts', role: 'tablist', 'aria-label': '종류' });
  const goods = el('div', { className: 'goods' });
  const tools = el('div', { className: 'tools' });
  const quit = el('button', { type: 'button', onclick: () => { cancel(w, d); on.done(); } }, '그만두기');
  const done = el('button', { type: 'button', className: 'done', onclick: () => { const no = finish(w, d); if (no) { say = no; draw(); } else on.done(); } });
  const panel = el('section', { className: 'deco', 'aria-label': '꾸미기' }, el('p', { className: 'head' }, title, meter), note, sorts, goods, tools, el('div', { className: 'foot' }, quit, done));

  const shadow = (f: Furn | null) => { if (!f) return view.ghost(null, true); const [a, b] = size(f); view.ghost({ x: f.x, z: f.z, w: a, d: b }, true); };
  function draw(): void {
    const n = cozy(w);
    const t = COZY.findLastIndex((c) => n >= c.at);
    const next = COZY[t + 1];
    const part = next ? (n - COZY[t].at) / (next.at - COZY[t].at) : 1;
    title.textContent = `${TIERS[w.home.tier - 1].name} · ${COZY[t].name}`;
    meter.setAttribute('aria-label', next ? `${next.name}까지 ${Math.round(part * 100)}%` : '가장 아늑해요');
    meter.replaceChildren(...[0, 1, 2, 3, 4].map((i) => el('i', { className: i < Math.round(part * 5) ? 'on' : '' })));
    const price = cost(w, d);
    const short = w.gold < price;
    note.textContent = say || (short ? '은화가 모자라요.' : '');
    done.textContent = price ? `다 됐다 −${price}닢` : '다 됐다';
    done.setAttribute('aria-disabled', String(short));
    done.classList.toggle('dim', short);
    const tabs = TABS.filter(([k]) => !(k === 'kitchen' && place === 'upstairs'));
    refill(sorts, ...tabs.map(([k, name]) => el('button', { type: 'button', role: 'tab', 'data-k': k, 'aria-selected': String(k === tab), onclick: () => { tab = k; say = ''; draw(); } }, name)));
    if (tab.startsWith('paint:')) {
      const part = tab.slice(6) as 'wall' | 'floor';
      const table = part === 'wall' ? WALLS : FLOORS;
      refill(goods, ...Object.entries(table).map(([id, p]) => {
        const use = w.home[part] === id;
        const tag = use ? '쓰는 중' : p.tier > w.home.tier ? `${TIERS[p.tier - 1].name}부터` : !id || d.was.bag[`${part}:${id}`] ? '가진 것' : `${p.price}닢`;
        return el('button', { type: 'button', 'data-k': `${part}:${id}`, 'aria-pressed': String(use), className: p.tier > w.home.tier ? 'locked' : '', onclick: () => { say = paint(w, d, part, id) ?? ''; draw(); } }, p.name, el('small', {}, tag));
      }));
    } else {
      refill(goods, ...(Object.keys(ITEMS) as ItemId[]).filter((k) => ITEMS[k].sort === tab && (!(ITEMS[k] as Item).gift || !!w.home.bag[k])).map((k) => el('button', { // 받은 것은 창고에 있을 때만
        type: 'button', 'data-k': k, className: ITEMS[k].tier > w.home.tier ? 'locked' : '',
        onclick: () => { const r = add(w, d, k, place); if (typeof r === 'string') say = r; else { sel = r; say = ''; } draw(); },
      }, ITEMS[k].name, el('small', {}, shelf(w, k)))));
    }
    refill(tools, ...(sel ? [
      el('b', {}, ITEMS[sel.item!].name),
      el('button', { type: 'button', 'data-k': 'turn', onclick: () => { say = turn(w, sel!) ?? ''; draw(); } }, '⟲ 돌리기'),
      el('button', { type: 'button', 'data-k': 'away', onclick: () => { const no = remove(w, d, sel!); say = no ?? ''; if (!no) sel = null; draw(); } }, '✕ 치우기'),
    ] : [el('small', {}, '물건을 누르면 고르고, 끌면 옮겨요.')]));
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
