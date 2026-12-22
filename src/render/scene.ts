// 한 장면: 카메라, 빛, 지금 있는 장소, 사람, 말풍선. 세계를 읽어 그리기만 한다
import type { Npc } from '../data/folk';
import { bundle } from '../sim/depart';
import * as T from 'three';
import { FOES } from '../data/foes';
import type { Job } from '../data/hero';
import { wearOf, type Wear } from '../data/looks';
import { PLACES, wild, type PlaceId } from '../data/places';
import { asleep } from '../sim/act';
import { lookOf as guestLook, type Guest } from '../sim/guests';
import { LINGER, POP } from '../sim/react';
import { band, hpOf, level, maxHpOf, me, nameOf, pk, sheet, sizeOf, type Face, type Id, type Person, type World } from '../sim/world';
import { RACE, type Body, type Models } from './models';
import { buildCave } from './cave';
import { floorKey, isCave } from '../sim/floor';
import { buildField } from './field';
import { indoor, lens, widths, type Dims } from './lens';
import { buildMeadow } from './meadow';
import { beast, type Beast, type Monsters } from './monsters';
import { buildFurniture, daylight, dusk, homeKey, type Stage } from './props';
import { ITEMS, type ItemId } from '../data/decor';
import { buildRoom } from './room';
import { buildVillage } from './village';
import { wideKey } from './wilds';
import { seasonOf } from '../data/season';
import { skyOf } from '../sim/season';

const CAM = new T.Vector3(16, 16.8, 16);
const ONCE = new Set(['pick', 'hit']); // 한 번만 하는 동작
const outside = (p: PlaceId | null) => p === 'village' || p === 'farm' || p === 'meadow';
const SEAT = -0.02;
const NEAR = 3.5; // 이 안에서 하는 말은 글로 보인다
const PAIR = ['#ff9e7a', '#6fc3f7', '#b79cff', '#7fd68a', '#f2c94c']; // 한 대화의 두 사람이 같이 쓰는 테두리 색
const pairColor = (a: Id, b: Id) => PAIR[[...pk(a, b)].reduce((n, c) => n + c.charCodeAt(0), 0) % PAIR.length];
const WARD: Wear = { outfit: 'warrior', color: null, hair: 'warrior', hairColor: null, skin: null, arms: 'warrior', weapon: 0, armor: 0 };

const SACK = new T.SphereGeometry(0.2, 10, 8);
const SACK_MAT = new T.MeshStandardMaterial({ color: 0x9a7b55, roughness: 0.95 });
type Look = Body & { x: number; y: number; z: number; dir: number; cur: string; acts: Record<string, T.AnimationAction>; bowl: T.Group; sack: T.Object3D; bubble: HTMLElement; face: HTMLElement; key: string };
export type View = ReturnType<typeof createView>;
export type Hit = { p: Person | null; f: number | null; exit: PlaceId | null; foe: number | null }; // f: 가구 번호

export function createView(canvas: HTMLCanvasElement, says: HTMLElement, m: Models, kits: Monsters) {
  const R = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  R.shadowMap.enabled = true;
  R.shadowMap.type = T.PCFShadowMap;
  R.setPixelRatio(Math.min(2, devicePixelRatio));
  const sc = new T.Scene();
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 90);

  const sky = new T.HemisphereLight(0xffffff, 0x8a6a58, 1.5);
  const sun = new T.DirectionalLight(0xffffff, 2);
  sun.castShadow = true;
  const shadow = innerWidth < 700 ? 1024 : 2048;
  sun.shadow.mapSize.set(shadow, shadow);
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 50 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.04;
  const ringOf = (a: number, b: number, c: number, y: number) => {
    const r = new T.Mesh(new T.RingGeometry(a, b, 32), new T.MeshBasicMaterial({ color: c, transparent: true }));
    r.rotation.x = -Math.PI / 2;
    r.position.y = y;
    r.visible = false;
    sc.add(r);
    return r;
  };
  const spot = ringOf(0.36, 0.43, 0xff7a59, 0.03); // 나
  const tap = ringOf(0.2, 0.3, 0xfff1df, 0.035); // 누른 자리
  // 꾸밀 때 놓을 칸: 초록이면 놓을 수 있고 빨강이면 없다
  const ghost = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: 0x4caf50, transparent: true, opacity: 0.45, depthWrite: false }));
  ghost.rotation.x = -Math.PI / 2;
  ghost.visible = false;
  sc.add(ghost);
  sc.add(sky, sun, sun.target);

  // ── 장소 ──
  const stages: Partial<Record<PlaceId, Stage>> = {};
  let place: PlaceId | null = null;
  let dims: Dims = [1, 1]; // 지금 장소의 쓰는 크기(그릴 때마다 sizeOf로)
  function enter(to: PlaceId, w: World): void {
    if (place) stages[place]!.root.visible = false;
    const s = (stages[to] ??= to === 'village' ? buildVillage(m, w) : to === 'meadow' ? buildMeadow(m, w) : to === 'farm' ? buildField(m, w) : isCave(to) ? buildCave(m, w, to) : buildRoom(m, w, to));
    for (const [id, o] of mobs) scrap(id, o); // 다른 곳의 괴물
    s.root.visible = true;
    sc.add(s.root);
    place = to;
    vw = 0; // 카메라를 바로 옮긴다
    tap.visible = false;
  }

  // 한 사람을 따로 찍은 그림. n: 크기, at: 카메라 자리, to: 보는 곳
  function snap(h: Wear, anim: string, t: number, n: number, at: [number, number, number], to: [number, number, number], fov: number, weapon: boolean): string {
    const s = studio();
    const o = m.person(h);
    if (o.weapon) o.weapon.visible = weapon;
    if (o.sheath) o.sheath.visible = !weapon;
    s.add(o.root);
    o.mixer.clipAction(m.clips[anim] ?? m.clips.idle).play();
    o.mixer.update(t);
    const c = new T.PerspectiveCamera(fov, 1, 0.1, 20);
    c.position.set(...at);
    c.lookAt(...to);
    return shoot(s, c, n);
  }
  // 무대를 찍어 그림 주소로. n: 정사각형 크기
  function shoot(s: T.Scene, c: T.Camera, n: number): string {
    const target = new T.WebGLRenderTarget(n, n, { samples: 4 });
    target.texture.colorSpace = T.SRGBColorSpace;
    const px = new Uint8Array(n * n * 4);
    R.setRenderTarget(target);
    R.setClearAlpha(0);
    R.clear();
    R.render(s, c);
    R.readRenderTargetPixels(target, 0, 0, n, n, px);
    R.setRenderTarget(null);
    target.dispose();
    const cv = document.createElement('canvas');
    cv.width = cv.height = n;
    const g = cv.getContext('2d')!;
    const im = g.createImageData(n, n);
    for (let y = 0; y < n; y++) im.data.set(px.subarray((n - 1 - y) * n * 4, (n - y) * n * 4), y * n * 4); // 위아래를 바로잡는다
    g.putImageData(im, 0, 0);
    return cv.toDataURL();
  }
  // ── 사람 ──
  const looks = new Map<string, Look>(); // 손님은 g:hero 따위
  const opened = new Map<string, number>(); // 그림 말풍선을 눌러 펼친 사람과 접힐 때
  const guest = (q: Person | Guest): q is Guest => 'until' in q;
  const tag = (q: Person | Guest) => (guest(q) ? `g:${q.id}` : q.id);
  function lookOf(w: World, q: Person | Guest): Look {
    const id = tag(q);
    let wear: Wear;
    if (guest(q)) { const l = guestLook(w, q.id); wear = { ...l, color: l.color ?? null, arms: l.outfit, weapon: 0, armor: 0 }; } // 손님은 정해 둔 모습
    else {
      const s = sheet(w, q.id);
      const kit = q.id === 'me' ? w.gear : w.mates[q.id]; // 장비를 사면 겉모습이 바뀐다. 그리면서 동료 기록을 만들지 않는다
      wear = s ? wearOf(s, { weapon: kit?.weapon ?? 0, armor: kit?.armor ?? 0 }) : WARD;
    }
    const key = JSON.stringify(wear);
    const old = looks.get(id);
    if (old?.key === key) return old;
    if (old) drop(id, old);
    const body = m.person(wear);
    const bowl = m.prop('Mug', 0, 0.25, 0.1, 0, 1.9);
    bowl.rotation.x = Math.PI / 2;
    body.bone.Fist_R.add(bowl);
    const sack = new T.Mesh(SACK, SACK_MAT); // 길 떠나는 짐 보따리(새로 온 사흘, 떠날 낌새가 있을 때)
    sack.position.set(0, 0.16, -0.34);
    sack.scale.set(1.25, 1.35, 0.9);
    sack.castShadow = true;
    sack.visible = false;
    body.bone.Torso.add(sack);
    const bubble = document.createElement('div');
    bubble.className = 'bub';
    bubble.onclick = () => { opened.set(id, performance.now() + 3500); }; // 그림 말풍선을 누르면 글로 펼친다
    says.append(bubble);
    const face = document.createElement('div');
    face.className = 'face';
    face.hidden = true;
    says.append(face);
    sc.add(body.root);
    const o: Look = { ...body, x: q.x, y: 0, z: q.z, dir: q.dir, cur: '', acts: {}, bowl, sack, bubble, face, key };
    looks.set(id, o);
    return o;
  }
  function drop(id: string, o: Look): void { sc.remove(o.root); o.bubble.remove(); o.face.remove(); looks.delete(id); }
  function play(o: Pick<Look, 'acts' | 'mixer' | 'cur'>, clip: string, speed: number): void {
    const a = (o.acts[clip] ??= o.mixer.clipAction(m.clips[clip]));
    a.timeScale = speed;
    if (o.cur === clip) return;
    a.reset().setLoop(ONCE.has(clip) ? T.LoopOnce : T.LoopRepeat, Infinity);
    a.clampWhenFinished = true;
    a.fadeIn(0.22).play();
    o.acts[o.cur]?.fadeOut(0.22);
    o.cur = clip;
  }
  const v = new T.Vector3();
  const toScreen = (x: number, y: number, z: number): [number, number] => { v.set(x, y, z).project(cam); return [((v.x + 1) / 2) * canvas.clientWidth, ((1 - v.y) / 2) * canvas.clientHeight]; };
  const shown = (q: Person) => q.place === place && !q.hidden;

  // 대성공이면 터지는 처음에 두 번 통통 뛴다. 시간은 규칙의 시간이라 멈추면 같이 멈춘다
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const HOP = 1.2; // 틱 초
  function hop(f: Face | null): number {
    const el = f && f.hop && !still ? POP + LINGER - f.t : HOP;
    return el < HOP ? Math.abs(Math.sin((el / HOP) * Math.PI * 2)) * 0.25 : 0;
  }
  // 반응 하나를 그린다: 터질 때는 이모지와 +, 여운에는 「이름 · 사이」와 막대. 그릴 것이 없으면 false
  // 반응이 없을 때 무언가 하는 중이면 하는 일의 그림과 얼마나 했는지
  const FILL = 1.2; // 막대가 다 움직이는 틱 초
  function drawFace(q: Person, e: HTMLElement): boolean {
    const f = q.face;
    const s = q.steps[0];
    let html: string;
    if (!f) {
      if (!s || s.k === 'walk' || s.k === 'do' || !s.icon || !s.on) return false;
      const k = `doing${s.icon}`;
      if (e.dataset.k !== k) { e.dataset.k = k; e.innerHTML = `<span class="doing"><span class="e">${s.icon}</span><i><b></b></i></span>`; }
      e.querySelector<HTMLElement>('.doing b')!.style.width = `${Math.round(Math.min(1, 1 - (s.left ?? s.dur) / s.dur) * 100)}%`;
      e.hidden = false;
      return true;
    }
    if (f.t > LINGER) {
      const n = Math.abs(f.plus);
      html = `<span class="e">${f.e}</span>${n ? `<b class="${f.plus > 0 ? 'up' : 'down'}">${Array(n).fill(f.plus > 0 ? '+' : '−').join(' ')}</b>` : ''}`;
    } else if (f.bar) {
      const [from, to] = f.bar;
      const v = from + (to - from) * Math.min(1, (LINGER - f.t) / FILL);
      const [lo, hi] = band(v);
      const pct = Math.round(((v - lo) / (hi - lo)) * 100);
      html = `<span class="rel ${to >= from ? 'up' : 'down'}">${nameOf(q.id)} · ${level(v)}<i><b style="width:${pct}%"></b></i></span>`;
    } else return false;
    if (e.dataset.k !== html) { e.dataset.k = html; e.innerHTML = html; } // innerHTML은 읽으면 모양이 바뀌어 비교하면 늘 다르다
    e.hidden = false;
    return true;
  }
  function drawPeople(w: World, dt: number, run: boolean): void {
    const tags: { b: HTMLElement; hw: number; h: number; bh: number; x: number; y: number }[] = []; // h: 말풍선과 그 위의 반응을 합친 높이, bh: 말풍선만
    const faces: { o: Look; head: [number, number]; fh: number }[] = [];
    const f = 1 - Math.exp(-dt * 12);
    for (const q of [...w.people, ...(w.vis as unknown as Person[])]) { // 손님도 사람처럼 그린다(말풍선, 몸짓)
      const o = lookOf(w, q);
      o.bubble.hidden = true;
      const seen = shown(q);
      if (!seen || !o.root.visible) { o.x = q.x; o.z = q.z; o.dir = q.dir; } // 없다가 나타나면 미끄러지지 않고 그 자리에 선다
      o.root.visible = seen;
      if (!seen) continue;
      const lie = q.anim === 'lay';
      const sit = q.anim === 'sit';
      const s = q.steps[0];
      const clip = sit ? (q.say || (s && 'eat' in s && s.eat) ? 'sittalk' : 'sit') : q.anim === 'idle' && q.say ? 'talk' : m.clips[q.anim] ? q.anim : 'idle';
      play(o, clip, clip === 'walk' ? 1.25 : lie ? 0 : 1);
      if (Math.hypot(o.x - q.x, o.z - q.z) > 4) { o.x = q.x; o.z = q.z; }
      o.x += (q.x - o.x) * f;
      o.z += (q.z - o.z) * f;
      o.y += ((lie ? (wild(q.place) ? 0.05 : 0.5) : sit ? SEAT : 0) - o.y) * f; // 초원에서 쓰러지면 땅에 눕는다
      const turn = q.dir - o.dir;
      o.dir += Math.atan2(Math.sin(turn), Math.cos(turn)) * f;
      o.root.position.set(o.x, o.y + hop(q.face), o.z);
      if (drawFace(q, o.face)) faces.push({ o, head: toScreen(o.x, o.y + (lie ? 0.9 : sit ? 1.75 : 2.05), o.z), fh: o.face.offsetHeight + 2 });
      o.root.rotation.y = o.dir;
      if (o.weapon) o.weapon.visible = q.hold === 'weapon';
      if (o.sheath) o.sheath.visible = q.hold !== 'weapon';
      o.bowl.visible = q.hold === 'bowl' || q.bowl;
      o.sack.visible = q.id !== 'me' && !guest(q) && bundle(w, q.id as Npc);
      if (run) o.mixer.update(dt);

      const zz = asleep(q) && !q.say; // 누워서도 말은 한다
      if (!zz && !q.say) continue;
      // 나와 상관없는 먼 곳의 말은 그림으로 줄인다
      const my = me(w);
      const mine = q.id === 'me' || q.to === 'me' || !!w.fight?.side[q.id] || (!!my && Math.hypot(q.x - my.x, q.z - my.z) < NEAR) || (opened.get(tag(q)) ?? 0) > performance.now();
      const icon = !zz && !mine;
      const text = zz ? '쿨쿨' : icon ? (q.tone < 0 ? '!' : '···') : q.say;
      o.bubble.hidden = false;
      if (o.bubble.textContent !== text) o.bubble.textContent = text;
      const c = o.bubble.classList;
      c.toggle('zz', zz);
      c.toggle('icon', icon);
      c.toggle('bad', q.tone < 0);
      const mate = q.to ? looks.get(q.to) : undefined;
      o.bubble.style.borderColor = q.to && !zz ? pairColor(q.id, q.to) : '';
      c.toggle('to', !!mate && !zz);
      const [x, y] = toScreen(o.x, o.y + (lie ? 0.9 : sit ? 1.75 : w.fight?.side[q.id] ? 2.35 : 2.05), o.z);
      if (mate) { const [mx] = toScreen(mate.x, 1, mate.z); c.toggle('left', mx < x); } // 꼬리가 상대 쪽을 가리킨다
      const hw = o.bubble.offsetWidth / 2 + 4;
      if (x < -20 || x > canvas.clientWidth + 20 || y < 0 || y > canvas.clientHeight + 60) { o.bubble.hidden = true; continue; } // 화면 밖 사람의 말은 안 보인다
      const bh = o.bubble.offsetHeight + 3;
      tags.push({ b: o.bubble, hw, h: bh + (faces.find((f) => f.o === o)?.fh ?? 0), bh, x: Math.max(hw, Math.min(canvas.clientWidth - hw, x)), y });
    }
    // 겹치면 뒤엣것을 위로 민다. 맨 위에서 막히면 아래쪽 것이 내려간다
    tags.sort((a, b) => b.y - a.y);
    tags.forEach((t, i) => { for (let k = 0; k < i; k++) { const o = tags[k]; if (Math.abs(o.x - t.x) < o.hw + t.hw - 4 && t.y > o.y - o.h && t.y - t.h < o.y) { t.y = o.y - o.h; k = -1; } } });
    const TOP = 60; // 위쪽 줄 아래
    let top = TOP;
    for (const t of tags.reverse()) { if (t.y - t.h < top) { t.y = top + t.h; top = t.y; } }
    for (const t of tags) t.b.style.transform = `translate(${Math.round(t.x)}px,${Math.round(t.y)}px) translate(-50%,-100%)`;
    // 반응: 말풍선 바로 위에(말풍선을 쌓을 때 자리를 같이 잡았다), 말풍선이 없으면 머리 위에
    // 매번 숨겼다 보이면 나타나는 효과가 처음부터 다시 돌아서, 사라질 것만 숨긴다
    const drawn = new Set<HTMLElement>();
    for (const { o, head, fh } of faces) {
      const t = o.bubble.hidden ? null : tags.find((g) => g.b === o.bubble);
      const [x, y] = t ? [t.x, t.y - t.bh] : [head[0], Math.max(TOP + fh, head[1])];
      if (x < -20 || x > canvas.clientWidth + 20 || head[1] < 0 || y > canvas.clientHeight + 60) continue; // 화면 밖 사람은 안 보인다
      drawn.add(o.face);
      o.face.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px) translate(-50%,-100%)`;
    }
    for (const o of looks.values()) if (!drawn.has(o.face)) { o.face.hidden = true; delete o.face.dataset.k; }
  }

  // ── 괴물, 은화, 떠오르는 숫자 ──
  // cd: 지난 장면의 다음 공격까지, hot: 맞아서 빨간 정도, gone: 죽고 사라질 때까지(살아 있으면 0)
  type Mob = Beast & { tag: HTMLElement; fill: HTMLElement; x: number; z: number; dir: number; left: number; cd: number; hot: number; gone: number };
  const mobs = new Map<number, Mob>();
  const coins: T.Mesh[] = [];
  const gold = new T.MeshLambertMaterial({ color: 0xe9e4da, emissive: 0x55524a });
  const coinGeo = new T.CylinderGeometry(0.13, 0.13, 0.05, 12);
  const bar = (): [HTMLElement, HTMLElement] => { const tag = document.createElement('div'); const fill = document.createElement('i'); tag.className = 'hp'; tag.append(fill); says.append(tag); return [tag, fill]; };
  const shots: { b: T.Mesh; s: World['shots'][number]; t: number }[] = [];
  const shotGeo = new T.SphereGeometry(0.14, 10, 8);
  const shotMat: Partial<Record<Job, T.Material>> = { ranger: new T.MeshBasicMaterial({ color: 0x6b4a2c }), wizard: new T.MeshBasicMaterial({ color: 0xff8a3c }), cleric: new T.MeshBasicMaterial({ color: 0xfff0b0 }) };
  const ours = new Map<Id, [HTMLElement, HTMLElement]>(); // 우리 편 체력 막대
  const put = (e: HTMLElement, x: number, y: number, z: number) => { const [a, b] = toScreen(x, y, z); e.style.transform = `translate(${Math.round(a)}px,${Math.round(b)}px) translate(-50%,-100%)`; };
  function scrap(id: number, o: Mob): void { sc.remove(o.root); o.dispose(); o.tag.remove(); mobs.delete(id); }
  const DIE = 1.6; // 쓰러지는 동작을 보여 주고 땅으로 꺼지는 시간
  let time = 0;
  // 밭에 몰려든 슬라임(뜻밖의 일). 낌새에는 하나, 벌어지면 셋이 뙈기 위를 맴돈다
  const pests: Beast[] = [];
  let crawl = 0;
  function drawPests(w: World, dt: number, run: boolean): void {
    const on = w.ev.on;
    const n = place === 'farm' && on?.k === 'slime' && on.place === 'farm' ? (on.step === 'hint' ? 1 : 3) : 0;
    while (pests.length > n) { const b = pests.pop()!; sc.remove(b.root); b.dispose(); }
    while (pests.length < n) { const b = beast('slime', kits); b.walk(true); b.update(pests.length * 0.37); sc.add(b.root); pests.push(b); }
    if (!on || !n) return;
    if (run) crawl += dt;
    pests.forEach((b, i) => {
      const a = crawl * 0.5 + (i * Math.PI * 2) / 3;
      b.root.position.set(on.x + Math.cos(a) * 0.9, 0, on.z + Math.sin(a) * 1.4);
      b.root.rotation.y = -a;
      if (run) b.update(dt);
    });
  }
  function drawFoes(w: World, dt: number, run: boolean): void {
    if (run) time += dt;
    const here = wild(place);
    for (const [id, o] of mobs) {
      if (!here) { scrap(id, o); continue; }
      if (w.foes.some((f) => f.id === id)) continue;
      if (!o.gone) { o.gone = DIE; o.die(); o.tag.hidden = true; }
      if (run) o.gone = Math.max(0, o.gone - dt) || -1;
      if (o.gone < 0) { scrap(id, o); continue; }
      o.root.position.y = -Math.max(0, 0.5 - o.gone) * 1.6; // 마지막 0.5초에 땅으로 꺼진다
      if (run) o.update(dt);
    }
    const k = 1 - Math.exp(-dt * 12);
    if (here) for (const f of w.foes) {
      if (f.place !== place) continue;
      let o = mobs.get(f.id);
      if (o?.gone) { scrap(f.id, o); o = undefined; } // 같은 번호가 되살아났다
      if (!o) {
        const [tag, fill] = bar();
        o = { ...beast(f.kind, kits), tag, fill, x: f.x, z: f.z, dir: f.dir, left: f.hp, cd: f.cd, hot: 0, gone: 0 };
        o.update(f.id * 0.37); // 다 같이 움직이지 않게
        sc.add(o.root);
        mobs.set(f.id, o);
      }
      if (f.hp < o.left) { o.left = f.hp; o.hot = 1; o.hurt(); }
      if (f.mad && f.cd > o.cd + 0.3) o.attack();
      o.cd = f.cd;
      o.hot *= Math.exp(-dt * 9);
      o.flash(o.hot);
      o.walk(Math.hypot(f.x - o.x, f.z - o.z) > 0.04);
      o.x += (f.x - o.x) * k;
      o.z += (f.z - o.z) * k;
      const turn = f.dir - o.dir;
      o.dir += Math.atan2(Math.sin(turn), Math.cos(turn)) * k;
      o.root.position.set(o.x, 0, o.z);
      o.root.rotation.y = o.dir;
      if (run) o.update(dt);
      o.tag.hidden = !f.mad;
      o.fill.style.width = `${Math.max(0, (f.hp / FOES[f.kind].hp) * 100)}%`;
      put(o.tag, o.x, o.high, o.z);
    }
    for (const [id, [tag]] of ours) tag.hidden = !here || !w.fight?.side[id] || !looks.get(id);
    if (here && w.fight) for (const id of Object.keys(w.fight.side) as Id[]) {
      const o = looks.get(id);
      if (!o) continue;
      let b = ours.get(id);
      if (!b) { b = bar(); b[0].classList.add('mine'); ours.set(id, b); }
      b[0].hidden = false;
      b[1].style.width = `${Math.max(0, (hpOf(w, id) / maxHpOf(w, id)) * 100)}%`;
      put(b[0], o.x, 2, o.z);
    }
    while (coins.length < w.drops.length) { const c = new T.Mesh(coinGeo, gold); c.castShadow = true; coins.push(c); sc.add(c); }
    coins.forEach((c, i) => { const d = w.drops[i]; c.visible = here && !!d; if (d) { c.position.set(d.x, 0.2, d.z); c.rotation.set(Math.PI / 2, 0, time * 3); } });
    for (const s of w.shots.splice(0)) {
      if (!here) continue;
      const b = new T.Mesh(shotGeo, shotMat[s.job] ?? gold);
      if (s.job === 'ranger') b.scale.set(0.3, 0.3, 2.6);
      sc.add(b);
      shots.push({ b, s, t: 0 });
    }
    for (const o of [...shots]) {
      o.t += dt / 0.22;
      if (o.t >= 1 || !here) { sc.remove(o.b); shots.splice(shots.indexOf(o), 1); continue; }
      const at = (t: number) => [o.s.x + (o.s.tx - o.s.x) * t, 1.2 - t * 0.6, o.s.z + (o.s.tz - o.s.z) * t] as const;
      o.b.position.set(...at(o.t));
      o.b.lookAt(...at(1.5));
    }
    for (const p of w.pops.splice(0)) if (here) fly(p);
    drawFlies(dt);
  }
  // 떠오르는 글. 화면에서 겹치면 먼저 뜬 것을 새것 위로 밀어 올려, 잇달아 뜬 숫자가 한 줄씩 쌓인다
  // 친 숫자는 괴물 막대 위에 희게, 맞은 숫자는 우리 편 막대 위에 붉게, 재주 이름과 물약 따위는 그 사람 위에 이름표로
  type Fly = { e: HTMLElement; x: number; y: number; z: number; age: number; life: number; up: number; w: number; h: number; call: boolean };
  const flies: Fly[] = [];
  const PUSH = 70; // 이보다 높이 밀리면 일찍 사라진다(px)
  function fly(p: World['pops'][number]): void {
    const k = /^\d+!$/.test(p.text) ? 'dmg crit' : /^\d+$/.test(p.text) ? 'dmg' : /^-\d+$/.test(p.text) ? 'hurt' : p.text.startsWith('+') ? 'gain' : 'call';
    const call = k === 'call';
    let y = 2; // 우리 편 막대 높이. 괴물이면 그 괴물의 막대 높이
    let d = 0.8;
    if (!call) for (const o of mobs.values()) { const e = Math.hypot(o.x - p.x, o.z - p.z); if (!o.gone && e < d) { d = e; y = o.high; } }
    const e = document.createElement('div');
    e.className = `fly ${k}`;
    const b = document.createElement('b');
    b.textContent = p.text;
    e.append(b);
    says.append(e);
    flies.push({ e, x: p.x, y, z: p.z, age: 0, life: call ? 1.3 : 0.95, up: 0, w: e.offsetWidth + 4, h: e.offsetHeight, call });
  }
  function drawFlies(dt: number): void {
    for (const o of [...flies]) { o.age += dt; if (o.age >= o.life) { o.e.remove(); flies.splice(flies.indexOf(o), 1); } }
    const put: { x: number; y: number; o: Fly }[] = [];
    for (const o of [...flies].reverse()) { // 새것부터 자리를 잡는다
      const [x, b] = toScreen(o.x, o.y, o.z);
      const base = b - (still ? 0 : Math.min(1, o.age / o.life) * 14) - (o.call ? 16 : 11); // 막대 높이만큼 비켜 선다
      let y = base;
      for (let i = 0; i < put.length; i++) { const q = put[i]; if (Math.abs(q.x - x) < (q.o.w + o.w) / 2 && y > q.y - q.o.h && y - o.h < q.y) { y = q.y - q.o.h; i = -1; } }
      o.up += (base - y - o.up) * (o.age < 0.05 ? 1 : 1 - Math.exp(-dt * 18)); // 밀려 올라갈 때 미끄러진다
      if (base - y > PUSH) o.life = Math.min(o.life, o.age + 0.15);
      put.push({ x, y: base - o.up, o });
      o.e.style.transform = `translate(${Math.round(x)}px,${Math.round(base - o.up)}px) translate(-50%,-100%)`;
      o.e.style.opacity = String(Math.min(1, (o.life - o.age) / 0.25));
    }
  }

  // 말을 섞어 사이가 바뀌면 두 사람 머리 위에 + 나 − 가 잠깐 뜬다
  function drawTies(w: World): void {
    for (const t of w.ties.splice(0)) for (const id of [t.a, t.b]) {
      const q = w.people.find((p) => p.id === id);
      const o = looks.get(id);
      if (!q || !o || !shown(q)) continue;
      const e = document.createElement('div');
      e.className = `pop tie ${t.d > 0 ? 'up' : 'down'}`;
      const b = document.createElement('b');
      b.textContent = t.d > 0 ? '+' : '−';
      e.append(b);
      says.append(e);
      put(e, o.x + 0.35, o.y + 1.9, o.z);
      setTimeout(() => e.remove(), 900);
    }
  }

  // ── 카메라와 빛 ──
  let vw = 0;
  let vh = 0;
  const at = new T.Vector3();
  const look = lens();
  function resize(): boolean {
    const [cw, ch] = [canvas.clientWidth || 1, canvas.clientHeight || 1];
    if (cw === vw && ch === vh) return false;
    [vw, vh] = [cw, ch];
    R.setSize(cw, ch, false);
    return true;
  }
  function drawCamera(to: PlaceId, focus: { x: number; z: number } | null, dt: number): void {
    const jump = resize() || look.still(); // 손가락으로 밀 때는 바로 붙는다
    const [W, H] = dims;
    const tall = vw / vh;
    // 실내는 되도록 한눈에 들어오고(넓은 방을 좁은 화면으로 보면 내 쪽으로 조금 따라온다), 마을은 나를 따라다니며 일부만 보인다
    const wide = look.wide(to, vw, vh, dims);
    const edge = Math.min(4, wide * 0.31);
    const keep = (x: number, n: number) => Math.max(edge, Math.min(n - edge, x));
    const more = widths(to, vw, vh, dims).far / wide - 1; // 방이 화면보다 얼마나 넓은가
    const lean = Math.min(1, more < 0.3 ? more * 2 : 0.6 + (more - 0.3) * 0.8);
    if (focus && look.still()) v.set(focus.x, 0.8, focus.z);
    else if (indoor(to)) v.set(W / 2 + ((focus?.x ?? 0) - W / 2) * lean, 0.8, H / 2 + ((focus?.z ?? 0) - H / 2) * lean);
    else v.set(keep(focus?.x ?? W / 2, W), 0.8, keep(focus?.z ?? H / 2, H));
    at.lerp(v, jump ? 1 : 1 - Math.exp(-dt * 4));
    const hw = wide / 2;
    Object.assign(cam, { left: -hw, right: hw, top: hw / tall, bottom: -hw / tall });
    cam.updateProjectionMatrix();
    cam.position.copy(at).add(CAM);
    cam.lookAt(at);
    cam.updateMatrixWorld();
  }
  const a = new T.Color();
  const b = new T.Color();
  function drawLight(w: World): void {
    const day = daylight(w);
    sky.color.copy(a.set(0xa8b8e8).lerp(b.set(0xfff4e4), day));
    sky.intensity = outside(place) ? 0.95 + day * 1.15 : 1.45 + day * 0.6;
    if (isCave(place)) { sky.color.set(0x9a94b8); sky.intensity = 0.8; sun.color.set(0x8f9ad8); sun.intensity = 0.55; sun.target.position.copy(at); sun.position.copy(at).add(v.set(7, 15, 5.5)); return; } // 던전은 낮에도 어둡다
    sun.color.copy(a.set(0x9fb2ff).lerp(b.set(0xffe9c8), day).lerp(b.set(0xffab6b), dusk(w) * 0.6));
    sun.intensity = 1.1 + day * 1.3;
    sun.target.position.copy(at);
    sun.position.copy(at).add(v.set(7, 15, 5.5));
    if (outside(place) && skyOf(w) !== 'clear') { sky.intensity *= 0.75; sun.intensity *= 0.75; } // 비나 눈이 오면 어둑하다
  }
  // ── 비와 눈: 바깥에서만, 카메라가 보는 곳 둘레에 흘린다 ──
  const DROPS = 300;
  const [SPAN, TALL] = [36, 14];
  const flakes = Array.from({ length: DROPS }, (_, i) => [((i * 0.6180339) % 1) * SPAN, ((i * 0.7548776) % 1) * TALL, ((i * 0.5698403) % 1) * SPAN]);
  const rainAt = new Float32Array(DROPS * 6);
  const snowAt = new Float32Array(DROPS * 3);
  const rain = new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(rainAt, 3)), new T.LineBasicMaterial({ color: 0xb8d0ea, transparent: true, opacity: 0.6 }));
  const snow = new T.Points(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(snowAt, 3)), new T.PointsMaterial({ color: 0xffffff, size: 4, sizeAttenuation: false }));
  for (const o of [rain, snow]) { o.frustumCulled = false; o.visible = false; sc.add(o); }
  let fall = 0;
  function drawSky(w: World, dt: number): void {
    const k = outside(place) ? skyOf(w) : 'clear';
    rain.visible = k === 'rain';
    snow.visible = k === 'snow';
    if (k === 'clear') return;
    fall += dt;
    const wrap = (n: number, m: number) => ((n % m) + m) % m;
    flakes.forEach(([x0, y0, z0], i) => {
      const y = wrap(y0 - fall * (k === 'rain' ? 16 : 1.4), TALL);
      const x = at.x - SPAN / 2 + wrap(x0 + (k === 'snow' ? Math.sin(fall * 0.8 + i) * 0.6 : fall * 1.5), SPAN);
      const z = at.z - SPAN / 2 + z0;
      if (k === 'rain') rainAt.set([x, y, z, x + 0.08, y + 0.7, z], i * 6);
      else snowAt.set([x, y, z], i * 3);
    });
    (k === 'rain' ? rain : snow).geometry.attributes.position.needsUpdate = true;
  }

  // ── 손가락이 가리키는 것 ──
  const ray = new T.Raycaster();
  const ground = new T.Plane(new T.Vector3(0, 1, 0), 0);
  function aim(x: number, y: number): [number, number] {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), cam);
    return [x - r.left, y - r.top];
  }

  // ── 한 사람만: 캐릭터 만들기와 얼굴 그림 ──
  function studio(): T.Scene {
    const s = new T.Scene();
    const l = new T.DirectionalLight(0xfff0dd, 2);
    l.position.set(2, 3, 4);
    s.add(l, new T.HemisphereLight(0xffffff, 0xa08070, 2.2));
    return s;
  }
  const stand = studio();
  const eye = new T.PerspectiveCamera(24, 1, 0.1, 20);
  let model: { key: string; o: Pick<Look, 'acts' | 'mixer' | 'cur' | 'root'> } | null = null;
  const faces = new Map<string, string>();
  const things = new Map<ItemId, string>();

  return {
    draw(w: World, dt: number, run: boolean): void {
      const my = me(w) ?? null;
      const to = my?.place ?? 'village';
      const key = to === 'home' || to === 'upstairs' ? homeKey(w) : to === 'village' ? `${wideKey(w)}:${seasonOf(w.day)}` : to === 'meadow' || to === 'farm' ? seasonOf(w.day) : isCave(to) ? floorKey(w, to) : undefined;
      if (key !== undefined && stages[to] && stages[to].key !== key) { // 집을 늘렸거나 모양을 바꿨다. 마을은 숲을 걷어 냈다. 계절이 바뀌었다. 던전은 층이 바뀌었다
        sc.remove(stages[to].root); // ponytail: 가구 모델과 함께 쓰는 재질이라 dispose하지 않는다. 늘리기는 판에 두 번뿐
        delete stages[to];
        if (place === to) place = null;
      }
      if (to !== place) enter(to, w);
      dims = to === 'village' ? [PLACES.village.w, sizeOf(w, to)[1]] : sizeOf(w, to); // 마을은 숲 사이 오솔길을 걷는 나를 따라가게 좌우로는 끝까지
      for (const [id, o] of looks) if (!w.people.some((q) => q.id === id) && !w.vis.some((g) => `g:${g.id}` === id)) drop(id, o); // 다른 칸을 열었다. 손님이 떠났다
      drawCamera(to, look.target(w), dt);
      drawPeople(w, dt, run);
      drawFoes(w, dt, run);
      drawPests(w, dt, run);
      drawTies(w);
      drawLight(w);
      drawSky(w, dt);
      stages[to]!.update(w, my, dt);
      const o = my && looks.get('me');
      spot.visible = !!o && !my.hidden && my.anim !== 'lay';
      if (o) { spot.position.x = o.x; spot.position.z = o.z; }
      tap.material.opacity -= dt * 1.4;
      tap.visible = tap.material.opacity > 0;
      tap.scale.setScalar(1.6 - tap.material.opacity * 0.6);
      R.render(sc, cam);
    },
    // 화면 좌표(clientX, clientY)에 있는 사람, 가구, 문. 나는 빼고 본다
    hit(w: World, x: number, y: number): Hit {
      const [px, py] = aim(x, y);
      let best: Person | null = null;
      let d = 30;
      for (const q of w.people) {
        const o = looks.get(q.id);
        if (!o || !shown(q) || q.id === 'me') continue;
        const [a, b] = toScreen(o.x, 1, o.z);
        const e = Math.hypot(a - px, b - py);
        if (e < d) { d = e; best = q; }
      }
      let foe: number | null = null;
      let near = 40;
      for (const [id, q] of mobs) {
        if (q.gone) continue;
        const [a, b] = toScreen(q.x, q.high / 2, q.z);
        const e = Math.hypot(a - px, b - py);
        if (e < near) { near = e; foe = id; }
      }
      // 손가락은 굵다. 딱 맞지 않으면 둘레도 본다
      let o: T.Object3D | null = null;
      for (const [a, b] of [[0, 0], [0, -10], [0, 10], [-10, 0], [10, 0]]) {
        aim(x + a, y + b);
        o = (place && ray.intersectObject(stages[place]!.root, true)[0]?.object) ?? null;
        while (o && o.userData.f === undefined && !o.userData.exit) o = o.parent;
        if (o) break;
      }
      return { p: best, f: o?.userData.f ?? null, exit: o?.userData.exit || null, foe };
    },
    floor(x: number, y: number): { x: number; z: number } | null { aim(x, y); return ray.ray.intersectPlane(ground, new T.Vector3()); },
    // 카메라: 확대·축소, 밀기, 따라가기
    follow: look.follow,
    home: look.home,
    away: look.away,
    zoom(by: number): void { if (place && vw) look.zoom(by, place, vw, vh, dims); },
    room(): void { if (place && vw) look.room(place, vw, vh, dims); },
    pan(x0: number, y0: number, x1: number, y1: number): void {
      const a = this.floor(x0, y0);
      const b = this.floor(x1, y1);
      if (a && b && place) look.pan(at, a.x - b.x, a.z - b.z, place, dims);
    },
    ghost(c: { x: number; z: number; w: number; d: number } | null, ok: boolean): void {
      ghost.visible = !!c;
      if (!c) return;
      ghost.scale.set(c.w, c.d, 1);
      ghost.position.set(c.x + c.w / 2, 0.04, c.z + c.d / 2);
      ghost.material.color.set(ok ? 0x4caf50 : 0xe0453a);
    },
    mark(x: number, z: number): void { tap.position.x = x; tap.position.z = z; tap.material.opacity = 1; },
    // 캐릭터 만들기: 한 사람만 크게
    pose(h: Wear, turn: number, dt: number): void {
      const key = JSON.stringify(h);
      if (model?.key !== key) {
        if (model) stand.remove(model.o.root);
        model = { key, o: { ...m.person(h), acts: {}, cur: '' } };
        stand.add(model.o.root);
        play(model.o, 'idle', 1);
      }
      resize();
      model.o.root.rotation.y = turn;
      model.o.mixer.update(dt);
      eye.aspect = vw / vh;
      eye.position.set(0, 1.5, 5.6);
      eye.lookAt(0, 0.98, 0);
      eye.updateProjectionMatrix();
      R.render(stand, eye);
    },
    poseEnd(): void { for (const [id, o] of mobs) scrap(id, o); for (const [tag] of ours.values()) tag.hidden = true; for (const o of looks.values()) { o.bubble.hidden = true; o.face.hidden = true; } vw = 0; },
    face(h: Wear): string {
      const key = JSON.stringify(h);
      const old = faces.get(key);
      if (old) return old;
      const y = h.race ? 1.32 * (RACE[h.race][1] - 1) : 0; // 키가 다른 종족은 목 높이(1.32)만큼 따라 올리거나 내린다
      const url = snap(h, 'idle', 0.3, 112, [1.1, 1.75 + y, 2.7], [0, 1.47 + y, 0.05], 24, false);
      faces.set(key, url);
      return url;
    },
    // 온몸을 한 동작의 t초째로 찍는다(겉모습을 화면 도구로 볼 때)
    // 내 집 물건 하나만 따로 찍은 그림(꾸미기 목록)
    thing(k: ItemId): string {
      const old = things.get(k);
      if (old) return old;
      const s = studio();
      const g = new T.Group();
      buildFurniture(m, g, [{ id: -1, place: 'home', kind: ITEMS[k].kind, x: 0, z: 0, r: 0, by: [], item: k }], 'home');
      s.add(g);
      const box = new T.Box3().setFromObject(g);
      const mid = box.getCenter(new T.Vector3());
      const r = Math.max(0.4, box.getBoundingSphere(new T.Sphere()).radius);
      const fov = 24;
      const c = new T.PerspectiveCamera(fov, 1, 0.1, 60);
      c.position.copy(CAM).normalize().multiplyScalar(r / Math.sin((fov / 2) * (Math.PI / 180)) / 0.9).add(mid); // 감싸는 구가 화면의 9할쯤 차게
      c.lookAt(mid);
      const url = shoot(s, c, 160);
      things.set(k, url);
      return url;
    },
    figure(h: Wear, anim = 'idle', t = 0.3, turn = 0.5, armed = true, up = 1.5, far = 3.6): string {
      return snap(h, anim, t, 320, [Math.sin(turn) * far, up, Math.cos(turn) * far], [0, 0.85, 0], 30, armed);
    },
  };
}
