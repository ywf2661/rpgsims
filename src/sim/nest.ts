// 새 사람의 집: 온 지 사흘이 지난 새 사람에게 넓어진 땅의 빈 집터에 이웃들이 이틀 동안 집을 지어 주고, 다 지으면 이사한다
import { did } from './aim';
import { CAST, COMERS, VOICE, type Npc } from '../data/folk';
import { SITES, WIDE, siteDoor } from '../data/places';
import { SCENE } from '../data/scenes';
import { at, go, stop, walkTo } from './act';
import { note } from './news';
import { stayed } from './depart';
import { J, fact, has, hour, living, log, nameOf, opened, pick, say, type Furn, type Nest, type Person, type World } from './world';

const DAY = 1440;
const SETTLE = 3; // 마을에 온 지 이만큼 지나면 집을 지어 준다(날)
const [OPEN, SHUT] = [8, 17]; // 짓기 시작하고 망치질하는 때
const HELP = 240; // 내가 한 시간 거들면 앞당겨지는 시간(분)
const ID = 960; // 집터 i의 가구 id는 960+i

type Want = [score: number, name: string, act: () => boolean];

// 열린 땅의 집터 수(동쪽 셋, 앞쪽 둘)
export const sitesOpen = (w: World) => WIDE.slice(0, opened(w)).reduce((n, r) => n + r.sites.length, 0);
// 집터에 선 집과 그 주인
export function nestOf(w: World, f: Furn): [Npc, Nest] | null {
  if (f.kind !== 'cottage') return null;
  const id = (Object.keys(w.nest) as Npc[]).find((k) => w.nest[k]!.site === f.id - ID);
  return id ? [id, w.nest[id]!] : null;
}
// 짓는 모습. 0: 뼈대, 1: 지붕 없는 벽, 2: 다 지었다(가게 짓기와 같다)
export const nestPhase = (w: World, n: Nest): 0 | 1 | 2 => (n.in || w.t >= n.at + 2 * DAY ? 2 : w.t >= n.at + DAY ? 1 : 0);

// 짓기 시작한 집을 집터에 세운다. 그 자리에 있던 사람은 앞으로 비켜선다(저장을 열 때도 부른다)
export function raiseNests(w: World): void {
  for (const id of Object.keys(w.nest) as Npc[]) {
    const i = w.nest[id]!.site;
    if (w.furn.some((f) => f.id === ID + i)) continue;
    const [x, z] = SITES[i];
    w.furn.push({ id: ID + i, place: 'village', kind: 'cottage', x, z, r: 0, by: [null, null] });
    for (const p of w.people) {
      const [a, b] = at(p);
      if (p.place !== 'village' || a < x || a > x + 3 || b < z || b > z + 2) continue;
      stop(w, p);
      p.z = z + 3.5;
    }
  }
}

// 틱마다: 집이 필요한 새 사람에게 짓기 시작하고, 다 지은 집으로 이사시킨다
export function growNests(w: World): void {
  for (const id of Object.keys(w.nest) as Npc[]) {
    const n = w.nest[id]!;
    if (n.in || nestPhase(w, n) < 2) continue;
    n.in = true;
    if (w.gone[id]) continue; // 다 짓기 전에 떠났다. 빈집이 된다
    for (const p of w.people) if (p.id !== 'me' && w.furn.some((f) => f.id === ID + n.site && f.by.includes(p.id))) stop(w, p); // 망치질을 마친다
    const name = nameOf(id);
    log(w, `${J(name, '이', '가')} 새 집으로 이사했다.`, [id], 1);
    w.note = `${J(name, '이', '가')} 새 집으로 이사했어요!`;
    fact(w, 'moved');
    fact(w, `moved:${id}`);
    note(w, 'moved', id);
  }
  const h = hour(w);
  if (h < OPEN || h >= SHUT) return;
  const taken = Object.values(w.nest).map((n) => n!.site);
  for (const id of COMERS) {
    const came = w.came[id];
    if (w.nest[id] || came === undefined || w.day - came < SETTLE || !living(w).includes(id) || !stayed(w, id)) continue; // 눌러앉기로 한 사람에게만
    const empty = (Object.keys(w.nest) as Npc[]).find((k) => w.gone[k] && w.nest[k]!.in);
    if (empty) { // 떠난 사람의 빈집에 든다
      w.nest[id] = { site: w.nest[empty]!.site, at: w.t, in: true };
      delete w.nest[empty];
      log(w, `${J(nameOf(id), '이', '가')} 빈집에 이사했다.`, [id], 1);
      note(w, 'moved', id);
      continue;
    }
    const site = Array.from({ length: sitesOpen(w) }, (_, i) => i).find((i) => !taken.includes(i));
    if (site === undefined) return;
    w.nest[id] = { site, at: w.t, in: false };
    taken.push(site);
    log(w, `이웃들이 ${nameOf(id)}의 집을 짓기 시작했다.`, [id], 1);
    raiseNests(w);
  }
}

// ── 스스로 하는 일 ──
// 짓는 집에서 망치질하고, 이사한 날에는 한 번 집 앞에 와서 한마디 한다
export function nestWants(w: World, p: Person): Want[] {
  if (p.id === 'me' || p.place !== 'village') return [];
  const want: Want[] = [];
  const h = hour(w);
  if (h >= OPEN && h < SHUT) for (const f of w.furn) {
    const o = nestOf(w, f);
    const i = o && !o[1].in ? f.by.indexOf(null) : -1;
    if (i >= 0) want.push([34 + (has(w, p, 'kind') ? 8 : 0), 'build', () => go(w, p, f, i, { anim: 'use', dur: 8 })]);
  }
  if (h >= 9 && h < 19 && w.days.moved === w.day && w.days[`visit:${p.id}`] !== w.day) {
    const id = (Object.keys(w.nest) as Npc[]).find((k) => w.days[`moved:${k}`] === w.day && k !== p.id);
    if (id) want.push([60, 'visit', () => visit(w, p, id)]);
  }
  return want;
}
// 이사한 집 문 앞에 서서 집을 보며 한마디 한다. 사람마다 서는 자리가 다르다
function visit(w: World, p: Person, id: Npc): boolean {
  const [x, z] = siteDoor(w.nest[id]!.site);
  const k = Math.max(0, living(w).indexOf(p.id as Npc));
  if (!walkTo(w, p, [x - 2 + (k % 5), z + 1 + (k >= 5 ? 1 : 0)])) return false;
  p.steps.push({ k: 'stay', anim: 'talk', dur: 6, face: { x: x + 0.5, z: z - 1 }, start() {
    fact(w, `visit:${p.id}`);
    say(p, pick(w, SCENE.moved[VOICE[p.id as Npc]]), 3.2, id, 1);
  } });
  return true;
}
// 내가 짓는 일을 거든다(가게 짓기와 같다)
export function pitch(w: World, p: Person, f: Furn): boolean {
  const q = !f.by.includes(null) && w.people.find((o) => o.id === f.by[1]);
  if (q) stop(w, q);
  return go(w, p, f, f.by.indexOf(null), { anim: 'use', dur: 60, mins: true, done() {
    const o = nestOf(w, f);
    if (!o || o[1].in) return;
    o[1].at -= HELP;
    p.sleep = Math.max(0, p.sleep - 3);
    log(w, `${nameOf(o[0])}의 집 짓는 일을 거들었다.`, ['me'], 1);
    did(w, 'help');
  } });
}
// 짓는 집을 눌렀을 때의 이름과 설명
export function nestLabel(w: World, f: Furn): [name: string, note: string] | null {
  const o = nestOf(w, f);
  if (!o) return null;
  if (w.gone[o[0]] && o[1].in) return ['빈집', '아무도 살지 않아요.'];
  const name = `${CAST[o[0]].name}의 집`;
  if (o[1].in) return [name, `${J(CAST[o[0]].name, '이', '가')} 사는 집이에요.`];
  const d = Math.floor((o[1].at + 2 * DAY) / DAY) - Math.floor(w.t / DAY);
  return [name, d < 1 ? '오늘 안에 다 지어요.' : d === 1 ? '내일이면 다 지어요.' : '이틀 뒤면 다 지어요.'];
}
