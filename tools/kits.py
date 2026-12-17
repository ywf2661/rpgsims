# 새 사람의 소품(앞치마, 망치, 수염 따위)을 상자 몇 개로 만들어 전사 뼈대에 붙이고 public/models.json의 kits에 넣는다.
# blender -b --factory-startup -P tools/kits.py -- assets/characters/Blends/Warrior.blend public/models.json
# 갈래: B 몸에 붙는 것, W 싸울 때 손에 쥐는 도구, K 싸우지 않을 때 몸에 걸어 두는 도구
# 좌표는 블렌더의 쉬는 자세(앞이 -y, 위가 +z). 칠은 팔레트(PAL) 칸의 가운데를 찍는다. 면마다 점을 따로 둬서 각진 그림체를 맞춘다
import bpy, sys, json, base64, array, struct, zlib
from mathutils import Vector
BLEND, OUT = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.open_mainfile(filepath=BLEND, use_scripts=False)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
names = [b.name for b in arm.data.bones]
J = {n: i for i, n in enumerate(names)}

PAL = ['#5a3a22', '#38241a', '#4a4e55', '#4f3a28', '#2a1e16', '#8a6a44', '#7a8088', '#1e1e22']  # 화면이 사람을 1.75배 밝게 그려서 어둡게 둔다  # 가죽, 짙은 가죽, 쇠, 나무, 수염, 밝은 가죽, 밝은 쇠, 검은 쇠
C = {k: i for i, k in enumerate(['leather', 'dark', 'iron', 'wood', 'beard', 'tan', 'steel', 'black'])}
CELL = 32

def png(path_rows, w, h):  # 팔레트 그림(RGB)을 PNG 바이트로
    raw = b''.join(b'\x00' + bytes(r) for r in path_rows)
    chunk = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')

def prism(c, col, wf):
    """c: 점 여덟(아래 넷 앞왼·앞오·뒤오·뒤왼, 위 넷 같은 차례). wf(점) → {뼈: 무게}"""
    F = [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
    tris = []
    mid = sum((Vector(p) for p in c), Vector()) / 8
    for f in F:
        a, b, cc, d = (Vector(c[i]) for i in f)
        n = (b - a).cross(d - a).normalized()
        if n.dot((a + b + cc + d) / 4 - mid) < 0: n, b, d = -n, d, b  # 바깥을 보게
        for t in ((a, b, cc), (a, cc, d)): tris.append((t, n, col, wf))
    return tris

def box(x0, x1, y0, y1, z0, z1, col, wf, top=None):
    """축에 맞춘 상자. top=(x0, x1, y0, y1)이면 윗면만 그 크기(사다리꼴)"""
    tx0, tx1, ty0, ty1 = top or (x0, x1, y0, y1)
    return prism([(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (tx0, ty0, z1), (tx1, ty0, z1), (tx1, ty1, z1), (tx0, ty1, z1)], col, wf)

def bar(a, b, w, d, col, wf, side=(0, 1, 0)):
    """a에서 b로 가는 막대. w: 옆 폭, d: side 쪽 두께"""
    a, b = Vector(a), Vector(b); ax = (b - a).normalized(); u = Vector(side).cross(ax).normalized() * w / 2; v = ax.cross(u).normalized() * d / 2
    c = [a - u - v, a + u - v, a + u + v, a - u + v, b - u - v, b + u - v, b + u + v, b - u + v]
    return prism([tuple(p) for p in c], col, wf)

one = lambda b: (lambda p: {b: 1})
def skirt_w(p):  # 위는 엉덩이, 아래로 갈수록 두 허벅지에 반씩(걸으면 가운데, 앉으면 함께 들린다)
    t = max(0, min(1, (1.30 - p.z) / 0.55))
    return {'Hips': 1 - t, 'UpperLeg.L': t / 2, 'UpperLeg.R': t / 2}

# ── 브람: 떠돌던 대장장이. 가죽 앞치마, 망치, 수염 ──
def bram():
    B = []
    B += box(-0.19, 0.19, -0.335, -0.30, 1.38, 1.98, C['leather'], one('Torso'), top=(-0.16, 0.16, -0.335, -0.30))  # 가슴받이
    B += box(-0.07, 0.07, -0.345, -0.333, 1.55, 1.72, C['dark'], one('Torso'))  # 가슴 주머니
    for x in (-0.15, 0.15): B += bar((x, -0.33, 1.96), (x * 1.1, -0.12, 2.12), 0.045, 0.03, C['dark'], one('Torso'))  # 목끈
    B += box(-0.30, 0.30, -0.30, -0.22, 1.30, 1.40, C['dark'], one('Hips'))  # 허리끈
    B += box(-0.33, 0.33, -0.30, -0.25, 0.55, 1.31, C['leather'], skirt_w, top=(-0.29, 0.29, -0.30, -0.25))  # 치마
    B += box(-0.24, -0.04, -0.315, -0.298, 0.95, 1.18, C['dark'], skirt_w)  # 치마 주머니 둘
    B += box(0.04, 0.24, -0.315, -0.298, 0.95, 1.18, C['dark'], skirt_w)
    gx, gy, gz = (arm.matrix_world @ arm.data.bones['Weapon.R'].head_local)
    W = []
    W += box(gx - 0.035, gx + 0.035, gy - 0.95, gy + 0.18, gz - 0.035, gz + 0.035, C['wood'], one('Weapon.R'))  # 자루
    W += box(gx - 0.10, gx + 0.10, gy - 1.08, gy - 0.82, gz - 0.24, gz + 0.16, C['iron'], one('Weapon.R'))  # 머리
    W += box(gx - 0.105, gx + 0.105, gy - 1.085, gy - 0.815, gz - 0.27, gz - 0.24, C['steel'], one('Weapon.R'))  # 치는 면
    K = []  # 싸우지 않을 때: 등에 비스듬히 멘 망치(왼쪽 허리에서 오른쪽 어깨 위로)
    lo, hi = Vector((0.30, 0.42, 1.20)), Vector((-0.30, 0.42, 2.25))
    K += bar(lo, hi, 0.07, 0.07, C['wood'], one('Torso'))
    ax = (hi - lo).normalized(); across = Vector((0, 1, 0)).cross(ax).normalized()
    K += bar(hi - ax * 0.13 - across * 0.24, hi - ax * 0.13 + across * 0.16, 0.26, 0.20, C['iron'], one('Torso'), side=tuple(ax))
    K += bar(hi - ax * 0.13 - across * 0.27, hi - ax * 0.13 - across * 0.24, 0.27, 0.21, C['steel'], one('Torso'), side=tuple(ax))
    K += bar((0.36, 0.0, 1.35), (-0.36, 0.30, 2.05), 0.06, 0.03, C['dark'], one('Torso'))  # 멜빵(가슴을 가로지른다)
    return {'B': B, 'W': W, 'K': K}

KITS = {'bram': bram()}

b64 = lambda a: base64.b64encode(a.tobytes()).decode()
def pack(tris):
    P, N, U, Jn, Wt, I = [], [], [], [], [], []
    for pts, n, col, wf in tris:
        for p in pts:
            w = sorted(((J[b], x) for b, x in wf(p).items() if x > 0.01), key=lambda q: -q[1])[:4]
            s = sum(x for _, x in w); w += [(0, 0)] * (4 - len(w))
            I.append(len(P) // 3); P += [round(v * 8000) for v in p]; N += [round(v * 127) for v in n]; U += [round((col + 0.5) / len(PAL) * 4096), 2048]
            Jn += [b for b, _ in w]; Wt += [round(x / s * 255) if s else 0 for _, x in w]
    return [b64(array.array('h', P)), b64(array.array('b', N)), b64(array.array('h', U)), b64(array.array('B', Jn)), b64(array.array('B', Wt)), b64(array.array('H', I))]

d = json.load(open(OUT, encoding='utf8'))
d['kits'] = {k: {t: pack(v) for t, v in parts.items()} for k, parts in KITS.items()}
rgb = [tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) for h in PAL]
rows = [[c for x in range(len(PAL) * CELL) for c in rgb[x // CELL]] for _ in range(CELL // 2)]
d['tex']['kit'] = 'data:image/png;base64,' + base64.b64encode(png(rows, len(PAL) * CELL, CELL // 2)).decode()
open(OUT, 'w', encoding='utf8', newline='\n').write(json.dumps(d, separators=(',', ':')))
print('## kits', {k: {t: len(v) for t, v in p.items()} for k, p in KITS.items()})
