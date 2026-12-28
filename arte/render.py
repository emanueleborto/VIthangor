import bpy, addon_utils, numpy as np, sys, os
from mathutils import Vector
addon_utils.enable('cycles')
def lin(h):
    h = h.lstrip('#'); c = np.array([int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]); return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
MATS = {  # colore, metallico, ruvidità, emissione
 'skin': ('#c08a68', 0, .55), 'skin_warm': ('#c07a5c', 0, .5), 'lip': ('#9c5a48', 0, .5),
 'eye': ('#d9d0c0', 0, .25), 'iris': ('#8a6a2c', 0, .15), 'pupil': ('#0a0808', 0, .1), 'glint': ('#ffffff', 0, .1, 1.6), 'void': ('#08080b', 0, .9),
 'hair': ('#6b3a24', 0, .5), 'hair_light': ('#86502f', 0, .45), 'hair_dark': ('#442417', 0, .55),
 'cloak': ('#3d2c5e', 0, .72), 'cloak_hi': ('#48356d', 0, .68), 'cloak_in': ('#1f1730', 0, .85),
 'cloth': ('#3a3f4b', 0, .8), 'cloth_dark': ('#262a33', 0, .85), 'stole': ('#2c2342', 0, .75),
 'leather': ('#4a3322', 0, .55), 'leather_dark': ('#2c1f16', 0, .6), 'wood': ('#54382180'[:7], 0, .6),
 'bronze': ('#c8965a', 1, .34), 'bronze_dark': ('#8a6238', 1, .42), 'gold': ('#d9aa5e', 1, .28), 'iron': ('#7f858f', 1, .38),
 'ivory': ('#e6dcc8', 0, .42), 'ivory_dark': ('#c4b698', 0, .5), 'obsidian': ('#3b2f56', .15, .22), 'mask_in': ('#2b221b', 0, .8),
'ringlight': ('#d9964a', 0, .4, 1.1),
 'gem': ('#7d5fb8', 0, .12, .25), 'crystal': ('#8a63e0', 0, .1, 1.3),
 'stone': ('#30343d', 0, .8), 'stone_dark': ('#1d2027', 0, .85), 'parch': ('#cdbd9c', 0, .7), 'ember': ('#ff9a4a', 0, .5, 6), 'flame': ('#ffc070', 0, .5, 9), 'flame_v': ('#a987ff', 0, .5, 7), 'teal': ('#527e7a', 0, .3),
}
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); addon_utils.enable('cycles')
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.use_denoising = True
    try: s.cycles.denoiser = 'OPENIMAGEDENOISE'
    except Exception as e: print(e)
    s.view_settings.view_transform = 'AgX'
    try: s.view_settings.look = 'AgX - Medium High Contrast'
    except Exception as e: print(e)
    s.cycles.max_bounces = 6; s.cycles.sample_clamp_indirect = 4
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.010, .011, .016, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1
    return s
_m = {}
def material(name):
    if name in _m and _m[name].name in bpy.data.materials: return _m[name]
    spec = MATS[name]; m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; c = lin(spec[0])
    at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'col'; nt.links.new(at.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Metallic'].default_value = spec[1]; b.inputs['Roughness'].default_value = spec[2]
    if len(spec) > 3: b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = spec[3]
    if name.startswith('skin'):
        b.inputs['Subsurface Weight'].default_value = .18; b.inputs['Subsurface Radius'].default_value = (.03, .012, .006); b.inputs['Subsurface Scale'].default_value = .5
    if name.startswith('cloak') or name.startswith('cloth') or name == 'stole':
        b.inputs['Sheen Weight'].default_value = .35; b.inputs['Sheen Roughness'].default_value = .5
    _m[name] = m; return m
def add_tris(tris, hide=(), name='obj', only=None, xf=None):
    """Un oggetto per osso; ogni triangolo ha i suoi vertici (sfaccettato)."""
    by = {}
    for t in tris:
        if t[2] in hide or (only and t[2] not in only): continue
        by.setdefault(t[2], []).append(t)
    out = {}
    for bone, L in by.items():
        v = np.concatenate([t[0] for t in L]); 
        if xf is not None: v = xf(v)
        me = bpy.data.meshes.new(bone); me.from_pydata(v.tolist(), [], [[3*i, 3*i+1, 3*i+2] for i in range(len(L))])
        mats = sorted({t[1] for t in L}); mi = {k: i for i, k in enumerate(mats)}
        for k in mats: me.materials.append(material(k))
        me.polygons.foreach_set('material_index', [mi[t[1]] for t in L])
        ca = me.color_attributes.new('col', 'FLOAT_COLOR', 'CORNER'); cols = np.ones((3 * len(L), 4), np.float32)
        for i, t in enumerate(L): cols[3*i:3*i+3, :3] = np.clip(lin(MATS[t[1]][0]) * t[4], 0, 1)
        ca.data.foreach_set('color', cols.ravel()); me.update()
        o = bpy.data.objects.new(f'{name}_{bone}', me); bpy.context.collection.objects.link(o); out[bone] = o
    return out
def area(loc, tgt, size, power, color, name='a', size_y=None):
    l = bpy.data.lights.new(name, 'AREA'); l.energy = power; l.color = color; l.size = size
    if size_y: l.shape = 'RECTANGLE'; l.size_y = size_y
    o = bpy.data.objects.new(name, l); bpy.context.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
def point(loc, power, color, r=.03):
    l = bpy.data.lights.new('p', 'POINT'); l.energy = power; l.color = color; l.shadow_soft_size = r; o = bpy.data.objects.new('p', l); bpy.context.collection.objects.link(o); o.location = loc; return o
def camera(loc, tgt, lens, fstop=None, focus=None):
    c = bpy.data.cameras.new('cam'); c.lens = lens; o = bpy.data.objects.new('cam', c); bpy.context.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.camera = o
    if fstop: c.dof.use_dof = True; c.dof.aperture_fstop = fstop; c.dof.focus_distance = (Vector(focus or tgt) - Vector(loc)).length
    return o
WARM, COOL, VIO = (1, .80, .58), (.55, .72, 1), (.62, .44, 1)
def portrait_lights(k=1.):
    area((-1.9, -2.6, 2.7), (0, 0, 1.2), 1.1, 210 * k, WARM, 'key')
    area((1.9, 1.5, 2.3), (0, 0, 1.25), .8, 170 * k, VIO, 'rim')
    area((-1.9, 1.7, 1.8), (0, 0, 1.1), .6, 80 * k, COOL, 'rim2')
    area((2.4, -2.6, 1.0), (0, 0, 1.0), 2.4, 30 * k, COOL, 'fill')
def shoot(path, w, h, samples=64, transparent=False, exposure=0, pct=100):
    s = bpy.context.scene; s.render.resolution_x = w; s.render.resolution_y = h; s.render.resolution_percentage = pct; s.cycles.samples = samples; s.render.film_transparent = transparent; s.view_settings.exposure = exposure
    s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'; s.render.filepath = path; bpy.ops.render.render(write_still=True)
