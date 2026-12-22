// 넓어지는 마을: 아직 안 연 땅의 숲, 막 걷어 낸 땅의 그루터기, 집터 말뚝, 쉼터(우물과 꽃밭)
// 나무가 많아서 InstancedMesh로 그린다. 열린 땅 수나 그루터기가 바뀌면 마을을 다시 만든다(wideKey)
import * as T from 'three';
import { PLACES, ROOM, TRAIL, WIDE } from '../data/places';
import { opened, opensAt, sizeOf, type World } from '../sim/world';
import { SNOW, box, color, seasonLook } from './props';

const DAY = 1440;
const STUMPS = 3; // 그루터기가 보이는 날 수
const GAP = 1.7; // 나무 사이
const LOW = 3.2; // 열린 땅에서 이만큼은 낮은 덤불만(카메라 쪽 나무가 마을을 가리지 않게)
// 그루터기가 보이는 땅의 차례. 없으면 -1
const stumpy = (w: World) => { const i = opened(w) - 1; return i >= 0 && w.t < opensAt(w.town.built[i].at) + STUMPS * DAY ? i : -1; };
export const wideKey = (w: World) => `${opened(w)}:${stumpy(w)}`;

// 열린 땅에 따라 깔 흙길(마을 바닥 그림이 함께 긋는다)
export function paths(w: World): [pts: number[][], wide: number][] {
  const n = opened(w);
  return [
    ...(n >= 1 ? [[[[31, 10], [31, 4]], 1.2], [[[36, 10], [36, 4]], 1.2], [[[36, 10], [36, 18]], 1.2], [[[33, 10], [32.5, 16.5], [30.5, 19.4]], 1.1]] as [number[][], number][] : []),
    ...(n >= 2 ? [[[[4, 17.5], [5, 22.5], [36, 22.5]], 1.3], [[[10, 22.5], [10, 27]], 1.2], [[[29, 22.5], [29, 27]], 1.2], [[[18, 22.5], [18.5, 29.4]], 1.1]] as [number[][], number][] : []),
  ];
}

export function buildWilds(w: World, root: T.Group): void {
  const { w: W, h: H } = PLACES.village;
  const [ow, oh] = sizeOf(w, 'village');
  const fresh = stumpy(w);
  const before = fresh > 0 ? WIDE[fresh - 1].size : ROOM; // 그루터기 땅은 이 바깥이고 [ow, oh] 안이다
  let s = 21;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  // 그루터기를 두지 않는 곳: 집터, 쉼터, 흙길 가까이
  const road = [...paths(w), [[[W + 1, TRAIL[1]], [14, TRAIL[1]]], 1.9] as [number[][], number]];
  const seg = (x: number, z: number, [ax, az]: number[], [bx, bz]: number[]) => { // 칸 한가운데 기준으로 선분까지
    [ax, az, bx, bz] = [ax + 0.5, az + 0.5, bx + 0.5, bz + 0.5];
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1)));
    return Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az));
  };
  const busy = (x: number, z: number) => WIDE.some((q) => [...q.sites.map(([a, b]): number[] => [a, b, 4, 4]), [...q.bench, 3, 2], q.spot].some(([a, b, c, d]) => x > a - 0.6 && x < a + c + 0.6 && z > b - 0.6 && z < b + d + 0.6))
    || road.some(([pts, wide]) => pts.slice(1).some((b, i) => seg(x, z, pts[i], b) < wide / 2 + 0.45));
  const trees: [number, number, number][] = [];
  const bushes: [number, number, number][] = [];
  const stumps: [number, number][] = [];
  for (let x = 0.5; x < W + 0.5; x += GAP) for (let z = 0.5; z < H + 0.5; z += GAP) {
    const [px, pz] = [x + (r() - 0.5) * 1.1, z + (r() - 0.5) * 1.1];
    const k = 0.85 + r() * 0.5;
    if (px >= ow + 0.3 || pz >= oh + 0.3) {
      const onTrail = px >= TRAIL[0] && pz > TRAIL[1] - 1 && pz < TRAIL[1] + 2.4;
      if (onTrail) continue;
      const near = Math.max(px - ow, pz - oh) < LOW || (px >= TRAIL[0] && pz > TRAIL[1] && pz < TRAIL[1] + 4.5); // 오솔길 앞(카메라 쪽)도 낮게
      (near ? bushes : trees).push([px, pz, k]);
    } else if (fresh >= 0 && (px >= before[0] || pz >= before[1]) && px < W - 0.5 && !busy(px, pz)) stumps.push([px, pz]);
  }
  // 숲
  const look = seasonLook(w);
  const leaf = look.leaves.map((c) => new T.Color(c));
  const many = (geo: T.BufferGeometry, mat: T.Material, n: number, set: (o: T.Object3D, i: number) => void, tint?: boolean) => {
    if (!n) return;
    const im = new T.InstancedMesh(geo, mat, n);
    const o = new T.Object3D();
    for (let i = 0; i < n; i++) {
      o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1);
      set(o, i);
      o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
      if (tint) im.setColorAt(i, leaf[Math.floor(r() * leaf.length)]);
    }
    im.castShadow = true;
    im.receiveShadow = true;
    root.add(im);
  };
  const ball = new T.IcosahedronGeometry(1, 1);
  const green = new T.MeshLambertMaterial({ color: 0xffffff });
  const bark = color(0x6e4a2f);
  many(new T.BoxGeometry(0.3, 1, 0.3), bark, trees.length, (o, i) => { const [x, z, k] = trees[i]; o.position.set(x, 0.85 * k, z); o.scale.set(1, 1.7 * k, 1); });
  many(ball, green, trees.length, (o, i) => { const [x, z, k] = trees[i]; o.position.set(x, 2.3 * k, z); o.scale.setScalar(1.15 * k); o.rotation.y = i; }, true);
  many(ball, green, trees.length, (o, i) => { const [x, z, k] = trees[i]; o.position.set(x + 0.5 * k, 1.9 * k, z + 0.3 * k); o.scale.setScalar(0.75 * k); }, true);
  many(ball, green, bushes.length, (o, i) => { const [x, z, k] = bushes[i]; o.position.set(x, 0.2, z); o.scale.set(0.6 * k, 0.5 * k, 0.6 * k); o.rotation.y = i; }, true);
  if (look.snow) { // 잎 위의 눈
    many(ball, SNOW, trees.length, (o, i) => { const [x, z, k] = trees[i]; o.position.set(x, 2.3 * k + 0.48 * k, z); o.scale.set(k, 0.58 * k, k); });
    many(ball, SNOW, bushes.length, (o, i) => { const [x, z, k] = bushes[i]; o.position.set(x, 0.2 + 0.21 * k, z); o.scale.set(0.52 * k, 0.25 * k, 0.52 * k); });
  }
  // 그루터기와 쌓아 둔 통나무
  const wood = color(0x7a5232);
  many(new T.CylinderGeometry(0.2, 0.26, 0.32, 8), wood, stumps.length, (o, i) => { const [x, z] = stumps[i]; o.position.set(x, 0.16, z); o.rotation.y = i; });
  many(new T.CircleGeometry(0.19, 8), color(0xd8b07a), stumps.length, (o, i) => { const [x, z] = stumps[i]; o.position.set(x, 0.33, z); o.rotation.x = -Math.PI / 2; });
  if (fresh >= 0) {
    const [x, z] = WIDE[fresh].bench;
    for (let i = 0; i < 5; i++) { const log = new T.Mesh(new T.CylinderGeometry(0.17, 0.17, 1.6, 8), wood); log.rotation.z = Math.PI / 2; log.position.set(x + 4.2, 0.17 + (i > 2 ? 0.3 : 0), z + 0.4 + (i % 3) * 0.36 - (i > 2 ? 0.18 : 0)); log.castShadow = true; root.add(log); }
  }
  // 열린 땅의 집터와 쉼터
  const stone = color(0x8d8580);
  const timber = color(0x5d3a26);
  WIDE.slice(0, opened(w)).forEach((q) => {
    const [x, z, a, b] = q.spot;
    const g = new T.Group();
    g.position.set(x + a / 2, 0, z + b / 2);
    if (q.look === 'well') {
      for (let i = 0; i < 12; i++) { const t = (i / 12) * Math.PI * 2; box(0.42, 0.62, 0.26, Math.sin(t) * 0.72, 0.31, Math.cos(t) * 0.72, stone, g).rotation.y = t; }
      const water = new T.Mesh(new T.CircleGeometry(0.6, 16), color(0x3e6f8c));
      water.rotation.x = -Math.PI / 2;
      water.position.y = 0.45;
      g.add(water);
      for (const sx of [-0.8, 0.8]) box(0.12, 1.9, 0.12, sx, 0.95, 0, timber, g);
      box(1.8, 0.1, 0.1, 0, 1.85, 0, timber, g);
      for (const sz of [-0.38, 0.38]) box(2.1, 0.08, 0.85, 0, 2.12, sz, color(0x9a5a3a), g).rotation.x = sz > 0 ? -0.5 : 0.5;
      box(0.26, 0.24, 0.26, 0.15, 1.3, 0, color(0x8a6a44), g); // 두레박
    } else {
      box(a, 0.22, b, 0, 0.11, 0, timber, g);
      box(a - 0.2, 0.06, b - 0.2, 0, 0.23, 0, color(0x5b4632), g);
      const bloom = [0xf28cab, 0xfff1a8, 0xffffff, 0xd78cf2, 0xff9e5e].map(color);
      for (let i = 0; i < 26; i++) {
        const [fx, fz] = [(r() - 0.5) * (a - 0.5), (r() - 0.5) * (b - 0.5)];
        box(0.05, 0.3, 0.05, fx, 0.38, fz, color(0x4f7f3a), g).castShadow = false;
        box(0.2, 0.16, 0.2, fx, 0.56, fz, bloom[i % bloom.length], g);
      }
    }
    root.add(g);
  });
}
