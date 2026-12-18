// 무엇을 얼마나 가까이 보는지. 그리는 것은 scene.ts가 한다. 저장하지 않는다
import { PLACES, type PlaceId } from '../data/places';
import { me, type Id, type Person, type World } from '../sim/world';

const ZOOM = 3; // 가장 먼 크기에서 가장 가까운 크기까지
export const indoor = (p: PlaceId) => p === 'home' || p === 'upstairs' || p === 'tavern';
export type Dims = [w: number, h: number]; // 지금 쓰는 크기(world.ts의 sizeOf). 내 집은 단계마다 다르다
const dimsOf = (p: PlaceId): Dims => [PLACES[p].w, PLACES[p].h];
// 그 방이 한눈에 들어오는 폭(칸)
const fit = ([w, h]: Dims, vw: number, vh: number) => { const n = w + h; return Math.max(n * 0.76, (n * 0.44 + 4.4) * (vw / vh)); };
// 화면에 들어오는 폭: 처음 크기, 가장 멀리, 가장 가까이. 바깥은 주점 하나가 들어오는 크기보다 멀어지지 않는다
export function widths(p: PlaceId, vw: number, vh: number, dims = dimsOf(p)): { base: number; far: number; near: number } {
  const far = fit(indoor(p) ? dims : dimsOf('tavern'), vw, vh);
  const base = Math.min(far, indoor(p) ? (vw < 600 ? 12.5 : far) : Math.max(13, 11.5 * (vw / vh)));
  return { base, far, near: far / ZOOM };
}

type Spot = { x: number; z: number };
export function lens() {
  let k = 1; // 처음 크기에서 몇 배로 당겼나
  let who: Id | null = null; // 따라가는 다른 사람
  let free: Spot | null = null; // 화면을 밀어서 머무는 자리
  let place: PlaceId | null = null;
  const home = () => { who = free = null; };
  const wide = (p: PlaceId, vw: number, vh: number, dims = dimsOf(p)) => { const { base, far, near } = widths(p, vw, vh, dims); return Math.max(near, Math.min(far, base / k)); };
  return {
    home,
    wide,
    still: () => !!free,
    away: () => !!(who || free),
    follow(id: Id): void { home(); if (id !== 'me') who = id; },
    // by: 1보다 크면 가까워진다. 끝에 닿은 뒤에는 더 쌓이지 않는다
    zoom(by: number, p: PlaceId, vw: number, vh: number, dims = dimsOf(p)): void {
      const { base, far, near } = widths(p, vw, vh, dims);
      k = base / Math.max(near, Math.min(far, wide(p, vw, vh, dims) / by));
    },
    // 방 한가운데에서 방 전체가 들어오게(꾸미기)
    room(p: PlaceId, vw: number, vh: number, [w, h] = dimsOf(p)): void {
      const { base, far } = widths(p, vw, vh, [w, h]);
      who = null;
      free = { x: w / 2, z: h / 2 };
      k = base / far;
    },
    // from: 지금 화면 한가운데. 이미 밀고 있으면 민 자리에서 잇는다
    pan(from: Spot, dx: number, dz: number, p: PlaceId, [w, h] = dimsOf(p)): void {
      const c = free ?? from;
      who = null;
      free = { x: Math.max(0, Math.min(w, c.x + dx)), z: Math.max(0, Math.min(h, c.z + dz)) };
    },
    // 지금 볼 곳. 내가 장소를 옮겼거나 따라가던 사람이 떠났으면 나에게 돌아온다
    target(w: World): Person | Spot | null {
      const m = me(w) ?? null;
      const q = who && w.people.find((p) => p.id === who);
      if ((m && place !== null && m.place !== place) || (who && (!q || q.hidden || q.place !== m?.place))) home();
      place = m?.place ?? null;
      return free ?? (who ? q! : m) ?? null;
    },
  };
}
