"""Cuoce la luce di Cycles nei vertici e scrive il modello per l'app: posizioni quantizzate, colori finali, osso e ondeggiamento."""
import sys, json, zlib, base64, struct; from render import *; import render, vithangor as vt
from geo import *
SPP = int(sys.argv[1]) if len(sys.argv) > 1 else 64
m = vt.build(); masks = ['mask_anziano', 'mask_mercante', 'mask_guerriero', 'mask_devoto']
tris = m.tris; ALL = None
from mathutils.bvhtree import BVHTree
def sides():
    """Verso esterno per gruppo (un solido, un telo): volume con segno; per i pezzi piatti conta chi guarda lo spettatore."""
    T = np.stack([t[0] for t in tris]); nn = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); c = T.mean(1); ar = np.linalg.norm(nn, axis=1); out = np.ones(len(tris)); G = {}
    for i, t in enumerate(tris): G.setdefault(t[5], []).append(i)
    for L in G.values():
        d = c[L] - np.average(c[L], axis=0, weights=ar[L] + 1e-12); r = (d * nn[L]).sum() / ((np.linalg.norm(d, axis=1) * ar[L]).sum() + 1e-12)
        flat = len(L) <= 12 and abs(r) < .35
        if abs(r) > .004 and not flat: s = np.sign(r) * (-1 if tris[L[0]][1] in ('cloak_in', 'mask_in') and tris[L[0]][2] != 'torso' else 1)
        else: s = -np.sign(nn[L][:, 1].sum()) or 1
        out[L] = s
    print('girati', int((out < 0).sum()), 'su', len(out)); return out
SIDE = sides()
def bake(targets, occl_hide):
    """targets: indici dei triangoli da cuocere; gli altri (tranne occl_hide) fanno ombra."""
    render._m.clear(); s = reset(); s.cycles.samples = SPP; s.cycles.use_denoising = False
    occ = add_tris(tris, hide=occl_hide + tuple(f'ring_{i:02d}' for i in range(vt.RING_N))); portrait_lights(); camera((0, -6.6, 1.2), (0, 0, .82), 92)
    L = [tris[i] for i in targets]; v = np.stack([t[0] for t in L]); fl = SIDE[targets] < 0; v[fl] = v[fl][:, ::-1]
    n = np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    A, B_, C_ = v[:, 0], v[:, 1], v[:, 2]; ab, bc, ca_ = (A + B_) / 2, (B_ + C_) / 2, (C_ + A) / 2
    sub = np.stack([np.stack(x, 1) for x in ((A, ab, ca_), (ab, B_, bc), (ca_, bc, C_), (bc, ca_, ab))], 1)   # n,4,3,3
    cs = sub.mean(2, keepdims=True); sub = cs + (sub - cs) * .78 + n[:, None, None] * .0012; v = sub.reshape(-1, 3); LL = [t for t in L for _ in range(4)]
    me = bpy.data.meshes.new('bk'); me.from_pydata(v.tolist(), [], [[3*i, 3*i+1, 3*i+2] for i in range(len(LL))])
    mats = sorted({t[1] for t in L}); mi = {k: i for i, k in enumerate(mats)}
    for k in mats:
        mt = material(k); mt.node_tree.nodes['Principled BSDF'].inputs['Subsurface Weight'].default_value = 0; me.materials.append(mt)
    me.polygons.foreach_set('material_index', [mi[t[1]] for t in LL])
    ca = me.color_attributes.new('col', 'FLOAT_COLOR', 'CORNER'); cols = np.ones((3 * len(LL), 4), np.float32)
    for i, t in enumerate(LL): cols[3*i:3*i+3, :3] = np.clip(lin(MATS[t[1]][0]) * t[4], 0, 1)
    ca.data.foreach_set('color', cols.ravel())
    out = me.color_attributes.new('out', 'FLOAT_COLOR', 'CORNER'); me.color_attributes.active_color = out; me.update()
    o = bpy.data.objects.new('bk', me); bpy.context.collection.objects.link(o)
    for a in ('visible_diffuse', 'visible_glossy', 'visible_shadow', 'visible_transmission', 'visible_camera'): setattr(o, a, False)
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    s.render.bake.view_from = 'ACTIVE_CAMERA'
    bpy.ops.object.bake(type='COMBINED', target='VERTEX_COLORS', use_clear=True)
    buf = np.empty(len(LL) * 12, np.float32); me.color_attributes['out'].data.foreach_get('color', buf); buf = buf.reshape(-1, 4)[:, :3]
    # stessa resa tonale delle immagini: passa dal gestore colore di Blender
    N = len(buf); W = 512; hh = int(np.ceil(N / W)); px = np.ones((hh * W, 4), np.float32); px[:N, :3] = buf
    im = bpy.data.images.new('t', W, hh, float_buffer=True, alpha=False); im.colorspace_settings.name = 'Linear Rec.709'; im.pixels.foreach_set(px.ravel()); im.update()
    s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGB'; s.render.image_settings.color_depth = '8'; p = '/tmp/tone.png'; im.save_render(p, scene=s)
    import cv2; a = cv2.imread(p)[::-1, :, ::-1].reshape(-1, 3)[:N].reshape(-1, 12, 3).astype(float)
    # i punti sepolti in un'altra ciocca non devono annerire il triangolo: pesano solo quelli all'aria
    ids = [i for i, t in enumerate(tris) if t[2] not in occl_hide]; vv = np.concatenate([tris[i][0] for i in ids]); tr = BVHTree.FromPolygons(vv.tolist(), [(3*i, 3*i+1, 3*i+2) for i in range(len(ids))], epsilon=0)
    g = np.random.default_rng(5); D = g.normal(size=(10, 3)); D /= np.linalg.norm(D, axis=1, keepdims=True); pts = v.reshape(-1, 12, 3); op = np.zeros((len(L), 12))
    for i in range(len(L)):
        DD = [Vector(d if d @ n[i] > 0 else -d) for d in D]
        for j in range(12):
            o = Vector(pts[i, j]); op[i, j] = sum(1 for d in DD if (tr.ray_cast(o, d, .035)[0] is None)) / 10
    w = np.where(op >= .35, .05 + op, 1e-4)
    corners = np.stack([A, B_, C_], 1); d = np.linalg.norm(pts[:, None] - corners[:, :, None], axis=-1); size = d.max((1, 2), keepdims=True) + 1e-9; W_ = np.exp(-(d / size) * 5) * w[:, None]
    r = (W_[..., None] * a[:, None]).sum(2) / W_.sum(2)[..., None]; r[fl] = r[fl][:, ::-1]
    return r.clip(0, 255).round().astype(np.uint8)
col = np.zeros((len(tris), 3, 3), np.uint8)
body = [i for i, t in enumerate(tris) if not t[2].startswith('mask_') and not t[2].startswith('ring_')]
col[body] = bake(body, tuple(masks[1:]))
for k in masks:
    idx = [i for i, t in enumerate(tris) if t[2] == k]; col[idx] = bake(idx, tuple(x for x in masks if x != k))
for i, t in enumerate(tris):
    if t[2].startswith('ring_'): col[i] = (217, 150, 74)
np.save('out/col.npy', col)
bones = []; bid = []
for t in tris:
    b = 'ring' if t[2].startswith('ring_') else t[2]
    if b not in bones: bones.append(b)
    bid.append(bones.index(b))
sway = np.array([t[3] for t in tris]).copy()
for i, t in enumerate(tris):
    if t[2].startswith('ring_'): sway[i] = int(t[2][5:]) / vt.RING_N
P = np.stack([t[0] for t in tris]).reshape(-1, 3); lo, hi = P.min(0), P.max(0); q = np.round((P - lo) / (hi - lo) * 65535).astype(np.uint16)
u, inv = np.unique(q, axis=0, return_inverse=True); inv = inv.ravel(); print('triangoli', len(tris), 'vertici unici', len(u))
order = np.argsort(bid, kind='stable'); inv = inv.reshape(-1, 3)[order]; C = col[order]; B = np.array(bid)[order]; SW = np.round(np.clip(sway[order], 0, 1) * 255).astype(np.uint8)
first = {}; 
for i, b in enumerate(B): first.setdefault(int(b), [i, 0]); first[int(b)][1] = i + 1
H = vt.H; piv = {k: list(map(float, v)) for k, v in dict(neck=H((0, .15, -.85)), eyeL=H((-.345, -.735, .03)), eyeR=H((.345, -.735, .03)), chin=H((0, -.6, -.7)), knotL=V(-.098, -.352, 1.135), knotR=V(.098, -.352, 1.135), shoulderR=V(.33, 0, 1.17), hand=vt.MASK_HAND_C, face=vt.MASK_FACE_C, crystal=V(-.60 + .03*.75, -.30 + .02*.75, 1.79)).items()}
rel = vt.MASK_FACE_R @ vt.MASK_HAND_R.T
head = dict(lo=lo.tolist(), hi=hi.tolist(), verts=len(u), tris=len(tris), bones=[dict(n=n, a=first[i][0], b=first[i][1]) for i, n in enumerate(bones)], piv=piv, headAxisX=(vt.HEAD_ROT @ V(1, 0, 0)).tolist(), headAxisZ=(vt.HEAD_ROT @ V(0, 0, 1)).tolist(), maskRot=rel.ravel().tolist(), maskScale=vt.MASK_FACE_S / vt.MASK_S, lid=vt.LID, ring=vt.RING_N)
delta = lambda a: np.diff(a.astype(np.int32), axis=0, prepend=np.zeros((1,) + a.shape[1:], np.int32))
raw = b''.join([u.T.astype('<u2').tobytes(), inv.astype('<u2').ravel().tobytes(), C.reshape(-1, 3).T.tobytes(), SW.ravel().tobytes()])
comp = zlib.compressobj(9, zlib.DEFLATED, -15); z = comp.compress(raw) + comp.flush(); print('grezzo', len(raw), 'compresso', len(z))
json.dump(dict(head=head, data=base64.b64encode(z).decode()), open('out/vithangor.json', 'w'))
