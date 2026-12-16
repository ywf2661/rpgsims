// 시작하는 곳: 모델을 받고, 저장을 열고, 없으면 캐릭터를 만든다
import { loadModels } from './render/models';
import { createView } from './render/scene';
import { openSaves } from './save';
import { createWorld } from './sim/world';
import { createHero } from './ui/create';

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
  const view = createView($<HTMLCanvasElement>('#view'), $('#says'), await loadModels(import.meta.env.BASE_URL));
  gate.hidden = true;
  const saves = openSaves(localStorage);
  const slot = saves.last();
  const hero = await createHero($('#ui'), view);
  if (!hero) return;
  const w = createWorld(Date.now() | 0, hero);
  saves.save(slot, w);
  const frame = () => { view.draw(w, 0.016, true); requestAnimationFrame(frame); };
  frame();
}
start().catch((e) => { console.error(e); fail('게임을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.', true); });
