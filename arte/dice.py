"""Geometria dei dadi per l'app: vertici, facce (poligoni ordinati), numeri con somma opposta corretta dove esiste."""
import numpy as np, json
from scipy.spatial import ConvexHull
def faces(P):
    P = np.array(P, float); P /= np.abs(np.linalg.norm(P, axis=1)).max(); h = ConvexHull(P); G = []
    for s, e in zip(h.simplices, h.equations):
        for g in G:
            if np.dot(g[0][:3], e[:3]) > .9995 and abs(g[0][3] - e[3]) < 1e-4: g[1].update(s.tolist()); break
        else: G.append([e, set(s.tolist())])
    F = []
    for e, s in G:
        s = list(s); n = e[:3]; c = P[s].mean(0); u = P[s[0]] - c; u /= np.linalg.norm(u); v = np.cross(n, u); s.sort(key=lambda i: np.arctan2((P[i] - c) @ v, (P[i] - c) @ u)); F.append((s, n))
    return P, F
phi = (1 + 5 ** .5) / 2
S = {4: [(1, 1, 1), (1, -1, -1), (-1, 1, -1), (-1, -1, 1)], 6: [(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], 8: [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)],
 20: [(0, a, b * phi) for a in (-1, 1) for b in (-1, 1)] + [(a, b * phi, 0) for a in (-1, 1) for b in (-1, 1)] + [(b * phi, 0, a) for a in (-1, 1) for b in (-1, 1)],
 12: [(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)] + [(0, a / phi, b * phi) for a in (-1, 1) for b in (-1, 1)] + [(a / phi, b * phi, 0) for a in (-1, 1) for b in (-1, 1)] + [(b * phi, 0, a / phi) for a in (-1, 1) for b in (-1, 1)]}
k = (1 - np.cos(np.pi / 5)) / (1 + np.cos(np.pi / 5)); S[10] = [(np.cos(i * np.pi / 5), np.sin(i * np.pi / 5), .12 * (1 if i % 2 else -1)) for i in range(10)]; h = .12 / k; S[10] += [(0, 0, h), (0, 0, -h)]
out = {}
for n, P in S.items():
    P, F = faces(P); assert len(F) == n, (n, len(F)); num = [0] * n; left = list(range(1, n + 1)); order = list(range(n))
    if n != 4:
        used = set(); a = 1
        for i in np.random.default_rng(n).permutation(n):
            if i in used: continue
            j = min((x for x in range(n) if x not in used and x != i), key=lambda x: F[x][1] @ F[i][1]); num[i], num[j] = a, n + 1 - a; used |= {int(i), int(j)}; a += 1
    else: num = [1, 2, 3, 4]
    out[n] = dict(v=np.round(P, 4).tolist(), f=[s for s, _ in F], n=num)
json.dump(out, open('../src/components/dice/dice.json', 'w'), separators=(',', ':')); print({n: len(json.dumps(o)) for n, o in out.items()})
