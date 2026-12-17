// 캐릭터 만들기
import { DRAFT, GOALS, JOBS, NEEDS, SILVER_MAX, SILVER_MIN, SILVER_STEP, STATS, STAT_MAX, STAT_MIN, TRAITS, keys, left, problem, randomHero, type Color, type Hero } from '../data/hero';
import { wearOf } from '../data/looks';
import type { View } from '../render/scene';
import { el, refill, tabs } from './el';

const TABS = { job: '직업', trait: '성격', need: '욕구', stat: '스탯', goal: '목표' };
type Tab = keyof typeof TABS;
const PACE = [[-1, '천천히 줄어요'], [0, '보통'], [1, '빨리 줄어요']] as const;

// news: 처음에 알릴 말
export function createHero(root: HTMLElement, view: View, news = ''): Promise<Hero | null> {
  return new Promise((done) => {
    let h: Hero = structuredClone(DRAFT);
    let tab: Tab = 'job';
    let tried = false; // 시작을 눌러 본 뒤에만 빠진 것을 알린다
    let turn = 0.35;

    const name = el('input', { type: 'text', autocomplete: 'off', enterKeyHint: 'done', spellcheck: false, placeholder: '이름', 'aria-label': '이름' });
    name.oninput = () => { h.name = name.value; warn(); };
    name.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) name.blur(); };
    const dice = el('button', { type: 'button', onclick: () => { h = randomHero(Math.random); name.value = h.name; tried = false; draw(); } }, '무작위');
    const bar = tabs(TABS, (k) => { tab = k; draw(); });
    const panel = el('div', { className: 'panel', role: 'tabpanel' });
    const points = el('p', { className: 'points' });
    const error = el('p', { className: 'error', role: 'alert' });
    const box = el('form', { className: 'make' },
      el('div', { className: 'who' }, name, dice),
      bar.bar, panel, points, error,
      el('div', { className: 'foot' }, el('button', { type: 'button', onclick: () => end(null) }, '돌아가기'), el('button', { type: 'submit', className: 'go' }, '모험 시작')));
    box.onsubmit = (e) => {
      e.preventDefault();
      const no = problem(h);
      if (!no) return end({ ...h, name: h.name.trim() });
      tried = true;
      if (no.startsWith('이름')) name.focus();
      else { tab = h.traits.length < 2 || no.includes('성격') ? 'trait' : 'stat'; draw(); }
      warn();
    };

    const set = (change: Partial<Hero>) => { h = { ...h, ...change }; draw(); };
    // 고를 수 있는 단추 하나. 점수가 모자라면 눌리지 않는다
    const option = (k: string, on: boolean, change: Partial<Hero>, dim: boolean, ...kids: (Node | string)[]) =>
      el('button', { type: 'button', 'data-k': k, 'aria-pressed': on, className: dim ? 'dim' : '', disabled: !on && left({ ...h, ...change }) < 0, onclick: () => set(change) }, ...kids);
    const stepper = (k: string, label: string, shown: Node, down: Partial<Hero> | null, up: Partial<Hero> | null) => el('div', { className: 'row' },
      el('span', { className: 'label' }, label), shown,
      el('button', { type: 'button', 'data-k': `${k}-`, 'aria-label': `${label} 줄이기`, disabled: !down, onclick: () => down && set(down) }, '−'),
      el('button', { type: 'button', 'data-k': `${k}+`, 'aria-label': `${label} 늘리기`, disabled: !up || left({ ...h, ...up }) < 0, onclick: () => up && set(up) }, '+'));

    const PANEL: Record<Tab, () => (Node | string)[]> = {
      job: () => [
        el('div', { className: 'grid' }, ...keys(JOBS).map((job) => option(job, h.job === job, { job, outfit: job, hair: job }, false, el('b', {}, JOBS[job].name), el('small', {}, `주로 쓰는 스탯: ${STATS[JOBS[job].stat]}`)))),
        el('h2', {}, '옷 색'),
        el('div', { className: 'colors' }, ...([0, 1, 2, 3] as Color[]).map((color) => {
          const b = option(`c${color}`, h.color === color, { color }, false, el('img', { src: view.face(wearOf({ ...h, color })), alt: '' }));
          b.setAttribute('aria-label', `옷 색 ${color + 1}`);
          return b;
        })),
      ],
      trait: () => [
        el('p', { className: 'hint' }, '두 가지를 골라요. 서로 반대인 성격은 함께 고를 수 없어요.'),
        el('div', { className: 'grid' }, ...keys(TRAITS).map((t) => {
          const on = h.traits.includes(t);
          const clash = h.traits.includes(TRAITS[t].not);
          // 셋째를 누르면 먼저 고른 것이 빠진다. 반대 성격을 누르면 그것과 바뀐다
          const traits = on ? h.traits.filter((q) => q !== t) : [...h.traits.filter((q) => q !== TRAITS[t].not), t].slice(-2);
          return option(t, on, { traits }, clash, el('b', {}, TRAITS[t].name), el('small', {}, TRAITS[t].note));
        })),
      ],
      need: () => [
        el('p', { className: 'hint' }, '천천히 줄어들면 1점이 들고, 빨리 줄어들면 1점을 돌려받아요.'),
        ...keys(NEEDS).map((n) => el('div', { className: 'need' }, el('span', { className: 'label' }, NEEDS[n]),
          el('div', { className: 'seg' }, ...PACE.map(([v, text]) => option(`${n}${v}`, h.needs[n] === v, { needs: { ...h.needs, [n]: v } }, false, text))))),
      ],
      stat: () => [
        ...keys(STATS).map((s) => {
          const v = h.stats[s];
          const to = (n: number) => ({ stats: { ...h.stats, [s]: n } });
          return stepper(s, STATS[s], el('span', { className: 'pips', role: 'img', 'aria-label': `${STAT_MAX}점 가운데 ${v}점` }, ...Array.from({ length: STAT_MAX }, (_, i) => el('i', { className: i < v ? 'on' : '' }))), v > STAT_MIN ? to(v - 1) : null, v < STAT_MAX ? to(v + 1) : null);
        }),
        stepper('silver', '은화', el('span', { className: 'pips' }, `${h.silver}닢`), h.silver > SILVER_MIN ? { silver: h.silver - SILVER_STEP } : null, h.silver < SILVER_MAX ? { silver: h.silver + SILVER_STEP } : null),
      ],
      goal: () => [
        el('div', { className: 'grid one' }, ...keys(GOALS).map((g) => option(g, h.goal === g, { goal: g }, false, el('b', {}, GOALS[g].name), el('small', {}, GOALS[g].note)))),
        el('p', { className: 'hint' }, '나중에 바꿀 수 있어요.'),
      ],
    };
    function warn(): void {
      const no = problem(h);
      error.textContent = no && (tried || (no.startsWith('이름') && h.name.trim())) ? no : '';
    }
    function draw(): void {
      bar.show(tab);
      refill(panel, ...PANEL[tab]());
      points.textContent = `남은 점수 ${left(h)}`;
      warn();
    }

    // 끌면 돌아간다
    const canvas = document.querySelector<HTMLCanvasElement>('#view')!;
    const spin = (e: PointerEvent) => { if (e.buttons) turn += e.movementX * 0.012; };
    let alive = true;
    let last = performance.now();
    const frame = (now: number) => {
      if (!alive) return;
      view.pose(wearOf(h), turn, Math.min(0.1, (now - last) / 1000));
      last = now;
      requestAnimationFrame(frame);
    };
    function end(v: Hero | null): void {
      alive = false;
      canvas.removeEventListener('pointermove', spin);
      document.body.classList.remove('making');
      box.remove();
      view.poseEnd();
      done(v);
    }
    document.body.classList.add('making');
    canvas.addEventListener('pointermove', spin);
    root.append(box);
    draw();
    if (news) error.textContent = news;
    requestAnimationFrame(frame);
  });
}
