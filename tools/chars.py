# Quaternius RPG Characters(CC0)에 Universal Animation Library(CC0)의 앉기·눕기·먹기 동작을 옮겨 입혀 JSON으로 뽑는다.
# blender -b --factory-startup -P chars.py -- <Blends 폴더> <UAL1.glb> <UAL2.glb> <출력.json>
import bpy, sys, json
from mathutils import Matrix, Quaternion
D, U1, U2, OUT = sys.argv[sys.argv.index('--') + 1:]
FPS = 15
SIDE = [('L', 'L', 'l'), ('R', 'R', 'r')]
MAP = {'Hips': ('DEF-hips', 'pelvis'), 'Abdomen': ('DEF-spine.001', 'spine_01'), 'Torso': ('DEF-spine.003', 'spine_03'), 'Neck': ('DEF-neck', 'neck_01'), 'Head': ('DEF-head', 'Head')}
for s, a, b in SIDE:
    MAP.update({f'Shoulder.{s}': (f'DEF-shoulder.{a}', f'clavicle_{b}'), f'UpperArm.{s}': (f'DEF-upper_arm.{a}', f'upperarm_{b}'), f'LowerArm.{s}': (f'DEF-forearm.{a}', f'lowerarm_{b}'), f'Fist.{s}': (f'DEF-hand.{a}', f'hand_{b}'),
                f'UpperLeg.{s}': (f'DEF-thigh.{a}', f'thigh_{b}'), f'LowerLeg.{s}': (f'DEF-shin.{a}', f'calf_{b}'), f'Foot.{s}': (f'DEF-foot.{a}', f'foot_{b}')})
SRC = [(U1, 0, {'sit': 'Sitting_Idle_Loop', 'sittalk': 'Sitting_Talking_Loop', 'talk': 'Idle_Talking_Loop', 'dance': 'Dance_Loop', 'use': 'Interact', 'kneel': 'Fixing_Kneeling', 'walk2': 'Walk_Loop'}),
       (U2, 1, {'lay': 'LayToIdle', 'eat': 'Consume', 'fold': 'Idle_FoldArms_Loop', 'yes': 'Yes', 'carry': 'Walk_Carry_Loop'})]

def setact(arm, act):
    arm.animation_data_create(); arm.animation_data.action = act
    if getattr(act, 'slots', None): arm.animation_data.action_slot = act.slots[0]

# 1) 동작집: 뼈마다 '쉬는 자세에서 얼마나 돌았나'와 엉덩이 이동을 프레임마다 적는다
moves = {}
for path, k, want in SRC:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    for t in list(arm.animation_data.nla_tracks) if arm.animation_data else []: arm.animation_data.nla_tracks.remove(t)
    W = arm.matrix_world.copy()
    rest = {n: (W @ arm.data.bones[v[k]].matrix_local) for n, v in MAP.items()}
    tp = next(a for a in bpy.data.actions if 'TPose' in a.name)
    for out, name in want.items():
        act = next(a for a in bpy.data.actions if a.name == name or a.name.startswith(name))
        setact(arm, act); f0, f1 = act.frame_range; n = max(1, round((f1 - f0) / bpy.context.scene.render.fps * FPS)); fr = []
        for i in range(n + 1):
            f = f0 + (f1 - f0) * i / n; bpy.context.scene.frame_set(int(f), subframe=f - int(f))
            o = {}
            for b, v in MAP.items():
                m = W @ arm.pose.bones[v[k]].matrix
                o[b] = (m.to_quaternion() @ rest[b].to_quaternion().inverted())
            o['_hip'] = ((W @ arm.pose.bones[MAP['Hips'][k]].matrix).translation - rest['Hips'].translation) / rest['Hips'].translation.z
            fr.append(o)
        moves[out] = fr
    # 동작집의 팔다리가 쉬는 자세에서 향하는 쪽(T자세와 A자세 차이를 맞추는 데 쓴다)
    heads = {b: W @ arm.data.bones[v[k]].head_local for b, v in MAP.items()}
    moves['_dir%d' % k] = {a: (heads[b] - heads[a]).normalized() for a, b in [(f'UpperArm.{s}', f'LowerArm.{s}') for s in 'LR'] + [(f'LowerArm.{s}', f'Fist.{s}') for s in 'LR'] + [(f'UpperLeg.{s}', f'LowerLeg.{s}') for s in 'LR'] + [(f'LowerLeg.{s}', f'Foot.{s}') for s in 'LR']}

r = lambda v, n=4: [round(x, n) for x in v]
out = {'bones': [], 'clips': {}, 'chars': {}, 'fps': FPS, 'heads': {}, 'headuv': {}, 'hairuv': {}, 'handuv': {}, 'grip': {}}
# 머리 부품(머리카락, 수염, 두건, 가면). 다른 직업의 옷에도 씌운다
HAIR = {'Warrior': ['Face'], 'Wizard': ['Face'], 'Ranger': ['Cloak'], 'Rogue': ['Face'], 'Monk': ['Monk.001'], 'Cleric': ['Head']}
BEADS = {'Monk': 'Monk.001'}  # 구슬 열 알은 점이 146개씩인 조각이고, 수염 가닥은 50개 아래다
NATIVE = {'Warrior': {'idle': 'Idle', 'walk': 'Walk', 'run': 'Run', 'pick': 'PickUp', 'punch': 'Punch', 'sword': 'Sword_Attack', 'hit': 'RecieveHit'}, 'Wizard': {'spell': 'Spell1'}, 'Monk': {'kata': 'Attack'}}
for n in ['Warrior', 'Wizard', 'Ranger', 'Rogue', 'Monk', 'Cleric']:
    bpy.ops.wm.open_mainfile(filepath=f'{D}/{n}.blend', use_scripts=False)
    sc = bpy.context.scene; arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); bones = list(arm.data.bones); names = [b.name for b in bones]
    W = arm.matrix_world.copy(); RL = {b.name: W @ b.matrix_local for b in bones}
    if not out['bones']:
        base = RL
        for b in bones:
            m = RL[b.name] if not b.parent else RL[b.parent.name].inverted() @ RL[b.name]; l, q, s = m.decompose()
            out['bones'].append([b.name, names.index(b.parent.name) if b.parent else -1, r(l), r(q), r(s)])
    print('## rest diff', n, max((RL[k].translation - base[k].translation).length for k in base if k in RL), names == [b[0] for b in out['bones']], 'scale', W.to_scale())
    def clip(key, frames):  # frames: [{뼈: 월드 행렬}] → 부모 기준 이동·회전
        C = {}
        for b in bones:
            T, Q = [], []
            for fr in frames:
                m = fr[b.name] if not b.parent else fr[b.parent.name].inverted() @ fr[b.name]; l, q, s = m.decompose()
                if Q and sum(x * y for x, y in zip(Q[-1], q)) < 0: q = -q
                T.append(r(l)); Q.append(r(q))
            same = lambda A, e: all(max(abs(x - y) for x, y in zip(a, A[0])) < e for a in A)
            C[b.name] = [T[:1] if same(T, 4e-3) else T, Q[:1] if same(Q, 2e-3) else Q]
        out['clips'][key] = [len(frames), C]
    for key, an in NATIVE.get(n, {}).items():
        act = bpy.data.actions[an]; setact(arm, act); f0, f1 = act.frame_range; N = max(1, round((f1 - f0) / sc.render.fps * FPS)); fr = []
        for i in range(N + 1):
            f = f0 + (f1 - f0) * i / N; sc.frame_set(int(f), subframe=f - int(f)); ev = arm.evaluated_get(bpy.context.evaluated_depsgraph_get())
            fr.append({b.name: W @ ev.pose.bones[b.name].matrix for b in bones})
        clip(key, fr)
    if n == 'Warrior':
        hz = RL['Hips'].translation.z; H = {k: RL[k].translation for k in RL}
        def ends(a):
            b = {'UpperArm': 'LowerArm', 'LowerArm': 'Fist', 'UpperLeg': 'LowerLeg', 'LowerLeg': 'Foot'}[a[:-2]] + a[-2:]; return (H[b] - H[a]).normalized()
        for k, (_, idx, want) in enumerate(SRC):
            fix = {a: ends(a).rotation_difference(d) for a, d in moves['_dir%d' % idx].items()}
            for key in want:
                frs = []
                for o in moves[key]:
                    pose = {}
                    for b in bones:
                        pr = pose[b.parent.name] if b.parent else None; rest = RL[b.name]
                        loc = (pr @ RL[b.parent.name].inverted() @ rest) if pr else rest.copy()
                        nm = b.name
                        if nm == 'Body': loc = Matrix.Translation(o['_hip'] * hz) @ rest
                        elif nm in MAP and not nm.startswith('Foot'):
                            q = o[nm] @ fix.get(nm, Quaternion()) @ rest.to_quaternion()
                            loc = Matrix.LocRotScale(loc.translation, q, rest.to_scale())
                        pose[nm] = loc
                    for s in 'LR':  # 이 뼈대는 발이 다리에 안 붙어 있다(발끝으로 다리를 끄는 구조) — 정강이 끝에 붙인다
                        ll = pose[f'LowerLeg.{s}']; end = ll @ RL[f'LowerLeg.{s}'].inverted() @ RL[f'Foot.{s}'].translation
                        pose[f'Foot.{s}'] = Matrix.LocRotScale(end, o[f'Foot.{s}'] @ RL[f'Foot.{s}'].to_quaternion(), RL[f'Foot.{s}'].to_scale())
                    frs.append(pose)
                clip(key, frs)
    # 모델: 쉬는 자세로 굳혀 점·법선·그림 좌표·뼈 무게. 태그 B 몸(옷), H 머리 부품, W 무기, S 어깨 보호대(갑옷을 사면 붙인다)
    arm.data.pose_position = 'REST'; sc.frame_set(1); dg = bpy.context.evaluated_depsgraph_get(); parts = []
    meshes = [o for o in bpy.data.objects if o.type == 'MESH' and len(o.data.polygons)]
    body = max((o for o in meshes if o.parent_type == 'OBJECT'), key=lambda o: len(o.data.polygons))
    hu, headuv, handuv = [], [], []
    out['grip'][n] = r(RL['Weapon.R'].translation)  # 무기를 쥔 자리. 무기를 키울 때 가운데로 쓴다
    for o in meshes:
        e = o.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles(); uv = me.uv_layers.active.data; M = o.matrix_world; NM = M.to_3x3().inverted().transposed(); gn = {g.index: g.name for g in o.vertex_groups}
        tag = 'W' if any(w in o.name for w in ('Sword', 'Staff', 'Bow', 'Dagger')) else 'H' if o.name in HAIR[n] else 'S' if o.name.startswith('ShoulderPad') else 'B'
        tags = {t.index: tag for t in me.loop_triangles}
        if o.name == BEADS.get(n):  # 수도사의 염주는 수염과 한 부품이다. 떨어진 조각 가운데 큰 것(구슬)을 옷에 붙인다
            up = list(range(len(me.vertices)))
            def root(i):
                while up[i] != i: up[i] = up[up[i]]; i = up[i]
                return i
            for t in me.loop_triangles: a = root(t.vertices[0]); [up.__setitem__(root(v), a) for v in t.vertices[1:]]
            isl = {}
            for v in me.vertices: isl.setdefault(root(v.index), []).append(v.index)
            low = {k for k, vs in isl.items() if len(vs) >= 100}
            print('  beads', len(low), 'of', len(isl))
            tags = {t.index: 'B' if root(t.vertices[0]) in low else 'H' for t in me.loop_triangles}
        dom = lambda vi: max(me.vertices[vi].groups, key=lambda x: x.weight).group if me.vertices[vi].groups else -1
        if o == body:  # 머리 상자: 가장 무거운 뼈가 Head인 점들
            hv = [vi for vi in range(len(me.vertices)) if gn.get(dom(vi)) == 'Head']; hp = [M @ me.vertices[vi].co for vi in hv]; hs = set(hv)
            out['heads'][n] = [r([min(p[i] for p in hp) for i in range(3)]), r([max(p[i] for p in hp) for i in range(3)])]
            headuv += [[r(uv[li].uv) for li in t.loops] for t in me.loop_triangles if all(v in hs for v in t.vertices)]
            fs = {vi for vi in range(len(me.vertices)) if str(gn.get(dom(vi))).startswith('Fist')}  # 손: 수도사의 장갑 색을 바꿀 자리
            handuv += [[r(uv[li].uv) for li in t.loops] for t in me.loop_triangles if all(v in fs for v in t.vertices)]
        hu += [[r(uv[li].uv) for li in t.loops] for t in me.loop_triangles if tags[t.index] == 'H']
        for tag in sorted(set(tags.values())):
          P, Nn, U, J, Wt, seen, I = [], [], [], [], [], {}, []
          for t in me.loop_triangles:
            if tags[t.index] != tag: continue
            for li in t.loops:
                vi = me.loops[li].vertex_index; u = uv[li].uv; nr = (NM @ me.corner_normals[li].vector).normalized(); key = (vi, round(u[0], 4), round(u[1], 4), round(nr[0], 2), round(nr[1], 2), round(nr[2], 2))
                if key not in seen:
                    seen[key] = len(P) // 3; v = me.vertices[vi]; P += r(M @ v.co); Nn += r(nr, 2); U += r(u)
                    g = sorted([(names.index(gn[x.group]), x.weight) for x in v.groups if gn.get(x.group) in names and x.weight > .01], key=lambda x: -x[1])[:4]
                    if not g: g = [(names.index(o.parent_bone) if o.parent_bone in names else names.index('Head' if 'Face' in o.name or o.name == 'Head' else 'Torso'), 1)]
                    t_ = sum(x[1] for x in g); g += [(0, 0)] * (4 - len(g)); J += [x[0] for x in g]; Wt += [round(x[1] / t_, 3) for x in g]
                I.append(seen[key])
          print('  part', o.name, tag, len(I) // 3, [m.name for m in me.materials if m], o.parent_type, o.parent_bone)
          parts.append([o.name, tag, P, Nn, U, J, Wt, I])
        e.to_mesh_clear()
    out['chars'][n] = parts; out['headuv'][n] = headuv; out['hairuv'][n] = hu; out['handuv'][n] = handuv
json.dump(out, open(OUT, 'w'))
print('## clips', {k: v[0] for k, v in out['clips'].items()})
