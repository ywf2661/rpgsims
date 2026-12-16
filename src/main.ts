import { loadModels } from './render/models';
import { createView } from './render/scene';
import { randomHero, JOBS, keys } from './data/hero';
import { tick, ticksFor } from './sim/live';
import { createWorld } from './sim/world';

const $ = <E extends HTMLElement>(s: string) => document.querySelector<E>(s)!;
async function start(): Promise<void> {
  const m = await loadModels(`${import.meta.env.BASE_URL}models.json`);
  const view = createView($<HTMLCanvasElement>('#view'), $('#says'), m);
  const q = new URLSearchParams(location.search);
  if (q.has('faces')) {
    $('#view').remove();
    document.body.style.overflow = 'auto';
    for (const job of keys(JOBS)) for (const color of [0, 1, 2, 3] as const) { const i = new Image(); i.src = view.face({ job, color }); document.body.append(i); }
    Object.assign(window, { __ok: 1 });
    return;
  }
  const w = createWorld(7, randomHero(((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(+(q.get('s') ?? 5))));
  const until = +(q.get('t') ?? 20) * 60;
  const place = q.get('p');
  for (let i = 0; i < 400000 && (w.t < until || (place && (w.people.at(-1)!.place !== place))); i++) tick(w);
  let acc = 0;
  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    let n: number;
    [n, acc] = ticksFor(acc, dt, 1);
    while (n--) tick(w);
    view.draw(w, dt, true);
    Object.assign(window, { __ok: 1 });
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
start().catch((e) => { document.body.append(String(e.stack)); });
