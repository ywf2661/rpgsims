// 시작하는 곳: 모델을 받고, 저장을 열고, 없으면 캐릭터를 만든다
import { loadModels } from './render/models';
import { loadMonsters } from './render/monsters';
import { createView } from './render/scene';
import { openSaves } from './save';
import { come } from './sim/comer';
import { createWorld, type World } from './sim/world';
import { newAims } from './sim/aim';
import { createHero } from './ui/create';
import { createPlay } from './ui/play';
import { pickSlot } from './ui/slots';

const $ = <E extends HTMLElement>(s: string) => document.querySelector<E>(s)!;
const gate = $('#gate');
function fail(text: string, retry: boolean): void {
  gate.hidden = false;
  gate.querySelector('p')!.textContent = text;
  if (!retry) return;
  const b = document.createElement('button');
  b.textContent = '다시 불러오기';
  b.onclick = () => location.reload();
  gate.append(b);
}

async function start(): Promise<void> {
  if (!document.createElement('canvas').getContext('webgl2')) return fail('이 브라우저에서는 3D 화면을 볼 수 없어요.', false);
  const base = import.meta.env.BASE_URL;
  const [models, kits] = await Promise.all([loadModels(base), loadMonsters(base)]);
  const view = createView($<HTMLCanvasElement>('#view'), $('#says'), models, kits);
  gate.hidden = true;
  const saves = openSaves(() => localStorage);
  const ui = $('#ui');
  for (let slot = saves.last(); ; ) {
    const { w, broken } = saves.load(slot);
    const hero = w ? null : await createHero(ui, view, broken ? '저장한 내용이 깨져서 열 수 없어요. 새로 시작해 주세요.' : '');
    if (!w && !hero) { slot = (await pickSlot(ui, saves, null))!; continue; }
    saves.setLast(slot);
    slot = await live(w ?? Object.assign(createWorld(Date.now() | 0, hero), { aims: newAims() }), slot); // 새 판은 첫 저녁부터 바람이 있다
  }

  // 다른 칸을 고를 때까지 산다
  function live(w: World, slot: number): Promise<number> {
    saves.save(slot, w);
    if (import.meta.env.DEV) Object.assign(window, { __w: w, __v: view, __come: come }); // 화면 찍기 도구(tools/play-*.mjs)가 새 사람을 바로 오게 한다
    return new Promise((done) => {
      let on = true;
      const play = createPlay(ui, w, view, saves, slot, async () => {
        play.hold(true);
        const to = await pickSlot(ui, saves, slot);
        if (to === null) return play.hold(false);
        on = false;
        play.end();
        done(to);
      });
      let last = performance.now();
      const frame = (now: number) => {
        if (!on) return;
        play.update(Math.min(0.1, (now - last) / 1000));
        last = now;
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
  }
}
start().catch((e) => { console.error(e); fail('게임을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.', true); });
