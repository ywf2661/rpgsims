// 들어오는 사람(설계: 오고 가는 사람 6절)
import type { Npc } from '../data/folk';
import { GATE } from '../data/places';
import { person, type World } from './world';

// 마을 어귀에 나타나 마을 사람이 된다
export function come(w: World, id: Npc): void {
  w.came[id] = w.day;
  w.people.splice(w.people.findIndex((p) => p.id === 'me'), 0, person(id, 'village', GATE));
}
