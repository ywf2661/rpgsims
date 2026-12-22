// 사는 화면: 누르면 하고, 놔두면 산다
import { SEASON, seasonOf } from '../data/season';
import { skyOf } from '../sim/season';
const SKY_MARK = { clear: '', rain: ' ☔', snow: ' ❄' };
import { CROPS } from '../data/crops';
import { FOES } from '../data/foes';
import { CAST, type Npc } from '../data/folk';
import { KINDS } from '../data/furniture';
import { GOALS, JOBS, NEEDS, STATS, TRAITS, keys, type Goal, type Need } from '../data/hero';
import { wearOf } from '../data/looks';
import { lookPanel } from './looks';
import { prepPanel } from './prep';
import { WEAR, type Pack } from '../sim/kit';
import { indoor, wild } from '../data/places';
import type { View } from '../render/scene';
import type { Saves } from '../save';
import { ANSWERS, answer, drink, guard, hpOf, maxHp, maxHpOf, need, pleaWhy, raise, retreat, spare, type Answer } from '../sim/fight';
import { blocked, choose, hint, options, title as titleOf, type Choice } from '../sim/den';
import { KINDS as EVENTS, type On } from '../sim/event';
import { crops } from '../sim/farm';
import { tick, ticksFor } from '../sim/live';
import { rumors } from '../sim/news';
import { label, status } from '../sim/town';
import { canCommission, commission, friendsOf, lacks } from '../sim/home';
import { TIERS } from '../data/decor';
import { MATS, type Mat } from '../data/mats';
import { mind } from '../sim/wish';
import { mood } from '../sim/react';
import { newly } from '../sim/comer';
import { far } from '../sim/depart';
import { AIMS, EMPTY, ICON, PAY } from '../data/aims';
import { aimWhy, cellText, drop as fold, leftOf, pursue, wantText } from '../sim/aim';
import { atlas, cancel, choices, nameOfOrder, order, walkHere, type Target } from '../sim/orders';
import { J, clock, level, living, me, nameOf, ours, placeName, rel, sheet, stat, wornOf, type World } from '../sim/world';
import { el, refill, tabs } from './el';
import { createEdit } from './edit';
import { icon } from './icons';
import { planBox } from './plan';
import type { Floor } from '../sim/home';

const LOW = 25;
const COMPLAINT: Record<Need, string> = { food: '배가 고파요', sleep: '졸려요', social: '외로워요' };
const SPEEDS = [['멈춤', 0, 'pause'], ['보통', 1.5, 'play'], ['빨리', 3, 'fast']] as const; // 보통은 실제 1초에 4분 반이 흐른다
const GEAR = ['기본', '새것', '최고급'];
// 남은 칸에 따라 닳은 정도
const tired = (left: number) => (left >= WEAR ? '' : left >= 3 ? '(조금 닳음)' : left >= 1 ? '(많이 닳음)' : '(다 닳음)');
type Tab = 'map' | 'log' | 'info';
const morning = (w: World) => Math.floor((w.t - 8 * 60) / 1440);

// onMenu: 메뉴를 눌렀다(저장은 해 둔 뒤에 부른다)
export function createPlay(root: HTMLElement, w: World, view: View, saves: Saves, slot: number, onMenu: () => void) {
  const canvas = document.querySelector<HTMLCanvasElement>('#view')!;
  const my = me(w)!;
  const hero = w.hero!;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; // 움직임을 줄이려는 사람에게는 멈춘 채 시작한다
  let speed: number = calm ? 0 : SPEEDS[1][1];
  let acc = 0;
  let held = false; // 저장 칸을 고르는 중
  let warned = false;

  // ── 위 ──
  const time = el('b');
  const gold = el('span');
  const stop = el('span', { className: 'stopped', role: 'status', hidden: true }, icon('pause', 16), el('span'));
  const needs = el('div', { className: 'needs' });
  const lows = el('div', { className: 'lows' }, stop, needs);
  const town = el('span', { className: 'town' });
  const fill = el('i');
  const top = el('header', {}, el('button', { type: 'button', className: 'now', 'aria-label': '마을 살림 보기', onclick: () => ledger() }, time, gold, town, el('span', { className: 'fund' }, fill)), el('button', { type: 'button', onclick: () => { close(); save(); onMenu(); } }, '메뉴'));
  // ── 아래 ──
  const queue = el('div', { className: 'queue' });
  const aims = el('div', { className: 'aims', role: 'group', 'aria-label': '나의 작은 바람' });
  const toast = el('p', { className: 'toast', role: 'status', hidden: true });
  const shield = el('button', { type: 'button', onclick: () => { guard(w); draw(); } }, '지키기');
  const bottle = el('button', { type: 'button', onclick: () => { drink(w); draw(); } });
  const duel = el('div', { className: 'duel', hidden: true }, shield, bottle, el('button', { type: 'button', onclick: () => { retreat(w); draw(); } }, '후퇴'));
  const decorate = el('button', { type: 'button', className: 'decorate', hidden: true, onclick: () => deco() }, '꾸미기');
  let tab: Tab | null = 'log';
  const bar = tabs<Tab>({ map: '지도', log: '일지', info: '내 정보' }, (k) => { tab = tab === k ? null : k; show(); }); // 한 번 더 누르면 접힌다
  const gears = SPEEDS.map(([name, s, i]) => el('button', { type: 'button', className: 'ic', 'aria-label': name, title: name, onclick: () => { speed = s; show(); } }, icon(i)));
  const journal = el('ul', { className: 'journal' });
  const map = el('ul', { className: 'atlas' });
  const bars = keys(NEEDS).map((n) => ({ n, bar: el('meter', { min: 0, max: 100, low: LOW, high: LOW, optimum: 100, 'aria-label': NEEDS[n] }) }));
  const ties = el('ul', { className: 'ties' });
  const news = el('ul', { className: 'news' });
  const newsHead = el('h2', {}, '요즘 들은 소문');
  const goal = el('select', { 'aria-label': '인생 목표' }, ...keys(GOALS).map((g) => el('option', { value: g, selected: g === hero.goal }, GOALS[g].name)));
  const growth = el('p');
  const kit = el('p');
  const homeBox = el('div', { className: 'home' });
  let widen = false; // 「…으로 늘리기」를 눌러 드는 것을 펼쳤다
  const stats = el('div', { className: 'stats' });
  const goalNote = el('small', {}, GOALS[hero.goal].note);
  goal.onchange = () => { hero.goal = goal.value as Goal; goalNote.textContent = GOALS[hero.goal].note; save(); };
  // 겉모습 바꾸기. 펼친 동안만 고르는 칸을 그린다. 싸우는 중에는 못 바꾼다
  const face = el('img', { src: view.face(wearOf(hero)), alt: '' });
  let dressing = false;
  const dress = el('button', { type: 'button', className: 'dress', onclick: () => { dressing = !dressing; draw(); } });
  const looks = el('div', { className: 'looks' });
  const info = el('div', { className: 'info' },
    el('div', { className: 'card' }, face, el('div', {}, el('b', {}, hero.name), el('small', {}, JOBS[hero.job].name), el('small', {}, hero.traits.map((t) => TRAITS[t].name).join(', ')))),
    dress, looks,
    ...bars.map(({ n, bar }) => el('div', { className: 'row' }, el('span', { className: 'label' }, NEEDS[n]), bar)),
    el('h2', {}, '스탯'), growth, stats, kit,
    el('h2', {}, '내 집'), homeBox,
    el('h2', {}, '인생 목표'), goal, goalNote,
    el('h2', {}, '던전 작전'), planBox(w, save),
    el('h2', {}, '마을 사람들과의 사이'), ties, newsHead, news);
  const panel = el('div', { className: 'body' }, map, journal, info);
  const sheetBox = el('section', { className: 'sheet' }, el('div', { className: 'bar' }, bar.bar, el('div', { className: 'gears', role: 'group', 'aria-label': '시간' }, ...gears)), panel);
  // ── 카메라 ──
  const back = el('button', { type: 'button', hidden: true, onclick: () => view.home() }, '나에게');
  const eye = el('div', { className: 'eye', role: 'group', 'aria-label': '화면' },
    el('button', { type: 'button', 'aria-label': '가까이 보기', onclick: () => view.zoom(1.3) }, '+'),
    el('button', { type: 'button', 'aria-label': '멀리 보기', onclick: () => view.zoom(1 / 1.3) }, '−'), back);
  view.home();
  const box = el('div', { className: 'play' }, top, lows, eye, el('div', { className: 'low' }, toast, duel, queue, decorate, aims), sheetBox);

  function show(): void {
    bar.show(tab as Tab);
    map.hidden = tab !== 'map';
    journal.hidden = tab !== 'log';
    info.hidden = tab !== 'info';
    document.body.classList.toggle('folded', !tab);
    gears.forEach((b, i) => b.setAttribute('aria-pressed', String(SPEEDS[i][1] === speed)));
  }
  let hush = 0;
  function tell(text: string): void {
    toast.textContent = text;
    toast.hidden = false;
    clearTimeout(hush);
    hush = setTimeout(() => (toast.hidden = true), 2200 + text.length * 70);
  }
  function save(): void {
    if (held || edit || saves.save(slot, w) || warned) return; // 꾸미는 중(값을 안 낸 초안)은 저장하지 않는다
    warned = true;
    tell('저장하지 못했어요. 이 창을 닫으면 지금까지 한 일이 사라져요.');
  }

  // ── 누르기 ──
  let menu: HTMLElement | null = null;
  let edit: ReturnType<typeof createEdit> | null = null; // 꾸미는 중
  function close(): void {
    if (edit) { edit.quit(); edit = null; view.home(); } // 어떤 길로 닫히든 그만두기와 같다
    menu?.remove();
    menu = null;
  }
  // 꾸미기를 연다. 열려 있는 동안 시간이 멈춘다(menu)
  function deco(): void {
    if (!ours(my.place) || w.fight) return;
    close();
    edit = createEdit(w, view, my.place as Floor, { done: () => { edit = null; close(); view.ghost(null, true); view.home(); save(); draw(); } });
    menu = edit.panel;
    root.append(menu);
    if (!tab) { tab = 'log'; show(); } // 접힌 채면 넓은 화면에서 서랍이 오른쪽 단추를 가린다(아래 칸은 .decor가 숨긴다)
  }
  function give(no: string | null): void {
    if (no) tell(no);
    drawQueue();
  }
  function open(x: number, y: number, title: string, note: string, t: Target, more = '', feeling = ''): void {
    const list = el('div', { className: 'menu', role: 'menu' }, el('p', {}, el('b', {}, title), note ? el('small', {}, note) : null), feeling ? el('p', { className: 'mind' }, el('small', {}, feeling)) : null, more ? el('p', { className: 'mind' }, el('small', {}, more)) : null,
      'f' in t && t.f.kind === 'stall' ? el('button', { type: 'button', role: 'menuitem', onclick: () => { close(); prep('stall'); } }, '던전 준비하기') : null,
      'f' in t && t.f.item && (t.f.kind === 'bed' || t.f.kind === 'pot') ? el('button', { type: 'button', role: 'menuitem', onclick: () => deco() }, '꾸미기') : null,
      ...choices(w, t).map((c) => el('button', { type: 'button', role: 'menuitem', disabled: !!c.why, onclick: () => { close(); give(order(w, c.order)); } }, c.text, c.why || c.feel ? el('small', {}, c.why || c.feel) : null)),
      'p' in t ? el('button', { type: 'button', role: 'menuitem', onclick: () => { close(); view.follow(t.p.id); } }, '따라가며 보기') : null);
    close(); // 꾸미기나 다른 창이 열려 있었으면 먼저 닫는다
    menu = el('div', { className: 'veil' }, list);
    menu.onpointerdown = (e) => { if (e.target === menu) { e.preventDefault(); close(); } };
    root.append(menu);
    list.style.left = `${Math.max(8, Math.min(innerWidth - list.offsetWidth - 8, x + 10))}px`;
    list.style.top = `${Math.max(8, Math.min(innerHeight - list.offsetHeight - 8, y - list.offsetHeight / 2))}px`;
    list.querySelector('button')?.focus({ preventScroll: true });
  }
  // 바람 칸을 누르면: 무엇을 바라는지, 하러 가기, 접기. 열려 있는 동안 시간이 멈춘다(menu)
  function wish(i: number, at: HTMLElement): void {
    const a = w.aims.cells[i];
    if (!a) return;
    const no = aimWhy(w, a);
    const list = el('div', { className: 'menu', role: 'menu' }, el('p', {}, el('b', {}, wantText(a))), el('p', { className: 'mind' }, el('small', {}, `이루면 은화 ${PAY[AIMS[a.k].size]}닢 · ${leftOf(w, a)}`)),
      el('button', { type: 'button', role: 'menuitem', disabled: !!no, onclick: () => { close(); give(pursue(w, i)); } }, '하러 가기', no ? el('small', {}, no) : null),
      el('button', { type: 'button', role: 'menuitem', onclick: () => { close(); folded = i; fold(w, i); save(); draw(); } }, '바람 접기'));
    close();
    menu = el('div', { className: 'veil' }, list);
    menu.onpointerdown = (e) => { if (e.target === menu) { e.preventDefault(); close(); } };
    root.append(menu);
    const r = at.getBoundingClientRect();
    list.style.left = `${Math.max(8, Math.min(innerWidth - list.offsetWidth - 8, r.left))}px`;
    list.style.top = `${Math.max(8, r.top - list.offsetHeight - 8)}px`;
    list.querySelector('button')?.focus({ preventScroll: true });
  }
  // 던전 준비. 시장에서 사고, 지도에서 열었으면 그다음 던전으로 간다
  function prep(from: 'stall' | 'map'): void {
    const stall = w.furn.find((f) => f.kind === 'stall')!;
    const list = prepPanel(w, from, (p: Pack | null, go: boolean) => {
      close();
      const no = p ? order(w, { k: 'prep', f: stall.id, pack: p }) : null;
      give(no ?? (go ? order(w, { k: 'go', to: 'cave1' }) : null));
    });
    close(); // 꾸미기나 다른 창이 열려 있었으면 먼저 닫는다
    menu = el('div', { className: 'veil' }, list);
    menu.onpointerdown = (e) => { if (e.target === menu) { e.preventDefault(); close(); } };
    root.append(menu);
    list.querySelector<HTMLButtonElement>('[data-k="buy"]:not(:disabled), [data-k="go"], [data-k="no"]')?.focus({ preventScroll: true });
  }
  // 지금 벌어진 일과 가 보기
  function happening(): HTMLElement[] {
    const on = w.ev.on;
    const K = on && on.step !== 'hint' && EVENTS[on.k];
    if (!K) return [];
    const line = el('p', { className: 'stack' }, el('b', {}, K.title(w)[0]), el('small', {}, on.step === 'act' ? '수습하는 중이에요.' : '가 보면 어떻게 할지 고를 수 있어요.'));
    return on.step === 'on' ? [line, el('button', { type: 'button', onclick: () => { close(); give(order(w, { k: 'look' })); } }, '가 보기')] : [line];
  }
  // 일이 벌어지거나 새 사람이 오면 위쪽에 작은 카드를 띄운다. 시간은 안 멈추고 8초 뒤 저절로 닫힌다
  let told: On | null = null;
  let card: HTMLElement | null = null;
  let cardOn: On | null = null; // 벌어진 일의 카드면 그 일
  let shut = 0;
  function drop(): void { card?.remove(); card = cardOn = null; clearTimeout(shut); }
  function pop(title: string, sub: string, go: () => void, on: On | null = null): void {
    drop();
    card = el('div', { className: 'happen', role: 'status' }, el('b', {}, title), sub ? el('small', {}, sub) : null,
      el('div', {}, el('button', { type: 'button', onclick: () => { drop(); go(); } }, '가 보기'), el('button', { type: 'button', onclick: () => drop() }, '나중에')));
    cardOn = on;
    root.append(card);
    shut = setTimeout(drop, 8000);
  }
  function alert(on: On): void {
    const K = EVENTS[on.k];
    if (K) pop(K.title(w)[0], '', () => give(order(w, { k: 'look' })), on); else drop();
  }
  // 새 사람: 마을에 있으면 따라가며 보고, 다른 곳이면 마을로 간다
  let comers = Object.keys(w.came).length;
  function arrived(id: Npc): void {
    const c = CAST[id];
    pop('새 사람이 마을에 왔어요!', `${c.title} ${c.name}`, () => (me(w)!.place === 'village' ? view.follow(id) : give(order(w, { k: 'go', to: 'village' }))));
  }
  // 떠나는 사람: 마을에 있으면 따라가며 본다
  let away = Object.keys(w.gone) as Npc[];
  function returned(id: Npc): void {
    const n = CAST[id].name;
    pop(`${J(n, '이', '가')} 돌아왔어요!`, CAST[id].title ? `${CAST[id].title} ${n}` : '', () => (me(w)!.place === 'village' ? view.follow(id) : give(order(w, { k: 'go', to: 'village' }))));
  }
  function departed(id: Npc): void {
    const n = CAST[id].name;
    pop(`${J(n, '이', '가')} 마을을 떠나요.`, CAST[id].title ? `${CAST[id].title} ${n}` : '', () => (me(w)!.place === 'village' ? view.follow(id) : give(order(w, { k: 'go', to: 'village' }))));
  }
  // 마을 살림: 지금 얼마나 컸고 무엇을 하면 되는지
  function ledger(): void {
    const s = status(w);
    const list = el('div', { className: 'menu ledger', role: 'dialog', 'aria-label': '마을 살림' },
      el('p', {}, el('b', {}, s.name), el('small', {}, `살림 ${w.town.good}`)),
      ...happening(),
      ...[s.next ? `살림이 ${s.left} 더 모이면 ${J(s.next, '이', '가')} 돼요.` : '더 커질 데가 없을 만큼 컸어요.', w.town.due ? '아침 9시부터 게시판 앞에 모여 무엇을 지을지 정해요.' : '', s.site, s.next ? '이웃들이 일해서 날마다 조금씩 올라요. 은화나 밭에서 거둔 것을 곳간에 보태면 더 빨리 커져요.' : ''].filter(Boolean).map((t) => el('p', {}, t)),
      el('button', { type: 'button', onclick: () => close() }, '닫기'));
    close(); // 꾸미기나 다른 창이 열려 있었으면 먼저 닫는다
    menu = el('div', { className: 'veil' }, list);
    menu.onpointerdown = (e) => { if (e.target === menu) { e.preventDefault(); close(); } };
    root.append(menu);
    list.querySelector('button')?.focus({ preventScroll: true });
  }
  // 동료가 위험하면 시간을 멈추고 묻는다. 고를 때까지 닫히지 않는다
  function ask(): void {
    const id = w.plea!;
    const text = (a: Answer) => (a === 'potion' ? `${ANSWERS[a]} · ${w.potion}병` : ANSWERS[a]);
    const list = el('div', { className: 'menu ask', role: 'alertdialog', 'aria-label': `${J(nameOf(id), '이', '가')} 위험해요` },
      el('p', {}, el('b', {}, `${J(nameOf(id), '이', '가')} 위험해요!`), el('small', {}, `체력 ${Math.ceil(hpOf(w, id))}/${maxHpOf(w, id)}`)),
      ...(Object.keys(ANSWERS) as Answer[]).map((a) => { const no = pleaWhy(w, a); return el('button', { type: 'button', disabled: !!no, onclick: () => { if (answer(w, a)) { close(); draw(); } } }, text(a), no ? el('small', {}, no) : null); }));
    close(); // 꾸미기나 다른 창이 열려 있었으면 먼저 닫는다
    menu = el('div', { className: 'veil' }, list);
    root.append(menu);
    list.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true });
  }
  // 던전의 상자 앞, 주인의 방 앞, 은화 나누기, 동료끼리 다툼에서 시간을 멈추고 묻는다
  function den(): void {
    const [title, more] = titleOf(w);
    const list = el('div', { className: 'menu ask', role: 'alertdialog', 'aria-label': title },
      el('p', { className: 'stack' }, el('b', {}, title), el('small', {}, more)),
      ...(Object.entries(options(w)) as [Choice, string][]).map(([c, text]) => { const no = blocked(w, c); const small = no ?? hint(w, c); return el('button', { type: 'button', disabled: !!no, onclick: () => { if (choose(w, c)) { close(); draw(); } } }, text, small ? el('small', {}, small) : null); }));
    close(); // 꾸미기나 다른 창이 열려 있었으면 먼저 닫는다
    menu = el('div', { className: 'veil' }, list);
    root.append(menu);
    list.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true });
  }
  function press(x: number, y: number): void {
    if (edit) return edit.tap();
    const { p, f: id, exit, foe } = view.hit(w, x, y);
    const q = w.foes.find((f) => f.id === foe);
    if (q) return open(x, y, FOES[q.kind].name, `체력 ${q.hp}/${FOES[q.kind].hp}`, { foe: q });
    if (p) return open(x, y, nameOf(p.id), level(rel(w, 'me', p.id)), { p }, p.id === 'me' ? '' : [newly(w, p.id), far(w, p.id), mind(w, p.id)].filter(Boolean).join(' '), p.id === 'me' ? '' : mood(w, p.id).text); // 새로 왔는지, 기분과 속마음
    const f = w.furn.find((q) => q.id === id);
    if (f && choices(w, { f }).length) { const [name, note] = label(w, f) ?? [KINDS[f.kind].name, '']; return note.length > 10 ? open(x, y, name, '', { f }, note) : open(x, y, name, note, { f }); }
    if (exit) return open(x, y, exit === 'upstairs' || my.place === 'upstairs' ? '계단' : indoor(my.place) ? '문' : placeName(w, exit), '', { exit });
    const g = view.floor(x, y);
    if (!g) return;
    view.mark(g.x, g.z);
    give(walkHere(w, Math.floor(g.x), Math.floor(g.z)));
  }
  let from: [number, number] | null = null;
  // 한 손가락으로 끌면 화면이 움직이고, 두 손가락이면 확대·축소한다
  const fingers = new Map<number, [number, number]>();
  let drag = false;
  let pinched = false; // 두 손가락을 쓴 뒤에는 다 뗄 때까지 밀지 않는다
  const gap = () => { const [a, b] = [...fingers.values()]; return Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])); };
  const down = (e: PointerEvent) => {
    if (e.button !== 0) return;
    if (e.isPrimary) { fingers.clear(); drag = pinched = false; } // 놓친 손가락이 남아 있지 않게
    canvas.setPointerCapture(e.pointerId); // 화면 밖에서 떼도 안다
    if (edit && e.isPrimary && edit.down(e)) return; // 물건을 잡았다. 화면은 밀지 않는다
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (fingers.size > 1) pinched = true;
    from = pinched ? null : [e.clientX, e.clientY];
  };
  const move = (e: PointerEvent) => {
    if (edit?.busy()) return edit.move(e);
    const old = fingers.get(e.pointerId);
    if (!old) return;
    if (!pinched && !drag) {
      if (!from || Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 12) return;
      drag = true;
      from = null;
    }
    const was = fingers.size === 2 ? gap() : 0;
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (was) view.zoom(gap() / was);
    else if (!pinched) view.pan(...old, e.clientX, e.clientY);
  };
  const lift = (e: PointerEvent) => { edit?.up(e); fingers.delete(e.pointerId); };
  const wheel = (e: WheelEvent) => { e.preventDefault(); view.zoom(Math.exp(-e.deltaY * (e.deltaMode ? 33 : 1) * 0.0015)); };
  // pointerup이 아니라 click에서 연다. 손을 뗄 때 열면 그 손짓이 방금 뜬 메뉴까지 누른다
  const up = (e: MouseEvent) => { if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 12) press(e.clientX, e.clientY); from = null; };
  const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  const hide = () => { if (document.hidden) save(); };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);
  canvas.addEventListener('wheel', wheel, { passive: false });
  canvas.addEventListener('click', up);
  addEventListener('keydown', key);
  document.addEventListener('visibilitychange', hide);

  // ── 그리기 ──
  // 값이 바뀐 것만 다시 그린다
  const seen = new Map<string, string>();
  const changed = (k: string, v: string) => seen.get(k) !== v && !!seen.set(k, v);
  function drawQueue(): void {
    const names = w.orders.map((o) => nameOfOrder(w, o));
    if (changed('queue', names.join('|'))) refill(queue, ...names.map((n, i) => el('button', { type: 'button', 'data-k': `q${i}`, 'aria-label': `${n} 취소`, onclick: () => { cancel(w, i); drawQueue(); } }, `${n} ✕`)));
  }
  // 바람 줄. 이룬 칸은 2초 동안 ✓를 보이고 비운다
  let had: string[] = [];
  let folded = -1; // 방금 내가 접은 칸
  const shown: number[] = [0, 0, 0]; // 칸마다 ✓를 거두는 때
  function drawAims(): void {
    const now = performance.now();
    const keyOf = (i: number) => { const a = w.aims.cells[i]; return a ? `${a.k}:${a.to ?? ''}:${a.day}` : ''; };
    const keys3 = w.aims.cells.map((_, i) => keyOf(i));
    keys3.forEach((k, i) => { if (had[i] && !k && i !== folded) shown[i] = now + 2000; });
    had = keys3;
    folded = -1;
    const v = JSON.stringify([keys3, w.day, shown.map((t) => t > now)]);
    if (!changed('aims', v)) return;
    if (shown.some((t) => t > now)) setTimeout(() => draw(), 2100);
    if (!keys3.some(Boolean) && !shown.some((t) => t > now)) { refill(aims, el('p', { className: 'empty' }, EMPTY)); return; }
    refill(aims, ...w.aims.cells.map((a, i) => {
      if (!a) return el('button', { type: 'button', disabled: true, className: shown[i] > now ? 'won' : 'empty', 'aria-label': shown[i] > now ? '이룬 바람' : '빈 칸' }, shown[i] > now ? '✓' : '');
      const b: HTMLElement = el('button', { type: 'button', onclick: () => wish(i, b) }, el('i', { 'aria-hidden': 'true' }, ICON[AIMS[a.k].g]), el('span', {}, cellText(a), el('small', {}, leftOf(w, a))));
      return b;
    }));
  }
  function draw(): void {
    drawAims();
    const at = `${SEASON[seasonOf(w.day)].name} ${w.day}일째 ${clock(w)}${SKY_MARK[skyOf(w)]}`;
    if (changed('time', at)) time.textContent = at;
    const hp = w.hurt ? '다쳐서 쉬는 중' : wild(my.place) || w.hp < maxHp(w) ? `체력 ${Math.ceil(w.hp)}/${maxHp(w)}` : '';
    if (changed('gold', w.gold + hp)) gold.textContent = `은화 ${w.gold}닢${hp && ` · ${hp}`}`;
    const s = status(w);
    if (changed('town', s.name + s.part)) { town.textContent = s.name; fill.style.width = `${s.part * 100}%`; }
    if (changed('potion', [w.potion, w.hp < maxHp(w)].join())) { bottle.textContent = `물약 ${w.potion}`; bottle.disabled = !w.potion || w.hp >= maxHp(w); }
    duel.hidden = !w.fight;
    if (w.fight) {
      const { guard: g, cool } = w.fight;
      const t = g ? `지키는 중 ${Math.ceil(g)}` : cool ? `지키기 ${Math.ceil(cool)}` : '지키기';
      if (changed('guard', t)) { shield.textContent = t; shield.disabled = cool > 0; }
    }
    const low = keys(NEEDS).filter((n) => my[n] < LOW).map((n) => COMPLAINT[n]);
    if (changed('low', low.join())) needs.replaceChildren(...low.map((t) => el('span', {}, t)));
    drawQueue();
    decorate.hidden = !ours(my.place) || !!w.fight || !!edit;
    const last = w.log[0]; // 새 것이 앞에 있다
    if (last && changed('log', `${w.log.length}${last.day}${last.at}${last.text}`)) journal.replaceChildren(...w.log.map((l) => el('li', { className: l.tone > 0 ? 'good' : l.tone < 0 ? 'bad' : '' }, el('small', {}, `${l.day}일째 ${l.at}`), l.text)));
    if (tab === 'map') {
      const a = atlas(w);
      if (changed('map', a.map((x) => x.to + x.why).join() + (w.ev.name ?? ''))) map.replaceChildren(...a.map(({ to, why }) => el('li', {}, el('button', { type: 'button', disabled: !!why, onclick: () => (to === 'cave1' && !wild(my.place) ? prep('map') : give(order(w, { k: 'go', to }))) }, placeName(w, to), why ? el('small', {}, why) : null))));
    }
    if (tab !== 'info') return;
    if (w.fight) dressing = false;
    if (changed('look', JSON.stringify([wearOf(hero), w.closet, !!w.fight, dressing]))) {
      face.src = view.face(wearOf(hero));
      dress.textContent = dressing ? '다 됐어요' : '겉모습 바꾸기';
      dress.disabled = !!w.fight;
      dress.title = w.fight ? '싸우는 중에는 바꿀 수 없어요.' : '';
      looks.hidden = !dressing;
      refill(looks, ...(dressing ? lookPanel(hero, view, (c) => { Object.assign(hero, c); save(); draw(); }, w.closet) : []));
    }
    const bag = crops.filter((c) => w.farm.bag[c]).map((c) => `${CROPS[c].name} ${w.farm.bag[c]}`).join(', ');
    const arm = (k: 'weapon' | 'armor') => `${GEAR[w.gear[k]]}${w.gear[k] ? tired(WEAR - wornOf(w, 'me', k)) : ''}`;
    if (changed('kit', JSON.stringify([w.gear, w.worn, w.potion, w.lunch, bag]))) kit.textContent = `무기 ${arm('weapon')} · 갑옷 ${arm('armor')} · 물약 ${w.potion}병 · 도시락 ${w.lunch}개${bag && ` · 거둔 것: ${bag}`}`;
    if (changed('home', JSON.stringify([w.home, w.day, w.gold, w.mats, w.town.stage, friendsOf(w).length, widen]))) {
      const tier = w.home.tier;
      const need = lacks(w);
      const have = (Object.keys(MATS) as Mat[]).filter((k) => w.mats[k]).map((k) => `${MATS[k].name} ${w.mats[k]}${MATS[k].unit}`);
      refill(homeBox,
        el('p', {}, TIERS[tier - 1].name),
        w.home.build ? el('p', {}, w.day < w.home.build ? '내일 친구들이 집을 늘리러 와요.' : '오늘 집을 늘리는 날이에요.')
          : need ? el('button', { type: 'button', className: 'widen', 'aria-expanded': widen, onclick: () => { widen = !widen; draw(); } }, `${J(TIERS[tier].name, '으로', '로')} 늘리기`) : null,
        ...(!w.home.build && need && widen ? [
          el('ul', {}, ...need.map((l) => el('li', { className: l.ok ? 'ok' : '' }, `${l.ok ? '✓' : '·'} ${l.text}`))),
          el('button', { type: 'button', className: 'widen', disabled: !canCommission(w), onclick: () => { if (commission(w)) { widen = false; save(); draw(); } } }, '맡기기'),
        ] : []),
        have.length ? el('p', {}, `가진 재료: ${have.join(' · ')}`) : null);
    }
    const more = spare(w);
    if (changed('stats', [w.lv, w.xp, more].join())) {
      growth.textContent = `${w.lv}레벨 · 경험치 ${w.xp}/${need(w.lv)}${more ? ` · 올릴 수 있는 스탯 ${more}` : ''}`;
      refill(stats, ...keys(STATS).map((s) => el('button', { type: 'button', 'data-k': s, disabled: !more, 'aria-label': `${STATS[s]} ${stat(w, s)}${more ? ', 올리기' : ''}`, onclick: () => { raise(w, s); save(); draw(); } }, `${STATS[s]} ${stat(w, s)}${more ? ' +' : ''}`)));
    }
    for (const { n, bar } of bars) bar.value = Math.round(my[n]);
    const mate = (id: Npc) => w.party.includes(id);
    const known = living(w).map((id) => ({ id, v: rel(w, 'me', id) })).sort((a, b) => +mate(b.id) - +mate(a.id) || b.v - a.v); // 동료가 맨 위
    const hurt = (id: Npc) => !!w.mates[id]?.hurt;
    const soup = (id: Npc) => hurt(id) && w.mates[id]!.soup !== w.mates[id]!.hurt; // 아직 스프를 가져다주지 않았다
    const heard = rumors(w);
    if (changed('news', heard.join())) { news.replaceChildren(...heard.map((s) => el('li', {}, s))); newsHead.hidden = news.hidden = !heard.length; }
    if (changed('ties', known.map((k) => k.id + level(k.v) + mate(k.id) + hurt(k.id) + soup(k.id)).join())) ties.replaceChildren(...known.map(({ id, v }) => el('li', {},
      el('img', { src: view.face(wearOf(sheet(w, id))), alt: '' }), nameOf(id),
      el('small', {}, (mate(id) ? '동료 · ' : '') + (hurt(id) ? '다쳐서 쉬는 중' : v ? level(v) : '아직 잘 몰라요')),
      soup(id) ? el('button', { type: 'button', onclick: () => give(order(w, { k: 'soup', to: id })) }, '스프 가져다주기') : null)));
  }
  let place = my.place;
  let day = morning(w);
  root.append(box);
  document.body.classList.add('playing');
  show();
  draw();
  if (calm) tell('▶ 단추를 누르면 시간이 흘러요.');
  else if (w.log.length < 2) tell('땅이나 물건, 사람을 눌러 보세요. 가만히 두면 알아서 지내요.');

  return {
    update(dt: number): void {
      const run = !menu && !held && speed > 0;
      let n = 0;
      if (run) [n, acc] = ticksFor(acc, dt, speed);
      while (n--) tick(w);
      if (w.plea && !menu) ask();
      if (w.ask && !menu) den();
      const on = w.ev.on;
      if (on?.step === 'on' && on !== told) { told = on; alert(on); }
      if (Object.keys(w.came).length > comers) { comers = Object.keys(w.came).length; arrived(Object.keys(w.came).at(-1) as Npc); }
      const gone = Object.keys(w.gone) as Npc[];
      if (gone.join() !== away.join()) { const out = gone.find((k) => !away.includes(k)); const back = away.find((k) => !gone.includes(k)); away = gone; if (out) departed(out); else if (back) returned(back); }
      if (card && ((cardOn && on?.step !== 'on') || w.ask)) drop(); // 벌어진 일이 끝났거나 묻는 창이 뜨면 닫는다
      if (w.note) { tell(w.note); w.note = ''; }
      if (my.place !== place) { place = my.place; if (place === 'meadow' && w.lv === 1 && !w.xp) tell('놔두면 알아서 괴물을 찾아 싸워요. 괴물을 누르면 그 녀석부터 쳐요.'); else if (place === 'cave1' && !w.party.length) tell('던전의 괴물은 강해요. 동료와 함께 오면 든든해요.'); canvas.animate([{ opacity: 0 }, { opacity: 1 }], 350); save(); }
      if (morning(w) !== day) { day = morning(w); save(); }
      // 시간이 멈췄으면 왜 멈췄는지 보인다
      const why = run ? '' : edit ? '꾸미는 동안 시간이 멈춰요' : !speed ? '시간이 멈춰 있어요' : menu || held ? '창을 닫으면 시간이 다시 흘러요' : '시간이 멈춰 있어요';
      if (changed('stop', why)) { stop.hidden = !why; stop.lastChild!.textContent = why; }
      // 꾸미는 동안 아래 칸을 가리고, 서랍 높이가 바뀌면 방을 남은 화면에 맞춘다
      const frame = edit ? edit.panel.className : '';
      const reframe = changed('frame', frame);
      if (reframe) { document.body.classList.toggle('decor', !!edit); document.body.classList.toggle('picking', frame.includes('pick')); }
      view.draw(w, dt, run);
      if (reframe && edit) view.room();
      back.hidden = !view.away();
      draw();
    },
    hold(v: boolean): void { held = v; close(); },
    end(): void {
      close();
      drop();
      box.remove();
      clearTimeout(hush);
      document.body.classList.remove('playing', 'folded', 'decor', 'picking');
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', lift);
      canvas.removeEventListener('pointercancel', lift);
      canvas.removeEventListener('wheel', wheel);
      canvas.removeEventListener('click', up);
      removeEventListener('keydown', key);
      document.removeEventListener('visibilitychange', hide);
    },
  };
}
