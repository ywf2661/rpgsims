# 각진 도형 도우미: 상자, 막대, 각진 원기둥(뿔), 팔레트 PNG. kits.py(사람 소품)와 decor.py(집 소품)가 같이 쓴다. 블렌더의 mathutils가 있어야 한다
# 삼각형 하나는 ((점 셋), 법선, 팔레트 칸, wf). wf는 kits.py가 뼈 무게를 다는 데 쓰고 decor.py는 None을 넘긴다
import struct, zlib, math
from mathutils import Vector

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

def ring(c, ax, r0, r1, h, col, wf, n=8, sq=1.0, rot=0.0):
    """각진 원기둥(뿔). c: 밑면 가운데, ax: 축, r0·r1: 밑과 위 반지름(0이면 뾰족), h: 높이, n: 모서리 수, sq: 둘째 방향 반지름 배율"""
    c, ax = Vector(c), Vector(ax).normalized()
    e1 = Vector((1, 0, 0)) if abs(ax.x) < 0.9 else Vector((0, 0, 1))
    e1 = (e1 - ax * e1.dot(ax)).normalized(); e2 = ax.cross(e1)
    at = lambda r, k, z: c + ax * z + (e1 * math.cos(2 * math.pi * k / n + rot) + e2 * math.sin(2 * math.pi * k / n + rot) * sq) * r
    lo, hi, mid = [at(r0, k, 0) for k in range(n)], [at(r1, k, h) for k in range(n)], c + ax * h / 2
    tris = []
    def tri(a, b, cc):
        nn = (b - a).cross(cc - a)
        if nn.length < 1e-9: return
        nn.normalize()
        if nn.dot((a + b + cc) / 3 - mid) < 0: nn, b, cc = -nn, cc, b
        tris.append(((a, b, cc), nn, col, wf))
    for k in range(n):
        a, b, a2, b2 = lo[k], lo[(k + 1) % n], hi[k], hi[(k + 1) % n]
        if r0 > 0: tri(a, b, b2 if r1 > 0 else a2)
        if r1 > 0: tri(a, b2, a2)
        if r0 > 0: tri(c, a, b)
        if r1 > 0: tri(c + ax * h, a2, b2)
    return tris
