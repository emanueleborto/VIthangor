"""Oggetti di scena delle sezioni: stessa materia e stessa luce della figura."""
import sys; from render import *; import render, vithangor as vt
from geo import *
import bpy
MATS.update({'brick': ('#3a3d46', 0, .85), 'page': ('#d9cdb4', 0, .75), 'cover': ('#3b2b5c', 0, .5), 'cover2': ('#54392a', 0, .5), 'canvas': ('#5b4a35', 0, .75), 'canvas_dark': ('#3d3124', 0, .8), 'glassv': ('#7f5bd8', 0, .08, .55), 'log': ('#4a3122', 0, .85), 'potion': ('#a33a3a', 0, .1, .35), 'night': ('#322650', .1, .28)})
g = np.random.default_rng(4)
def rh(m, c, r, mat, n=V(0, -1, 0), d=.02, b='x'):
    n = norm(n); s = norm(np.cross(V(0, 0, 1), n) if abs(n[2]) < .95 else V(1, 0, 0)); u = np.cross(n, s); c = np.asarray(c, float)
    m.add([c + s * r, c + u * r * 1.3, c - s * r, c - u * r * 1.3, c + n * d], [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]], mat, b)
def d20(m):
    p = (1 + 5 ** .5) / 2; P = np.array([(-1, p, 0), (1, p, 0), (-1, -p, 0), (1, -p, 0), (0, -1, p), (0, 1, p), (0, -1, -p), (0, 1, -p), (p, 0, -1), (p, 0, 1), (-p, 0, -1), (-p, 0, 1)], float); P /= np.linalg.norm(P[0])
    from scipy.spatial import ConvexHull
    F = ConvexHull(P).simplices; C = P[F].mean(1); i0 = 0
    a = norm(C[i0]); b = norm(V(.10, -1, .22)); v = np.cross(a, b); K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); R = np.eye(3) + K + K @ K / (1 + a @ b); P = P @ R.T
    f0 = P[F[i0]]; c = f0.mean(0); n = norm(c); top = max(f0, key=lambda q: q[2]); u = norm(top - c); up = norm(V(0, 0, 1) - n * n[2]); ang = np.arctan2(np.cross(u, up) @ n, u @ up); P = P @ rot(n, np.degrees(ang)).T
    m.hull(P * .97, 'bronze', 'x', var=.03)
    nums = [20, 2, 8, 14, 12, 18, 4, 11, 16, 6, 9, 3, 17, 10, 15, 1, 13, 7, 19, 5]; T = []
    for k, f in enumerate(F):
        q = P[f]; c = q.mean(0); n = norm(c); q2 = c + (q - c) * .84 + n * .035; q1 = c + (q - c) * .90
        m.hull(np.vstack([q1, q2]), 'night', 'x', var=.10)
        if n[1] < -.05: T.append((nums[0] if k == i0 else nums[1:][(k * 7) % 19], c + n * .037, n, norm(max(q, key=lambda x: x[2] if n[1] < 0 else -x[2]) - c)))
    return T
def keys(m):
    m.ring(V(0, .02, .62), V(.25, 1, .1), .30, .045, .05, 'iron', 'x', sides=12)
    for ang, L, mat, dx in ((-17, 1.15, 'bronze', -.13), (13, 1.32, 'iron', .12)):
        R = rot((0, 1, 0), ang); O = V(dx, -.05 - (.06 if ang > 0 else 0), .36); X = lambda p: O + R @ np.asarray(p, float)
        for a, b in (((0, 0, .16), (.17, 0, -.03)), ((.17, 0, -.03), (0, 0, -.24)), ((0, 0, -.24), (-.17, 0, -.03)), ((-.17, 0, -.03), (0, 0, .16))): m.tube([X(a), X(b)], .05, .045, mat, sides=4, up=R @ V(0, -1, 0), phase=np.pi / 4)
        rh(m, X((0, -.02, -.04)), .06, 'gem', d=.05); m.tube([X((0, 0, -.22)), X((0, 0, -L))], .042, .042, mat, sides=6)
        m.ring(X((0, 0, -.30)), R @ V(0, 0, 1), .042, .03, .06, mat, sides=6)
        for z, w in ((-L + .06, .17), (-L + .20, .12), (-L + .32, .16)): m.box(X((w / 2 + .02, 0, z)), (w, .055, .075), mat, bevel=.15, rot=R)
def arms(m):
    n = 8; o = lambda s, y: [V(x * s, y - (1 - s) * .0, z * s) for x, z in ((-.62, .62), (0, .78), (.62, .62), (.70, .05), (.46, -.52), (0, -.92), (-.46, -.52), (-.70, .05))]
    m.loft([o(1.0, .10), o(1.0, -.02), o(.94, -.09), o(.84, -.07), o(.82, -.05)], 'bronze', 'x', cap=(True, False)); f = o(.82, -.05); c = V(0, -.20, .02)
    for i in range(8): m.add([f[i], f[(i + 1) % 8], c], [[0, 1, 2]], 'night' if i % 2 else 'cover', 'x', var=.12); m.add([f[i], f[(i + 1) % 8], c], [[0, 2, 1]], 'night', 'x', var=.12)
    for i in range(0, 8, 2): m.tube([f[i] + V(0, -.02, 0), c + V(0, -.012, 0)], .022, .02, 'bronze', sides=4)
    w = Model(); vt.masks(w, ('anziano',), V(0, -.30, .06), rot((1, 0, 0), -4), .25, 'x'); m.tris += w.tris
    R = rot((0, 1, 0), 40); O = V(-.02, .22, .05); X = lambda p: O + R @ np.asarray(p, float); m.tube([X((0, 0, -1.25)), X((0, 0, .85))], .05, .05, 'wood', sides=7); m.lathe([(.05, -.06), (.075, 0), (.07, .12)], X((0, 0, -1.30)), 'iron', sides=7, axis=R @ V(0, 0, 1))
    for z in (-.9, -.6, .55): m.ring(X((0, 0, z)), R @ V(0, 0, 1), .05, .022, .06, 'bronze', sides=7)
    T = X((0, 0, 1.05)); ax = R @ V(0, 0, 1); m.lathe([(.06, -.22), (.12, -.15), (.13, .12), (.09, .19), (.05, .26)], T, 'iron', sides=8, axis=ax)
    for i in range(4):
        a = i * np.pi / 2 + .5; oo = R @ V(np.cos(a), np.sin(a), 0); s = R @ V(-np.sin(a), np.cos(a), 0)
        m.hull([T + oo * r + ax * z + s * q for r, zs, q in ((.10, (-.14, .14), .07), (.23, (-.19, .19), .06), (.31, (-.10, .11), .02)) for z in zs for q in (-q, q)], 'iron')
    m.hull([T + ax * .52] + [T + ax * (.28 + .03 * (i % 2)) + R @ V(np.cos(i * 1.047) * .065, np.sin(i * 1.047) * .065, 0) for i in range(6)], 'crystal')
def amulet(m):
    for i in range(1, 9):
        for s in (-1, 1): a = np.radians(90 - s * i * 10.5); m.ring(V(np.cos(a) * 1.0 * .62, .04, .55 + np.sin(a) * .58 - .05), V(0, 1, 0) if i % 2 else V(1, 0, 0), .062, .024, .045, 'bronze', sides=6)
    oc = lambda r, y, ph=np.pi / 8: [V(np.cos(a) * r, y, np.sin(a) * r - .15) for a in np.arange(8) * np.pi / 4 + ph]
    m.loft([oc(.66, .10), oc(.66, -.02), oc(.60, -.08), oc(.50, -.07), oc(.48, .0)], 'bronze', cap=(True, False)); m.add(np.vstack([oc(.48, .0), [V(0, .02, -.15)]]), [[i, (i + 1) % 8, 8] for i in range(8)] + [[(i + 1) % 8, i, 8] for i in range(8)], 'night')
    t = np.linspace(np.radians(35), np.radians(325), 13); ou = [V(np.cos(a) * .44, -.05, np.sin(a) * .44 - .15) for a in t]; t2 = np.linspace(np.radians(60), np.radians(300), 13); inn = [V(.13 + np.cos(a) * .36, -.05, np.sin(a) * .36 - .15) for a in t2]
    fr = [p + V(0, -.05, 0) for p in ou]; fi = [p + V(0, -.05, 0) for p in inn]; m.add(fr + fi, [[i, i + 1, i + 14, i + 13] for i in range(12)], 'ivory'); m.add(fr + fi, [[i + 13, i + 14, i + 1, i] for i in range(12)], 'ivory')
    m.hull([V(.12, -.42, -.15), V(.12, .05, -.15)] + [V(.12 + np.cos(a) * .20, -.13, -.15 + np.sin(a) * .28) for a in np.arange(6) * np.pi / 3 + .52] + [V(.12, -.13, .25), V(.12, -.13, -.55)], 'glassv', var=.18)
    for i in range(8): a = i * np.pi / 4; rh(m, V(np.cos(a) * .57, -.08, np.sin(a) * .57 - .15), .035, 'gem', d=.03)
    m.hull([V(0, -.02, -1.12), V(-.07, -.02, -.86), V(.07, -.02, -.86), V(0, -.09, -.90), V(0, .05, -.90), V(0, -.02, -.78)], 'gem'); 
def pack(m):
    r = lambda w, d, z, dy=0: [V(np.sign(c) * abs(c) ** .5 * w, np.sign(s) * abs(s) ** .5 * d + dy, z) for c, s in ((np.cos(a), np.sin(a)) for a in np.arange(12) * np.pi / 6 + np.pi / 12)]
    m.loft([r(.50, .30, -.80), r(.56, .36, -.74), r(.57, .37, -.35), r(.53, .35, .10), r(.46, .30, .34), r(.30, .20, .46)], 'canvas', var=.10)
    m.loft([r(.55, .38, .10, -.02), r(.53, .37, .20, -.02), r(.47, .33, .42, -.01), r(.28, .20, .54)], 'leather', var=.10); m.hull([V(x, y, z) for x, y, z in ((-.42, -.39, .16), (.42, -.39, .16), (-.30, -.42, -.10), (.30, -.42, -.10), (0, -.42, -.18), (-.42, -.34, .2), (.42, -.34, .2), (-.3, -.36, -.08), (.3, -.36, -.08))], 'leather')
    rh(m, V(0, -.43, -.05), .07, 'bronze', d=.05); rh(m, V(0, -.46, -.05), .035, 'gem', d=.04)
    m.box((0, -.44, -.50), (.52, .16, .36), 'leather', bevel=.2); m.box((0, -.47, -.38), (.56, .16, .12), 'leather_dark', bevel=.2); m.box((0, -.56, -.44), (.08, .04, .10), 'bronze', bevel=.2)
    for s in (-1, 1): m.tube([V(s * .33, -.40, .12), V(s * .35, -.42, -.35), V(s * .34, -.36, -.74)], .035, .02, 'leather_dark', sides=4)
    m.lathe([(.0, -.62), (.15, -.62), (.17, -.58), (.17, .58), (.15, .62), (0, .62)], (0, .02, .68), 'cover', sides=9, axis=V(1, 0, 0), up=V(0, 0, 1))
    for s in (-1, 1): m.ring(V(s * .34, .02, .68), V(1, 0, 0), .17, .022, .07, 'leather_dark', sides=9)
    m.lathe([(.05, 0), (.14, .05), (.15, .18), (.06, .30), (.055, .38), (.075, .39)], (-.68, -.12, -.80), 'potion', sides=8); m.lathe([(.05, .37), (.05, .46)], (-.68, -.12, -.80), 'wood', sides=6)
    m.lathe([(0, -.36), (.07, -.36), (.07, .36), (0, .36)], (.68, -.10, -.42), 'parch', sides=8, axis=V(.12, .05, 1)); m.ring(V(.68, -.10, -.42), V(.12, .05, 1), .07, .018, .07, 'cover', sides=8)
def fire(m):
    for i in range(9): a = i * 2 * np.pi / 9; m.hull([V(np.cos(a) * .82, np.sin(a) * .62, -.72) + g.uniform(-1, 1, 3) * V(.17, .15, .13) for _ in range(9)], 'brick', var=.12)
    for i in range(6):
        a = i * np.pi / 3 + .3; b = V(np.cos(a) * .62, np.sin(a) * .46, -.70); t = V(np.cos(a) * .05, np.sin(a) * .04, -.12 + .05 * (i % 2)); m.tube([b, (b + t) / 2, t], [.085, .08, .06], [.085, .08, .06], 'log', sides=6); m.tube([t - (t - b) * .04, t + (t - b) * .02], .055, .055, 'ember', sides=6)
    def fl(c, r, h, mat, tw): m.hull([V(*c) + V(np.cos(a) * r * k, np.sin(a) * r * k * .8, z) for z, k in ((0, .55), (h * .28, 1), (h * .55, .66)) for a in np.arange(5) * 1.2566 + tw + z] + [V(*c) + V(tw * .06, 0, h)], mat, var=.15)
    fl((0, 0, -.62), .27, 1.25, 'ember', .5); fl((.17, -.12, -.62), .17, .85, 'flame', 1.4); fl((-.17, -.10, -.62), .15, .72, 'flame', -1.2); fl((.0, -.20, -.60), .12, .58, 'flame_hi', .2)
    for p in ((.25, -.1, .72, .035), (-.2, 0, .85, .028), (.05, .1, 1.0, .022), (-.32, -.1, .48, .025)): m.hull([V(*p[:3]) + V(x, y, z) * p[3] for x, y, z in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1.5), (0, 0, -1.5))], 'flame')
MATS['flame_hi'] = ('#ffd992', 0, .5, 2.6); MATS['flame'] = ('#ff9d3c', 0, .5, 2.0); MATS['ember'] = ('#e0561e', 0, .5, 1.7)
def tome(m):
    R = rot((0, 0, 1), -24) @ rot((1, 0, 0), -8); X = lambda p: R @ np.asarray(p, float) + V(-.05, 0, .06)
    def bx(c, s, mat, bv=.06): m.box(X(c), s, mat, bevel=bv, rot=R)
    bx((0, 0, 0), (1.02, .34, 1.40), 'page', .02); bx((0, -.20, 0), (1.12, .06, 1.52), 'cover', .2); bx((0, .20, 0), (1.12, .06, 1.52), 'cover', .2); bx((-.555, 0, 0), (.07, .44, 1.52), 'cover', .3)
    for z in (-.5, 0, .5): bx((-.575, 0, z), (.07, .47, .09), 'bronze', .3)
    for sx in (-1, 1):
        for sz in (-1, 1): m.hull([X((sx * x, y, sz * z)) for x, z in ((.58, .78), (.30, .78), (.58, .50)) for y in (-.25, -.16)], 'bronze')
    o = [X((np.cos(a) * .30, -.245, np.sin(a) * .30)) for a in np.arange(8) * np.pi / 4 + np.pi / 8]; m.add(o, [list(range(8))], 'bronze_dark', var=0); m.add(o, [list(range(8))[::-1]], 'bronze_dark', var=0)
    w = Model(); vt.masks(w, ('anziano',), X((0, -.30, .02)), R, .20, 'x'); m.tris += w.tris
    bx((.54, -.02, .0), (.14, .50, .15), 'leather', .2); bx((.50, -.26, 0), (.12, .05, .17), 'bronze', .3)
    m.tube([X((.12, 0, .68)), X((.14, -.02, .86)), X((.20, -.10, .92))], .05, .008, 'potion', sides=4)
    m.lathe([(0, -.55), (.12, -.55), (.12, .55), (0, .55)], (.30, -.62, -.66), 'parch', sides=9, axis=V(1, .22, 0), up=V(0, 0, 1)); m.ring(V(.30, -.62, -.66), V(1, .22, 0), .12, .022, .10, 'cover', sides=9); m.lathe([(0, -.42), (.10, -.42), (.10, .42), (0, .42)], (-.45, -.70, -.68), 'parch', sides=9, axis=V(1, -.35, 0), up=V(0, 0, 1))
def chisel(m):  # Builder: una maschera ancora da scolpire
    m.hull([V(x, y, z) + g.uniform(-1, 1, 3) * .05 for x in (-.62, .62) for y in (-.02, .5) for z in (-.9, .85)] + [V(-.75, .2, 0), V(.75, .2, .1), V(0, .25, 1.02)], 'brick', var=.14)
    w = Model(); vt.masks(w, ('anziano',), V(0, -.12, .05), rot((1, 0, 0), -3), .60, 'x'); m.tris += [(t[0], 'ivory' if t[0][:, 0].mean() < .06 + .06 * np.sin(t[0][:, 2].mean() * 9) else 'brick', *t[2:]) for t in w.tris if not (t[1] in ('ivory_dark', 'void') and t[0][:, 0].mean() > .02 and t[0][:, 2].mean() > -.5)]
    ax = norm(V(.62, -.35, .42)); P = V(.42, -.36, .16); m.lathe([(.015, 0), (.055, .10), (.045, .36), (.06, .38)], P, 'iron', sides=6, axis=ax); m.lathe([(.06, .37), (.085, .42), (.075, .72), (.09, .76), (.03, .80)], P, 'wood', sides=7, axis=ax); m.ring(P + ax * .42, ax, .075, .02, .05, 'bronze', sides=7)
    for i in range(7): m.hull(g.uniform(-1, 1, (7, 3)) * .065 + V(g.uniform(.0, .85), g.uniform(-.6, -.3), -.92), 'ivory' if i % 2 else 'brick')
ITEMS = {'dado': d20, 'chiavi': keys, 'armi': arms, 'amuleto': amulet, 'zaino': pack, 'fuoco': fire, 'tomo': tome, 'scalpello': chisel}
def text(n, p, nrm, up):
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = str(n) + ('.' if n in (6, 9) else ''); cu.font = FONT; cu.size = .52 if n < 10 else .46; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.extrude = .006; o = bpy.data.objects.new('t', cu); bpy.context.collection.objects.link(o)
    from mathutils import Matrix
    x = np.cross(up, nrm); M = Matrix(((x[0], up[0], nrm[0], p[0]), (x[1], up[1], nrm[1], p[1]), (x[2], up[2], nrm[2], p[2]), (0, 0, 0, 1))); o.matrix_world = M; mt = bpy.data.materials.new('num'); mt.use_nodes = True; b = mt.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*lin('#e9c58f'), 1); b.inputs['Metallic'].default_value = .6; b.inputs['Roughness'].default_value = .35; cu.materials.append(mt)
if __name__ == '__main__':
    q, spp = (260, 24) if sys.argv[1] == 'prova' else (440, 110)
    for k, f in ITEMS.items():
        if len(sys.argv) > 2 and k not in sys.argv[2].split(','): continue
        render._m.clear(); reset(); m = Model(); T = f(m); add_tris(m.tris)
        if k == 'dado': FONT = bpy.data.fonts.load('cormorant.ttf'); [text(*t) for t in T]
        area((-2.6, -3.4, 3.4), (0, 0, 0), 1.5, 330, WARM); area((2.8, 1.8, 1.8), (0, 0, 0), 1.1, 240, VIO); area((-2.6, 2.0, 1.2), (0, 0, 0), .8, 90, COOL); area((2.6, -3.6, -.2), (0, 0, 0), 2.6, 50, COOL)
        if k == 'amuleto': point((-.1, -.5, -.1), 9, VIO, .1)
        if k == 'chiavi': area((0, -4, .5), (0, 0, 0), 2, 90, WARM)
        if k == 'fuoco': point((0, -.25, -.1), 40, (1, .55, .22), .2)
        W = {'dado': 2.3, 'chiavi': 2.12, 'armi': 2.95, 'fuoco': 2.2, 'amuleto': 2.35}.get(k, 2.5); cz = {'chiavi': -.02, 'armi': .06, 'fuoco': -.05, 'amuleto': -.08}.get(k, -.02)
        camera((0, -7.2, 1.7), (0, 0, cz), 36 * 7.4 / W); shoot(f'out/r_{k}.png', q, q, spp, True)
