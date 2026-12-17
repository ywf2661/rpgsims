// 상황 대사: 지금 맞는 상황이 있으면 그 말을 먼저 한다. 같은 사람이 같은 상황의 말은 하루에 한 번
import { VOICE, type Npc } from '../data/folk';
import { TRAITS, type Trait } from '../data/hero';
import { wild } from '../data/places';
import { FRIEND_REPLY, SAD_SCENES, SCENE, SCENES, TRAIT_SCENE, type Scene } from '../data/scenes';
import { EVK } from './event';
import { HUNGRY, TIRED } from './live';
import { LINES, voiceOf } from './news';
import { has, hour, pick, type Person, type World } from './world';

// 그날 생긴 일을 적는다(열쇠: 'grew', 'friend:sera' 따위)
export const fact = (w: World, k: string) => { w.days[k] = w.day; };
const today = (w: World, k: string) => w.days[k] === w.day;
const evToday = (w: World, k: (typeof EVK)[number]) => { const t = w.ev.last[k]; return t !== undefined && Math.floor(t / 1440) + 1 === w.day; };

// p가 q에게 말할 때 맞는 상황(드문 것부터)
export function scenes(w: World, p: Person, q: Person): Scene[] {
  const h = hour(w);
  const ok: Record<Scene, boolean> = {
    friend: q.id === 'me' && today(w, `friend:${p.id}`),
    delve: today(w, `delve:${p.id}`),
    hurt: q.id !== 'me' && !!w.hurt,
    dry: evToday(w, 'dry'), slime: evToday(w, 'slime'), fire: evToday(w, 'fire'), theft: evToday(w, 'theft'),
    fixed: today(w, 'fixed'), built: today(w, 'built'), grew: today(w, 'grew'),
    field: p.place === 'farm', meal: p.place === 'tavern', out: wild(p.place),
    morning: h < 10, dusk: h >= 17 && h < 20, late: h >= 21,
    hungry: p.food < HUNGRY, sleepy: p.sleep < TIRED,
  };
  return SCENES.filter((s) => ok[s]);
}
// 오늘 아직 안 한 첫 상황의 말과 듣는 사람의 대답. 없으면 null
export function scene(w: World, p: Person, q: Person): { text: string; tone: 0 | 1; reply: string } | null {
  if (p.id === 'me') return null;
  const s = scenes(w, p, q).find((s) => !today(w, `said:${p.id}:${s}`));
  if (!s) return null;
  fact(w, `said:${p.id}:${s}`);
  const v = VOICE[p.id as Npc];
  const traits = (Object.keys(TRAITS) as Trait[]).filter((t) => has(w, p, t));
  const text = pick(w, [...SCENE[s][v], ...traits.flatMap((t) => TRAIT_SCENE[s]?.[t]?.[v] ?? [])]);
  const sad = SAD_SCENES.includes(s);
  return { text, tone: sad ? 0 : 1, reply: s === 'friend' ? FRIEND_REPLY : sad ? LINES.SAD[voiceOf(q.id)] : '' };
}
