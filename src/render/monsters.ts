// 괴물 모델(Quaternius Animated Monster Pack, CC0 — tools/monsters.py가 뽑는다)
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import type { FoeKind } from '../data/foes';

type Kit = { scene: T.Object3D; clips: Record<string, T.AnimationClip> };
type KitName = 'slime' | 'bat' | 'skeleton' | 'dragon';
export type Monsters = Record<KitName, Kit>;

export async function loadMonsters(base: string): Promise<Monsters> {
  const load = async (name: string): Promise<Kit> => {
    const g = await new GLTFLoader().loadAsync(`${base}monsters/${name}.glb`);
    return { scene: g.scene, clips: Object.fromEntries(g.animations.map((c) => [c.name, c])) };
  };
  const [slime, bat, skeleton, dragon] = await Promise.all([load('slime'), load('bat'), load('skeleton'), load('dragon')]);
  return { slime, bat, skeleton, dragon };
}

// turn: 원래 모델이 앞으로 보게 돌리는 각, rest: 가만히 있을 때, walk: 걸을 때. 없는 동작은 rest로 갈음한다
type Look = { kit: KitName; size: number; lift: number; turn: number; high: number; tint?: Record<string, number>; rest: string; walk: string };
const LOOK: Record<FoeKind, Look> = {
  slime: { kit: 'slime', size: 0.34, lift: 0, turn: -Math.PI / 2, high: 0.95, tint: { Body: 0x4aa3dc }, rest: 'Idle', walk: 'Walk' },
  king: { kit: 'slime', size: 0.72, lift: 0, turn: -Math.PI / 2, high: 2.25, tint: { Body: 0xe07a9a }, rest: 'Idle', walk: 'Walk' },
  bat: { kit: 'bat', size: 0.26, lift: 0.55, turn: 0, high: 1.95, rest: 'Flying', walk: 'Flying' },
  skeleton: { kit: 'skeleton', size: 0.33, lift: 0, turn: 0, high: 2.05, rest: 'Idle', walk: 'Running' },
  captain: { kit: 'skeleton', size: 0.5, lift: 0, turn: 0, high: 3.1, tint: { Skeleton: 0xb5794a }, rest: 'Idle', walk: 'Running' }, // 녹슨 빛 큰 해골
  dragon: { kit: 'dragon', size: 0.85, lift: 0.45, turn: 0, high: 3.6, rest: 'Flying', walk: 'Flying' },
  // 깊은 층의 변종: 색과 크기만 바꾼다
  moss: { kit: 'slime', size: 0.37, lift: 0, turn: -Math.PI / 2, high: 1.05, tint: { Body: 0x6f8f3a }, rest: 'Idle', walk: 'Walk' },
  venom: { kit: 'bat', size: 0.28, lift: 0.55, turn: 0, high: 2.0, tint: { Main: 0x2f5a1c, Belly: 0x9acd32 }, rest: 'Flying', walk: 'Flying' },
  mossKing: { kit: 'slime', size: 0.8, lift: 0, turn: -Math.PI / 2, high: 2.5, tint: { Body: 0x55702a }, rest: 'Idle', walk: 'Walk' },
  dark: { kit: 'skeleton', size: 0.35, lift: 0, turn: 0, high: 2.15, tint: { Skeleton: 0x45414d }, rest: 'Idle', walk: 'Running' },
  knight: { kit: 'skeleton', size: 0.56, lift: 0, turn: 0, high: 3.4, tint: { Skeleton: 0x2c2833 }, rest: 'Idle', walk: 'Running' }, // 큰 검은 해골
  blaze: { kit: 'bat', size: 0.28, lift: 0.55, turn: 0, high: 2.0, tint: { Main: 0x9c2414, Belly: 0xffa030 }, rest: 'Flying', walk: 'Flying' },
  fire: { kit: 'slime', size: 0.4, lift: 0, turn: -Math.PI / 2, high: 1.1, tint: { Body: 0xe8572a }, rest: 'Idle', walk: 'Walk' },
  red: { kit: 'dragon', size: 0.98, lift: 0.5, turn: 0, high: 4.1, tint: { Main: 0x9a1a10, Belly: 0xe0a030 }, rest: 'Flying', walk: 'Flying' },
};
const ONCE = new Set(['Attack', 'Hit', 'Death']);
const crownMat = new T.MeshBasicMaterial({ color: 0xffd34d });
const spike = new T.ConeGeometry(0.05, 0.16, 4);

export type Beast = {
  root: T.Group; high: number;
  flash(k: number): void; // 맞으면 1, 시간이 지나며 0으로
  walk(on: boolean): void; attack(): void; hurt(): void; die(): void;
  update(dt: number): void;
  dispose(): void;
};
export function beast(kind: FoeKind, kits: Monsters): Beast {
  const L = LOOK[kind];
  const kit = kits[L.kit];
  const root = new T.Group();
  const body = clone(kit.scene);
  body.scale.setScalar(L.size);
  body.position.y = L.lift;
  body.rotation.y = L.turn;
  root.add(body);
  // 맞은 괴물만 빨개지게 재질을 하나씩 따로 둔다
  const mats: T.MeshLambertMaterial[] = [];
  body.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    o.castShadow = true;
    o.frustumCulled = false; // 뼈가 움직이면 원래 상자 밖으로 나간다
    const one = (src: T.Material) => {
      const s = src as T.MeshStandardMaterial;
      const m = new T.MeshLambertMaterial({ color: L.tint?.[s.name] ?? s.color, name: s.name });
      mats.push(m);
      return m;
    };
    o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material);
  });
  if (kind === 'king' || kind === 'mossKing') { // 왕관
    const crown = new T.Group();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const c = new T.Mesh(spike, crownMat);
      c.position.set(Math.sin(a) * 0.16, 0, Math.cos(a) * 0.16);
      crown.add(c);
    }
    crown.position.y = 1.47;
    crown.scale.setScalar(1.7);
    root.add(crown);
    root.updateMatrixWorld(true);
    body.getObjectByName('Head')?.attach(crown); // 머리를 따라 흔들린다
  }
  const mixer = new T.AnimationMixer(body);
  const acts: Record<string, T.AnimationAction> = {};
  let cur = '';
  let loop = L.rest; // 한 번 하는 동작이 끝나면 돌아갈 동작
  let dead = false;
  const play = (name: string) => {
    const clip = kit.clips[name] ?? kit.clips[L.rest];
    const a = (acts[name] ??= mixer.clipAction(clip));
    if (cur === name && !ONCE.has(name)) return;
    a.reset().setLoop(ONCE.has(name) ? T.LoopOnce : T.LoopRepeat, Infinity);
    a.clampWhenFinished = true;
    a.fadeIn(0.15).play();
    if (cur !== name) acts[cur]?.fadeOut(0.15);
    cur = name;
  };
  mixer.addEventListener('finished', () => { if (!dead) play(loop); });
  play(L.rest);
  return {
    root, high: L.high,
    flash(k) { for (const m of mats) m.emissive.setRGB(k, k * 0.35, k * 0.24); },
    walk(on) { const to = on ? L.walk : L.rest; if (to === loop) return; loop = to; if (!ONCE.has(cur)) play(to); },
    attack() { if (!dead) play('Attack'); },
    hurt() { if (!dead && kit.clips.Hit && cur !== 'Attack') play('Hit'); },
    die() { dead = true; play('Death'); },
    update(dt) { mixer.update(dt); },
    dispose() { mixer.stopAllAction(); for (const m of mats) m.dispose(); },
  };
}
