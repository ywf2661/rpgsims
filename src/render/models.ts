// public/models.json과 village.json(Quaternius, CC0 — tools/pack.py가 만든다)을 three.js 물건으로 만든다
import * as T from 'three';
import { JOBS } from '../data/hero';
import { HAIRS, HAIR_COLORS, SKINS, type Wear } from '../data/looks';

type B64 = string;
type Vec = number[];
type Pack = {
  fps: number;
  bones: [name: string, parent: number, pos: Vec, quat: Vec, scale: Vec][];
  clips: Record<string, [frames: number, bones: Record<string, [pos: B64, quat: B64]>]>;
  chars: Record<string, Record<string, [pos: B64, normal: B64, uv: B64, joints: B64, weights: B64, index: B64]>>; // B: 몸(옷), H: 머리 부품, W: 무기, S: 어깨 보호대
  heads: Record<string, [lo: Vec, hi: Vec]>; // 블렌더 좌표의 머리 상자
  grip: Record<string, Vec>; // 무기를 쥔 자리(블렌더 좌표)
  hairLum: Record<string, number>; // 머리 부품의 살색이 아닌 화소의 평균 밝기
  props: Record<string, Record<string, [pos: B64, normal: B64, uv: B64, color: B64 | 0, index: B64]>>;
  kits?: Record<string, Record<string, [pos: B64, normal: B64, uv: B64, joints: B64, weights: B64, index: B64]>>; // 새 사람의 소품(tools/kits.py). B: 몸에 붙는 것, W: 싸울 때 쥐는 도구, K: 안 쥘 때 걸어 두는 도구, F: 수염(머리색). 그림은 tex.kit
  trim?: Record<string, B64>; // 새 사람에게서 뺀 삼각형 번호(tools/kits.py). MonkB: 염주 없는 수도승 옷, MonkH·WizardH: 수염 없는 머리
  tex: Record<string, string>;
};
export type Body = { root: T.Group; weapon?: T.Object3D; sheath?: T.Object3D; bone: Record<string, T.Bone>; mixer: T.AnimationMixer }; // sheath: 무기를 안 쥘 때 몸에 걸어 두는 도구
export type Models = {
  prop(name: string, x?: number, y?: number, z?: number, ry?: number, s?: number | [number, number, number]): T.Group;
  person(wear: Wear): Body;
  clips: Record<string, T.AnimationClip>;
};

const SCALE = 0.62;
export const RACE = { dwarf: [1.14, 0.8], elf: [0.92, 1.08], halfling: [0.96, 0.7] }; // 종족의 폭과 키. 머리는 원래 모양을 지킨다
const EAR = '#b48c66'; // 엘프 귀: 피부색을 안 골랐으면 원래 그림의 살색쯤
const bytes = (s: B64) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const s16 = (s: B64, k: number) => Float32Array.from(new Int16Array(bytes(s).buffer), (v) => v / k);
const s8 = (s: B64) => Float32Array.from(new Int8Array(bytes(s).buffer), (v) => v / 127);
const attr = (a: T.TypedArray, n: number) => new T.BufferAttribute(a, n);
const safe = (bone: string) => bone.replace('.', '_'); // 동작 트랙 이름에는 점을 못 쓴다

const HUE = [40, 120, 200, 280]; // 옷 색: 원래 그림의 색조를 이만큼 돌린다. 마을 사람은 원래 그림(돌리지 않음)이라 넷 모두 다르다
type Paint = { hue: number | null; skin: string | null; hair: string | null; lum: number; tan: boolean; mask?: HTMLImageElement; glove?: { mask: HTMLImageElement; color: string } };
// 장비 단계마다: 칠하는 색(0단계는 원래 색)과 무기 크기
const METAL = [null, '#d8e0ea', '#ffd860'];
const GROW = [1, 1.1, 1.2];
const hsl = (hex: string) => { const o = { h: 0, s: 0, l: 0 }; new T.Color(hex).convertLinearToSRGB().getHSL(o); return o; };
const clamp = (v: number) => Math.max(0, Math.min(1, v));
// 원래 그림을 한 번만 다시 칠한다. 살색(얼굴과 손)은 피부색으로, 머리 덮기 자리는 피부색 그대로,
// 머리 부품은 머리색으로, 나머지는 옷 색만큼 색조를 돌린다. null인 것은 그대로 둔다
function dye(src: T.Texture, p: Paint): T.Texture {
  const img = src.image as HTMLImageElement;
  const c = document.createElement('canvas');
  [c.width, c.height] = [img.width, img.height];
  const g = c.getContext('2d', { willReadFrequently: true })!;
  let mask: Uint8ClampedArray | null = null;
  if (p.mask && p.skin) { g.drawImage(p.mask, 0, 0, c.width, c.height); mask = g.getImageData(0, 0, c.width, c.height).data; }
  let hand: Uint8ClampedArray | null = null;
  if (p.glove) { g.clearRect(0, 0, c.width, c.height); g.drawImage(p.glove.mask, 0, 0, c.width, c.height); hand = g.getImageData(0, 0, c.width, c.height).data; }
  const glove = p.glove ? hsl(p.glove.color) : null;
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height);
  const k = new T.Color();
  const o = { h: 0, s: 0, l: 0 };
  const skin = p.skin ? hsl(p.skin) : null;
  const hair = p.hair ? hsl(p.hair) : null;
  const ref = p.tan ? 0.36 : 0.55; // 원래 살색의 평균 밝기(HSL의 L)
  for (let i = 0; i < d.data.length; i += 4) {
    if (mask && skin && mask[i] > 127) { k.setHSL(skin.h, skin.s, skin.l); [d.data[i], d.data[i + 1], d.data[i + 2]] = [k.r * 255, k.g * 255, k.b * 255]; continue; }
    k.setRGB(d.data[i] / 255, d.data[i + 1] / 255, d.data[i + 2] / 255).getHSL(o);
    if (o.h > 0.02 && o.h < (p.tan ? 0.093 : 0.11) && o.s > 0.2 && o.s < 0.7 && o.l > (p.tan ? 0.2 : 0.38)) { // 얼굴과 손. 수도사는 살빛이 짙다
      if (!skin) continue;
      k.setHSL(skin.h, skin.s, clamp(skin.l * o.l / ref));
    } else if (hand && glove && hand[i] > 127) { // 수도사의 장갑: 장비 색
      k.setHSL(glove.h, glove.s, clamp(glove.l * (0.55 + o.l)));
    } else if (hair) k.setHSL(hair.h, hair.s, clamp(hair.l * o.l / p.lum));
    else if (p.hue === null || (p.tan && o.s < 0.22)) continue; // 수도사의 흰 수염
    else k.setHSL((o.h + p.hue / 360) % 1, o.s, o.l);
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
  const masks: Record<string, HTMLImageElement> = {};
  await Promise.all(Object.entries(d.tex).map(async ([k, src]) => {
    const t = await new T.TextureLoader().loadAsync(src);
    t.colorSpace = T.SRGBColorSpace;
    t.flipY = k in d.chars || k.endsWith('W'); // 사람과 무기 그림만 위아래가 뒤집혀 있다
    if (k.endsWith('M') || k.endsWith('G')) masks[k] = t.image as HTMLImageElement; // 머리 덮기와 손 표시는 칠할 때만 읽는다
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 4;
    maps[k] = t;
  }));
  const mats = new Map<string, T.MeshLambertMaterial>();
  let shine: T.MeshBasicMaterial | undefined;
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

  // 사람의 모양. 다른 사람의 머리 부품은 옷 쪽 머리 상자에 맞춰 늘리거나 줄인다. 무기는 쥔 자리를 가운데로 grow배 키운다. 한 번 만든 것은 같이 쓴다
  function skinGeo(from: string, tag: string, onto: string, grow = 1): T.BufferGeometry {
    const key = `${from} ${tag} ${tag === 'H' || tag === 'h' ? onto : ''} ${grow}`;
    const old = geos.get(key);
    if (old) return old;
    const cut = tag === 'b' || tag === 'h'; // 소문자: trim으로 덜어 낸 것(새 사람)
    const [p, n, u, j, w, all] = from.startsWith('kit:') ? d.kits![from.slice(4)][tag] : d.chars[from][tag.toUpperCase()];
    const i = cut ? d.trim![from + tag.toUpperCase()] : all;
    const pos = s16(p, 8000);
    if ((tag === 'H' || tag === 'h') && from !== onto) {
      const [a, b] = [d.heads[from], d.heads[onto]];
      for (let v = 0; v < pos.length; v++) { const x = v % 3; pos[v] = (pos[v] - a[0][x]) * (b[1][x] - b[0][x]) / (a[1][x] - a[0][x]) + b[0][x]; }
    }
    if (grow !== 1) { const c = d.grip[from]; for (let v = 0; v < pos.length; v++) pos[v] = c[v % 3] + (pos[v] - c[v % 3]) * grow; }
    const g = new T.BufferGeometry();
    g.setAttribute('position', attr(pos, 3));
    g.setAttribute('normal', attr(s8(n), 3));
    g.setAttribute('uv', attr(s16(u, 4096), 2));
    g.setAttribute('skinIndex', attr(Uint16Array.from(bytes(j)), 4));
    g.setAttribute('skinWeight', attr(Float32Array.from(bytes(w), (v) => v / 255), 4));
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
        const glow = part.endsWith('Glow'); // 불, 수정, 별: 그늘 없이 밝게(tools/decor.py)
        const m = new T.Mesh(propGeo(name, part), glow ? (shine ??= new T.MeshBasicMaterial({ map: maps[part] })) : mat(part + (colored ? '+c' : ''), { map: maps[part], vertexColors: colored }));
        m.name = part;
        m.castShadow = m.receiveShadow = !glow;
        g.add(m);
      }
      g.position.set(x, y, z);
      g.rotation.y = ry;
      if (typeof s === 'number') g.scale.setScalar(s); else g.scale.set(...s);
      return g;
    },
    person(wear) {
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
      const model = JOBS[wear.outfit].model;
      const hair = wear.hair === 'bald' ? null : JOBS[wear.hair].model;
      const hue = wear.color === null ? null : HUE[wear.color];
      const skin = wear.skin === null ? null : SKINS[wear.skin];
      const dyed = hair !== null && wear.hairColor !== null && HAIRS[wear.hair].dyed;
      // 장비: 무기는 직업의 것을 단계마다 색과 크기를 바꿔 쥔다. 수도사는 장갑 색이 바뀐다
      // 갑옷은 0단계에 어깨 보호대가 없고, 사면 그 옷의 보호대(없으면 전사의 것)를 장비 색으로 붙인다
      const arms = JOBS[wear.arms].model;
      const edge = METAL[wear.weapon] ?? null;
      const glove = arms === 'Monk' && edge ? { mask: masks[`${model}G`], color: edge } : undefined;
      const pads = d.chars[model].S ? model : 'Warrior';
      const kit = wear.kit ? d.kits?.[wear.kit] : undefined;
      type Part = [from: string, tag: string, tex: string, paint: Paint | null, tint: string | null, grow: number];
      const parts: Part[] = [
        [model, kit && d.trim?.[`${model}B`] ? 'b' : 'B', `${model} ${hue} ${skin} ${glove?.color}`, hue === null && !skin && !glove ? null : { hue, skin, hair: null, lum: 1, tan: model === 'Monk', mask: masks[`${model}M`], glove }, null, 1],
        ...(hair ? [[hair, kit?.F && d.trim?.[`${hair}H`] ? 'h' : 'H', `${hair}H ${hue} ${skin} ${dyed && wear.hairColor}`, hue === null && !skin && !dyed ? null : { hue, skin, hair: dyed ? HAIR_COLORS[wear.hairColor!] : null, lum: d.hairLum[hair], tan: hair === 'Monk' }, null, 1] as Part] : []),
        ...(kit?.W ? [[`kit:${wear.kit}`, 'W', 'kit', null, null, 1] as Part] : d.chars[arms].W ? [[arms, 'W', `${arms}W`, null, edge, GROW[wear.weapon] ?? 1] as Part] : []),
        ...(['B', 'K'] as const).flatMap((t) => (kit?.[t] ? [[`kit:${wear.kit}`, t, 'kit', null, null, 1] as Part] : [])),
        ...(kit?.F ? [[`kit:${wear.kit}`, 'F', 'kit', null, HAIR_COLORS[wear.hairColor ?? 1], 1] as Part] : []), // 사람마다 다른 수염(흰 칸에 머리색을 곱한다)
        ...(wear.race === 'elf' && d.kits?.elf ? [['kit:elf', 'B', 'kit', null, skin ?? EAR, 1] as Part] : []), // 뾰족한 귀(흰 칸에 피부색을 곱한다)
        ...(wear.armor && METAL[wear.armor] ? [[pads, 'S', pads, null, METAL[wear.armor], 1] as Part] : []),
      ];
      let weapon: T.Object3D | undefined;
      let sheath: T.Object3D | undefined;
      for (const [from, tag, look, paint, tint, grow] of parts) {
        const src = from.startsWith('kit:') ? 'kit' : tag === 'W' ? `${from}W` : from;
        if (!maps[look]) maps[look] = paint ? dye(maps[src], paint) : maps[src];
        const shade = new T.Color(1.75, 1.7, 1.65); // 원래 그림이 어두워서 밝힌다
        if (tint) shade.multiply(new T.Color(tint)).multiplyScalar(from.startsWith('kit:') ? 1 : 2.4); // 쇠와 금빛(꾸러미의 귀와 수염은 피부색, 머리색 그대로)
        const m = new T.SkinnedMesh(skinGeo(from, tag, model, grow), mat(`skin ${look} ${tint}`, { map: maps[look], color: shade }));
        m.normalizeSkinWeights();
        m.castShadow = m.receiveShadow = true;
        m.frustumCulled = false;
        body.add(m);
        m.bind(skeleton, new T.Matrix4());
        if (tag === 'W') weapon = m;
        if (tag === 'K') sheath = m;
      }
      if (wear.race) {
        const [w, h] = RACE[wear.race];
        root.scale.set(w, h, w);
        bones.find((b) => b.name === 'Head')!.scale.set(1 / w, 1 / h, 1 / w); // 머리뼈는 위를 본다. 동작은 크기를 건드리지 않는다
      }
      return { root, weapon, sheath, bone: Object.fromEntries(bones.map((b) => [b.name, b])), mixer: new T.AnimationMixer(body) };
    },
  };
}
