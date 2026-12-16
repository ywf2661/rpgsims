// public/models.json과 village.json(Quaternius, CC0 — tools/pack.py가 만든다)을 three.js 물건으로 만든다
import * as T from 'three';
import type { Color } from '../data/hero';

type B64 = string;
type Vec = number[];
type Pack = {
  fps: number;
  bones: [name: string, parent: number, pos: Vec, quat: Vec, scale: Vec][];
  clips: Record<string, [frames: number, bones: Record<string, [pos: B64, quat: B64]>]>;
  chars: Record<string, Record<string, [pos: B64, normal: B64, uv: B64, joints: B64, weights: B64, index: B64]>>; // B: 몸, W: 무기
  props: Record<string, Record<string, [pos: B64, normal: B64, uv: B64, color: B64 | 0, index: B64]>>;
  tex: Record<string, string>;
};
export type Body = { root: T.Group; weapon?: T.Object3D; bone: Record<string, T.Bone>; mixer: T.AnimationMixer };
export type Models = {
  prop(name: string, x?: number, y?: number, z?: number, ry?: number, s?: number | [number, number, number]): T.Group;
  person(model: string, color?: Color): Body; // color: 옷 색
  clips: Record<string, T.AnimationClip>;
};

const SCALE = 0.62;
const bytes = (s: B64) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const s16 = (s: B64, k: number) => Float32Array.from(new Int16Array(bytes(s).buffer), (v) => v / k);
const s8 = (s: B64) => Float32Array.from(new Int8Array(bytes(s).buffer), (v) => v / 127);
const attr = (a: T.TypedArray, n: number) => new T.BufferAttribute(a, n);
const safe = (bone: string) => bone.replace('.', '_'); // 동작 트랙 이름에는 점을 못 쓴다

const HUE = [0, 120, 200, 280]; // 옷 색: 원래 그림의 색조를 이만큼 돌린다
// 살색은 그대로 두고 나머지 색조만 돌린 그림
function dye(src: T.Texture, color: Color, tan: boolean): T.Texture {
  const img = src.image as HTMLImageElement;
  const c = document.createElement('canvas');
  [c.width, c.height] = [img.width, img.height];
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height);
  const k = new T.Color();
  const o = { h: 0, s: 0, l: 0 };
  for (let i = 0; i < d.data.length; i += 4) {
    k.setRGB(d.data[i] / 255, d.data[i + 1] / 255, d.data[i + 2] / 255).getHSL(o);
    if (o.h > 0.02 && o.h < (tan ? 0.093 : 0.11) && o.s > 0.2 && o.s < 0.7 && o.l > (tan ? 0.2 : 0.38)) continue; // 얼굴과 손. 수도사는 살빛이 짙다
    if (tan && o.s < 0.22) continue; // 수도사의 흰 수염
    k.setHSL((o.h + HUE[color] / 360) % 1, o.s, o.l);
    [d.data[i], d.data[i + 1], d.data[i + 2]] = [k.r * 255, k.g * 255, k.b * 255];
  }
  g.putImageData(d, 0, 0);
  const t = new T.CanvasTexture(c);
  Object.assign(t, { colorSpace: src.colorSpace, flipY: src.flipY, wrapS: src.wrapS, wrapT: src.wrapT, anisotropy: src.anisotropy });
  return t;
}

async function get<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw Error(`모델을 받지 못했다: ${res.status}`);
  return res.json();
}
// 첫날부터 마을에 있으니 사람, 가구, 건물을 한꺼번에 받는다
export async function loadModels(base: string): Promise<Models> {
  const [d, village] = await Promise.all([get<Pack>(`${base}models.json`), get<Pick<Pack, 'props' | 'tex'>>(`${base}village.json`)]);
  Object.assign(d.props, village.props);
  Object.assign(d.tex, village.tex);

  // 그림을 먼저 다 읽는다. 까만 집이 잠깐 보이지 않게
  const maps: Record<string, T.Texture> = {};
  await Promise.all(Object.entries(d.tex).map(async ([k, src]) => {
    const t = await new T.TextureLoader().loadAsync(src);
    t.colorSpace = T.SRGBColorSpace;
    t.flipY = k in d.chars || k.endsWith('W'); // 사람과 무기 그림만 위아래가 뒤집혀 있다
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 4;
    maps[k] = t;
  }));
  const mats = new Map<string, T.MeshLambertMaterial>();
  const mat = (key: string, o: T.MeshLambertMaterialParameters) => mats.get(key) ?? mats.set(key, new T.MeshLambertMaterial(o)).get(key)!;

  const geos = new Map<string, T.BufferGeometry>();
  function propGeo(name: string, part: string): T.BufferGeometry {
    const key = `${name}/${part}`;
    const old = geos.get(key);
    if (old) return old;
    const [p, n, u, c, i] = d.props[name][part];
    const g = new T.BufferGeometry();
    g.setAttribute('position', attr(s16(p, 8000), 3));
    g.setAttribute('normal', attr(s8(n), 3));
    g.setAttribute('uv', attr(s16(u, 2048), 2));
    if (c) g.setAttribute('color', attr(Float32Array.from(bytes(c), (v) => (v / 255) ** 1.2), 3));
    g.setIndex(attr(new Uint16Array(bytes(i).buffer), 1));
    geos.set(key, g);
    return g;
  }

  const clips = Object.fromEntries(Object.entries(d.clips).map(([name, [frames, bones]]) => {
    const times = (n: number) => Float32Array.from({ length: n }, (_, i) => i / d.fps);
    const tracks = Object.entries(bones).flatMap(([b, [p, q]]) => {
      const pos = s16(p, 8000);
      const wxyz = s16(q, 32000); // 블렌더 순서
      const rot = new Float32Array(wxyz.length);
      for (let i = 0; i < rot.length; i += 4) rot.set([wxyz[i + 1], wxyz[i + 2], wxyz[i + 3], wxyz[i]], i);
      return [new T.VectorKeyframeTrack(`${safe(b)}.position`, times(pos.length / 3), pos), new T.QuaternionKeyframeTrack(`${safe(b)}.quaternion`, times(rot.length / 4), rot)];
    });
    return [name, new T.AnimationClip(name, (frames - 1) / d.fps, tracks)];
  }));

  return {
    clips,
    prop(name, x = 0, y = 0, z = 0, ry = 0, s = 1) {
      const g = new T.Group();
      for (const part in d.props[name]) {
        const colored = !!d.props[name][part][3];
        const m = new T.Mesh(propGeo(name, part), mat(part + (colored ? '+c' : ''), { map: maps[part], vertexColors: colored }));
        m.name = part;
        m.castShadow = m.receiveShadow = true;
        g.add(m);
      }
      g.position.set(x, y, z);
      g.rotation.y = ry;
      if (typeof s === 'number') g.scale.setScalar(s); else g.scale.set(...s);
      return g;
    },
    person(model, color = 0) {
      const root = new T.Group();
      const body = new T.Group();
      body.rotation.x = -Math.PI / 2;
      body.scale.setScalar(SCALE);
      root.add(body);
      const bones = d.bones.map(([name, , p, q, s]) => {
        const b = new T.Bone();
        b.name = safe(name);
        b.position.fromArray(p);
        b.quaternion.set(q[1], q[2], q[3], q[0]);
        b.scale.fromArray(s);
        return b;
      });
      d.bones.forEach(([, parent], i) => (parent < 0 ? body : bones[parent]).add(bones[i]));
      body.updateMatrixWorld(true);
      const inv = body.matrixWorld.clone().invert();
      const skeleton = new T.Skeleton(bones, bones.map((b) => new T.Matrix4().multiplyMatrices(inv, b.matrixWorld).invert()));
      let weapon: T.Object3D | undefined;
      for (const [part, [p, n, u, j, w, i]] of Object.entries(d.chars[model])) {
        const g = new T.BufferGeometry();
        g.setAttribute('position', attr(s16(p, 8000), 3));
        g.setAttribute('normal', attr(s8(n), 3));
        g.setAttribute('uv', attr(s16(u, 4096), 2));
        g.setAttribute('skinIndex', attr(Uint16Array.from(bytes(j)), 4));
        g.setAttribute('skinWeight', attr(Float32Array.from(bytes(w), (v) => v / 255), 4));
        g.setIndex(attr(new Uint16Array(bytes(i).buffer), 1));
        const k = part === 'B' ? model : `${model}W`;
        const look = part === 'B' && color ? `${k} ${color}` : k;
        if (!maps[look]) maps[look] = dye(maps[k], color, model === 'Monk');
        const m = new T.SkinnedMesh(g, mat(`skin ${look}`, { map: maps[look], color: new T.Color(1.75, 1.7, 1.65) })); // 원래 그림이 어두워서 밝힌다
        m.normalizeSkinWeights();
        m.castShadow = m.receiveShadow = true;
        m.frustumCulled = false;
        body.add(m);
        m.bind(skeleton, new T.Matrix4());
        if (part === 'W') weapon = m;
      }
      return { root, weapon, bone: Object.fromEntries(bones.map((b) => [b.name, b])), mixer: new T.AnimationMixer(body) };
    },
  };
}
