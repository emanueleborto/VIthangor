"""Attrezzi di modellazione sfaccettata: loft, ciocche, gusci convessi, SDF decimate. Unità: metri scena, Z in alto, fronte = -Y."""
import numpy as np
from scipy.spatial import ConvexHull

rng = np.random.default_rng(7)
V = lambda *a: np.array(a, float)
norm = lambda v: v / (np.linalg.norm(v) + 1e-12)

class Model:
    def __init__(self):
        self.gid = 0; self.lock = False
        self.tris = []   # (3x3 verts, mat, bone, group, sway(3), shade)
    def add(self, verts, faces, mat, bone='body', sway=None, var=.05, groups=None, flip=False):
        verts = np.asarray(verts, float)
        if not self.lock: self.gid += 1
        sw = np.zeros(len(verts)) if sway is None else np.asarray(sway, float)
        shades = {}
        for i, f in enumerate(faces):
            f = list(f)
            if flip: f = f[::-1]
            g = i if groups is None else groups[i]
            if g not in shades: shades[g] = 1 + rng.uniform(-var, var)
            for k in range(1, len(f) - 1):
                idx = [f[0], f[k], f[k + 1]]
                t = verts[idx]
                if np.linalg.norm(np.cross(t[1] - t[0], t[2] - t[0])) < 1e-9: continue
                self.tris.append((t, mat, bone, sw[idx], shades[g], self.gid))
    # ---- primitive ----
    def hull(self, pts, mat, bone='body', var=.05, **k):
        pts = np.asarray(pts, float)
        h = ConvexHull(pts, qhull_options='QJ' if len(pts) < 5 else 'Qt')
        c = pts.mean(0); faces = []; groups = []; eqs = []
        for s, e in zip(h.simplices, h.equations):
            a, b, d = pts[s]
            if np.dot(np.cross(b - a, d - a), e[:3]) < 0: s = s[::-1]
            faces.append(list(s))
            for gi, q in enumerate(eqs):
                if np.dot(q[:3], e[:3]) > .999 and abs(q[3] - e[3]) < 1e-3: groups.append(gi); break
            else: eqs.append(e); groups.append(len(eqs) - 1)
        self.add(pts, faces, mat, bone, var=var, groups=groups, **k)
    def box(self, c, size, mat, bone='body', bevel=.15, rot=None, taper=(1, 1), var=.05, jitter=0):
        c = np.asarray(c, float); s = np.asarray(size, float) / 2; b = bevel * s.min() * 2
        pts = []
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1):
                    for ax in range(3):
                        p = s.copy(); 
                        for j in range(3):
                            if j != ax: p[j] -= b
                        p = p * V(sx, sy, sz)
                        if sz > 0: p[0] *= taper[0]; p[1] *= taper[1]
                        pts.append(p)
        pts = np.array(pts)
        if jitter: pts += rng.uniform(-jitter, jitter, pts.shape)
        if rot is not None: pts = pts @ rot.T
        self.hull(pts + c, mat, bone, var=var)
    def loft(self, rings, mat, bone='body', cap=(True, True), closed=True, var=.05, sway=None, flip=False, matfn=None):
        """rings: lista di array Nx3 con lo stesso N (senso antiorario visto dall'alto)."""
        R = np.array(rings); m, n, _ = R.shape
        verts = R.reshape(-1, 3)
        sw = None if sway is None else np.asarray(sway).reshape(-1)
        idx = lambda i, j: i * n + (j % n)
        self.gid += 1; self.lock = True
        J = n if closed else n - 1
        for i in range(m - 1):
            for j in range(J):
                a, b, c, d = idx(i, j), idx(i, j + 1), idx(i + 1, j + 1), idx(i + 1, j)
                # sceglie la diagonale più corta: pieghe più pulite
                dd = np.linalg.norm(verts[a] - verts[c]) - np.linalg.norm(verts[b] - verts[d])
                fs = [[a, b, c], [a, c, d]] if dd < 0 else [[a, b, d], [b, c, d]]
                mm = mat if matfn is None else matfn(i, j)
                self.add(verts, fs, mm, bone, sway=sw, var=var, flip=flip)
        for k, (on, i) in enumerate(((cap[0], 0), (cap[1], m - 1))):
            if on and closed:
                c = R[i].mean(0); vv = np.vstack([R[i], c]); ff = [[j, (j + 1) % n, n] for j in range(n)]
                self.add(vv, ff, mat, bone, var=var, flip=(k == 0) != flip, sway=None if sw is None else np.append(np.asarray(sway)[i], np.asarray(sway)[i].mean()))
        self.lock = False
    def tube(self, path, widths, thick, mat, bone='body', sides=5, up=V(0, -1, 0), var=.07, sway=None, phase=0., cap=(True, True), profile=None):
        """Tubo a sezione poligonale lungo un percorso; width sul lato, thick lungo 'up'. Le ciocche sono tubi rastremati."""
        P = np.asarray(path, float); m = len(P)
        W = np.broadcast_to(widths, m) if np.ndim(widths) else np.full(m, widths)
        T = np.broadcast_to(thick, m) if np.ndim(thick) else np.full(m, thick)
        rings = []
        for i in range(m):
            t = norm(P[min(i + 1, m - 1)] - P[max(i - 1, 0)])
            u = np.asarray(up(i) if callable(up) else up, float); u = norm(u - t * np.dot(u, t)); s = np.cross(t, u)
            a = phase + np.arange(sides) * 2 * np.pi / sides
            if profile is not None: ring = [P[i] + s * W[i] * px + u * T[i] * py for px, py in profile]
            else: ring = [P[i] + s * W[i] * np.cos(x) + u * T[i] * np.sin(x) for x in a]
            rings.append(ring)
        sw = None if sway is None else np.repeat(np.asarray(sway, float)[:, None], len(rings[0]), 1)
        self.loft(rings, mat, bone, cap=cap, var=var, sway=sw)
    def ring(self, c, axis, r, w, h, mat, bone='body', sides=8, var=.05, sway=0, elong=1., up=V(0, -1, 0)):
        """Anello prismatico (fascetta, bracciale)."""
        t = norm(np.asarray(axis, float)); u = norm(up - t * np.dot(up, t)); s = np.cross(t, u)
        c = np.asarray(c, float); a = np.arange(sides) * 2 * np.pi / sides + np.pi / sides
        prof = [(r, -h / 2), (r + w, -h * .3), (r + w, h * .3), (r, h / 2)]
        rings = [[c + t * z + (s * elong * np.cos(x) + u * np.sin(x)) * q for x in a] for q, z in prof]
        self.loft(rings, mat, bone, cap=(False, False), var=var, sway=np.full((4, sides), sway))
    def lathe(self, prof, c, mat, bone='body', sides=10, axis=V(0, 0, 1), up=V(0, -1, 0), var=.05, cap=(True, True), phase=0):
        t = norm(np.asarray(axis, float)); u = norm(np.asarray(up, float) - t * np.dot(up, t)); s = np.cross(t, u); a = np.arange(sides) * 2 * np.pi / sides + phase
        self.loft([[np.asarray(c) + t * z + (s * np.cos(x) + u * np.sin(x)) * r for x in a] for r, z in prof], mat, bone, cap=cap, var=var)
    # ---- SDF ----
    def sdf(self, f, lo, hi, step, target, mat, bone='body', var=.045, xf=None, matfn=None, color_group=None, agg=7):
        from skimage.measure import marching_cubes
        import fast_simplification
        lo, hi = np.asarray(lo, float), np.asarray(hi, float)
        ax = [np.arange(l, h + step, step) for l, h in zip(lo, hi)]
        G = np.stack(np.meshgrid(*ax, indexing='ij'), -1)
        d = f(G)
        v, fa, _, _ = marching_cubes(d, 0, spacing=(step,) * 3); v = v + lo
        v2, f2 = fast_simplification.simplify(v.astype(np.float32), fa.astype(np.int32), target_count=target, agg=agg)
        v2 = v2.astype(float)
        # orientamento verso l'esterno: gradiente positivo
        t = v2[f2]; n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); c = t.mean(1); nn = n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)
        s = f(c + nn * step * .8) - f(c - nn * step * .8)
        if np.mean(s > 0) < .5: f2 = f2[:, ::-1]
        w = v2 if xf is None else xf(v2)
        self.gid += 1; self.lock = True
        if matfn is None: self.add(w, f2.tolist(), mat, bone, var=var)
        else:
            for face, cc in zip(f2.tolist(), c): self.add(w, [face], matfn(cc), bone, var=var)
        self.lock = False
        return len(f2)

# operatori SDF
def sph(p, c, r): return np.linalg.norm(p - np.asarray(c, float), axis=-1) - r
def ell(p, c, r):
    r = np.asarray(r, float); q = (p - np.asarray(c, float)); k0 = np.linalg.norm(q / r, axis=-1); k1 = np.linalg.norm(q / (r * r), axis=-1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
def cap(p, a, b, ra, rb=None):
    a, b = np.asarray(a, float), np.asarray(b, float); rb = ra if rb is None else rb
    ab = b - a; t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1); return np.linalg.norm(p - a - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t)
def su(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def ss(a, b, k): return -su(-a, b, k)   # a meno b
def si(a, b, k): return -su(-a, -b, k)
def rot(axis, deg):
    a = np.radians(deg); c, s = np.cos(a), np.sin(a); x, y, z = norm(np.asarray(axis, float))
    return np.array([[c + x*x*(1-c), x*y*(1-c) - z*s, x*z*(1-c) + y*s], [y*x*(1-c) + z*s, c + y*y*(1-c), y*z*(1-c) - x*s], [z*x*(1-c) - y*s, z*y*(1-c) + x*s, c + z*z*(1-c)]])
def bez(pts, n):
    P = np.asarray(pts, float); t = np.linspace(0, 1, n)[:, None]
    Q = [P[i][None].repeat(n, 0) for i in range(len(P))]
    while len(Q) > 1: Q = [Q[i] * (1 - t) + Q[i + 1] * t for i in range(len(Q) - 1)]
    return Q[0]
