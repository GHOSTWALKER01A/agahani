"""Shared Blender helpers for the scroll film's realistic parts: grain, machines, lab, sacks.

One Blender unit is 100 film pixels. Every part is lit the same way and seen straight on from a
little above, so the pictures sit together on the flat painted scenes.
"""
import math
import os
import random
import sys
import time

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector, noise

OUT = os.environ.get("FILM_OUT", "//")
SAMPLES = int(os.environ.get("FILM_SAMPLES", "64"))
ZOOM = float(os.environ.get("FILM_ZOOM", "1"))
ONLY = [n for n in os.environ.get("FILM_ONLY", "").split(",") if n]


def wanted(name):
    return not ONLY or any(name.startswith(n) for n in ONLY)


# ---------------------------------------------------------------- scene


def fresh(exposure=0.0, key=(-5.0, -6.5, 8.0), key_power=900, fill=420, back=320, look="AgX - Medium High Contrast"):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = SAMPLES
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.03
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 8
    sc.cycles.transparent_max_bounces = 12
    sc.cycles.film_transparent_glass = True
    sc.render.film_transparent = True
    sc.render.threads_mode = "FIXED"
    sc.render.threads = 6
    sc.render.image_settings.media_type = "IMAGE"
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = look
    sc.view_settings.exposure = exposure

    world = bpy.data.worlds.new("w")
    sc.world = world
    nt = world.node_tree
    bg = next(n for n in nt.nodes if n.type == "BACKGROUND")
    geo = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["From Min"].default_value = -1
    nt.links.new(geo.outputs["Generated"], sep.inputs[0])
    nt.links.new(sep.outputs["Z"], mr.inputs["Value"])
    nt.links.new(mr.outputs[0], ramp.inputs[0])
    cr = ramp.color_ramp
    cr.elements[0].position = 0.0
    cr.elements[0].color = (0.5, 0.47, 0.43, 1)
    cr.elements[1].position = 1.0
    cr.elements[1].color = (0.85, 0.9, 1.0, 1)
    for pos, col in ((0.44, (0.62, 0.57, 0.5, 1)), (0.5, (1.0, 0.9, 0.74, 1)), (0.66, (0.5, 0.53, 0.58, 1))):
        e = cr.elements.new(pos)
        e.color = col
    nt.links.new(ramp.outputs[0], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = 0.55

    area("key", key, 3.2, key_power, (1.0, 0.93, 0.82))
    area("fill", (6.5, -6.0, 3.2), 4.5, fill, (0.82, 0.9, 1.0))
    area("back", (-1.5, 5.5, 7.0), 3.5, back, (1.0, 0.96, 0.9))
    return sc


def area(name, loc, size, power, col, aim=(0, 0, 1.5)):
    li = bpy.data.lights.new(name, "AREA")
    li.shape = "DISK"
    li.size = size
    li.energy = power
    li.color = col
    ob = bpy.data.objects.new(name, li)
    ob.location = loc
    ob.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(ob)
    return ob


def shoot(name, box, px, pitch=10.0, folder=None):
    """Renders the film-pixel box (left, right, top, bottom around the origin) at `px` times its size."""
    sc = bpy.context.scene
    l, r, t, b = box
    w, h = l + r, t + b
    p = math.radians(pitch)
    fwd = Vector((0, math.cos(p), -math.sin(p)))
    up = Vector((0, math.sin(p), math.cos(p)))
    mid = Vector(((r - l) / 200, 0, 0)) + up * ((t - b) / 200)
    cam = bpy.data.objects.get("cam")
    if not cam:
        data = bpy.data.cameras.new("cam")
        data.type = "ORTHO"
        data.clip_end = 200
        cam = bpy.data.objects.new("cam", data)
        sc.collection.objects.link(cam)
        sc.camera = cam
    cam.location = mid - fwd * 40
    cam.rotation_euler = (math.pi / 2 - p, 0, 0)
    cam.data.ortho_scale = max(w, h) / 100
    k = px * ZOOM
    sc.render.resolution_x = max(4, round(w * k))
    sc.render.resolution_y = max(4, round(h * k))
    path = os.path.join(folder or OUT, name + ".png")
    sc.render.filepath = path
    t0 = time.time()
    bpy.ops.render.render(write_still=True)
    print(f"SHOT {name} {sc.render.resolution_x}x{sc.render.resolution_y} {time.time() - t0:.1f}s", flush=True)
    return path


# ---------------------------------------------------------------- materials


def _mat(name):
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    return m, nt, bsdf


def _coords(nt, scale=(1, 1, 1), space="Object"):
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = scale
    nt.links.new(tc.outputs[space], mp.inputs[0])
    return mp.outputs[0]


def _noise(nt, vec, scale, detail=4.0, rough=0.55):
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = scale
    n.inputs["Detail"].default_value = detail
    n.inputs["Roughness"].default_value = rough
    nt.links.new(vec, n.inputs["Vector"])
    return n.outputs[0]


def _ramp(nt, fac, stops):
    r = nt.nodes.new("ShaderNodeValToRGB")
    cr = r.color_ramp
    cr.elements[0].position, cr.elements[0].color = stops[0][0], (*stops[0][1], 1)
    cr.elements[1].position, cr.elements[1].color = stops[-1][0], (*stops[-1][1], 1)
    for pos, col in stops[1:-1]:
        cr.elements.new(pos).color = (*col, 1)
    nt.links.new(fac, r.inputs[0])
    return r.outputs[0]


def _bump(nt, bsdf, height, strength, dist=0.02):
    b = nt.nodes.new("ShaderNodeBump")
    b.inputs["Strength"].default_value = strength
    b.inputs["Distance"].default_value = dist
    nt.links.new(height, b.inputs["Height"])
    nt.links.new(b.outputs[0], bsdf.inputs["Normal"])


def _mix(nt, fac, a, b):
    m = nt.nodes.new("ShaderNodeMix")
    m.data_type = "RGBA"
    ins = [s for s in m.inputs if s.enabled]
    out = next(s for s in m.outputs if s.enabled)
    for sock, v in zip(ins, (fac, a, b)):
        if isinstance(v, (int, float)):
            sock.default_value = v
        elif isinstance(v, tuple):
            sock.default_value = (*v, 1)
        else:
            nt.links.new(v, sock)
    return out


def paint(name, col, rough=0.38, wear=0.5):
    """Machine enamel: slightly uneven, with bare metal and grime where the edges get knocked."""
    m, nt, b = _mat(name)
    vec = _coords(nt)
    dark = tuple(c * 0.55 for c in col)
    light = tuple(min(1, c * 1.12 + 0.01) for c in col)
    base = _ramp(nt, _noise(nt, vec, 1.7, 6), [(0.3, dark), (0.52, col), (0.75, light)])
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    edge = _ramp(nt, geo.outputs["Pointiness"], [(0.53, (0, 0, 0)), (0.6, (1, 1, 1))])
    chips = _ramp(nt, _noise(nt, vec, 9, 8, 0.7), [(0.5, (0, 0, 0)), (0.58, (1, 1, 1))])
    mul = nt.nodes.new("ShaderNodeMath")
    mul.operation = "MULTIPLY"
    nt.links.new(edge, mul.inputs[0])
    nt.links.new(chips, mul.inputs[1])
    amt = nt.nodes.new("ShaderNodeMath")
    amt.operation = "MULTIPLY"
    amt.inputs[1].default_value = wear
    nt.links.new(mul.outputs[0], amt.inputs[0])
    nt.links.new(_mix(nt, amt.outputs[0], base, (0.32, 0.3, 0.28)), b.inputs["Base Color"])
    nt.links.new(amt.outputs[0], b.inputs["Metallic"])
    b.inputs["Roughness"].default_value = rough
    b.inputs["Coat Weight"].default_value = 0.25
    b.inputs["Coat Roughness"].default_value = 0.2
    _bump(nt, b, _noise(nt, vec, 26, 3), 0.1, 0.01)
    return m


def steel(name="steel", tone=0.62, rough=0.27, along="X", grain=0.5):
    """Brushed stainless steel; `along` is the direction of the brush lines."""
    m, nt, b = _mat(name)
    sc = {"X": (0.7, 60, 60), "Y": (60, 0.7, 60), "Z": (60, 60, 0.7)}[along]
    fine = _noise(nt, _coords(nt, sc), 3, 3)
    cloud = _noise(nt, _coords(nt), 1.3, 5)
    b.inputs["Metallic"].default_value = 1
    base = _ramp(nt, cloud, [(0.3, (tone * 0.8,) * 3), (0.7, (tone, tone * 1.01, tone * 1.03))])
    nt.links.new(base, b.inputs["Base Color"])
    r = nt.nodes.new("ShaderNodeMapRange")
    r.inputs["To Min"].default_value = rough * 0.7
    r.inputs["To Max"].default_value = rough * 1.5
    nt.links.new(fine, r.inputs["Value"])
    nt.links.new(r.outputs[0], b.inputs["Roughness"])
    _bump(nt, b, fine, 0.12 * grain, 0.004)
    return m


def iron(name="iron", col=(0.07, 0.065, 0.065), rough=0.55, rust=0.35):
    m, nt, b = _mat(name)
    vec = _coords(nt)
    n = _noise(nt, vec, 3.2, 8, 0.65)
    brown = tuple(col[i] * (1 - rust) + (0.2, 0.09, 0.045)[i] * rust for i in range(3))
    nt.links.new(_ramp(nt, n, [(0.35, tuple(c * 0.7 for c in col)), (0.55, col), (0.75, brown)]), b.inputs["Base Color"])
    b.inputs["Metallic"].default_value = 0.75
    b.inputs["Roughness"].default_value = rough
    _bump(nt, b, _noise(nt, vec, 30, 5), 0.28, 0.012)
    return m


def granite(name="granite"):
    m, nt, b = _mat(name)
    vec = _coords(nt)
    speck = _ramp(nt, _noise(nt, vec, 26, 3, 0.7), [(0.3, (0.12, 0.115, 0.11)), (0.46, (0.36, 0.34, 0.31)), (0.62, (0.5, 0.48, 0.44)), (0.74, (0.7, 0.67, 0.6))])
    big = _ramp(nt, _noise(nt, vec, 2, 5), [(0.3, (0.6, 0.57, 0.52)), (0.7, (1, 1, 1))])
    mul = nt.nodes.new("ShaderNodeMix")
    mul.data_type = "RGBA"
    mul.blend_type = "MULTIPLY"
    ins = [s for s in mul.inputs if s.enabled]
    ins[0].default_value = 1
    nt.links.new(speck, ins[1])
    nt.links.new(big, ins[2])
    nt.links.new(next(s for s in mul.outputs if s.enabled), b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.85
    _bump(nt, b, _noise(nt, vec, 18, 8, 0.7), 0.6, 0.02)
    return m


def wood(name="wood", col=(0.36, 0.19, 0.085), along="X"):
    m, nt, b = _mat(name)
    sc = {"X": (0.5, 7, 7), "Y": (7, 0.5, 7), "Z": (7, 7, 0.5)}[along]
    g = _noise(nt, _coords(nt, sc), 2.2, 8, 0.65)
    nt.links.new(_ramp(nt, g, [(0.3, tuple(c * 0.4 for c in col)), (0.5, col), (0.72, tuple(min(1, c * 1.5) for c in col))]), b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.6
    _bump(nt, b, g, 0.35, 0.012)
    return m


def plain(name, col, rough=0.4, metallic=0.0, **more):
    m, nt, b = _mat(name)
    b.inputs["Base Color"].default_value = (*col, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metallic
    for k, v in more.items():
        b.inputs[k.replace("_", " ")].default_value = v
    return m


def glass(name="glass", col=(1, 1, 1), rough=0.0):
    return plain(name, col, rough, Transmission_Weight=1.0, IOR=1.46)


def jute(name="jute", col=(0.43, 0.29, 0.15), stripes=()):
    m, nt, b = _mat(name)
    vec = _coords(nt)
    waves = []
    for axis in ("X", "Z"):
        w = nt.nodes.new("ShaderNodeTexWave")
        w.bands_direction = axis
        w.inputs["Scale"].default_value = 21
        w.inputs["Distortion"].default_value = 2.6
        w.inputs["Detail"].default_value = 3
        w.inputs["Detail Scale"].default_value = 2.5
        nt.links.new(vec, w.inputs["Vector"])
        waves.append(w.outputs[1])
    mx = nt.nodes.new("ShaderNodeMath")
    mx.operation = "MAXIMUM"
    nt.links.new(waves[0], mx.inputs[0])
    nt.links.new(waves[1], mx.inputs[1])
    weave = _ramp(nt, mx.outputs[0], [(0.25, tuple(c * 0.35 for c in col)), (0.75, col), (1.0, tuple(min(1, c * 1.45) for c in col))])
    cloud = _ramp(nt, _noise(nt, vec, 1.6, 5), [(0.3, (0.62, 0.58, 0.52)), (0.7, (1, 1, 1))])
    mul = nt.nodes.new("ShaderNodeMix")
    mul.data_type = "RGBA"
    mul.blend_type = "MULTIPLY"
    ins = [s for s in mul.inputs if s.enabled]
    ins[0].default_value = 1
    nt.links.new(weave, ins[1])
    nt.links.new(cloud, ins[2])
    col_out = next(s for s in mul.outputs if s.enabled)
    if stripes:
        # Dyed threads that run the length of the bag, heights in the sack's own space.
        sep = nt.nodes.new("ShaderNodeSeparateXYZ")
        nt.links.new(vec, sep.inputs[0])
        for a, b_ in stripes:
            band = nt.nodes.new("ShaderNodeMath")
            band.operation = "COMPARE"
            band.inputs[1].default_value = (a + b_) / 2 - 0.33
            band.inputs[2].default_value = (b_ - a) / 2
            nt.links.new(sep.outputs["Z"], band.inputs[0])
            soft = nt.nodes.new("ShaderNodeMath")
            soft.operation = "MULTIPLY"
            soft.inputs[1].default_value = 0.62
            nt.links.new(band.outputs[0], soft.inputs[0])
            col_out = _mix(nt, soft.outputs[0], col_out, (0.05, 0.09, 0.26))
    nt.links.new(col_out, b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.95
    b.inputs["Sheen Weight"].default_value = 0.15
    _bump(nt, b, mx.outputs[0], 0.55, 0.02)
    return m


# ---------------------------------------------------------------- shapes


def put(mesh, name, mat, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.0, smooth=35, seg=3):
    ob = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(ob)
    if mat:
        mesh.materials.append(mat)
    if smooth:
        mesh.shade_smooth()
        mesh.set_sharp_from_angle(angle=math.radians(smooth))
    ob.location = loc
    ob.rotation_euler = [math.radians(a) for a in rot]
    if bevel:
        bv = ob.modifiers.new("bevel", "BEVEL")
        bv.width = bevel
        bv.segments = seg
        bv.limit_method = "ANGLE"
        bv.harden_normals = True
    return ob


def from_bm(bm, name):
    me = bpy.data.meshes.new(name)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    return me


def box(size, loc, mat, bevel=0.03, rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    return put(from_bm(bm, "box"), "box", mat, loc, rot, bevel)


AXIS = {"Z": (0, 0, 0), "Y": (90, 0, 0), "X": (0, 90, 0)}


def cyl(r, depth, loc, mat, axis="Z", r2=None, bevel=0.02, sides=72):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=sides, radius1=r, radius2=r if r2 is None else r2, depth=depth)
    return put(from_bm(bm, "cyl"), "cyl", mat, loc, AXIS[axis], bevel)


def lathe(profile, loc, mat, axis="Z", sides=96, bevel=0.0, smooth=40):
    """Turns (radius, height) points round an axis. With axis Y, height runs towards the viewer."""
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        if r < 1e-5:
            rings.append([bm.verts.new((0, 0, z))])
        else:
            rings.append([bm.verts.new((r * math.cos(a), r * math.sin(a), z)) for a in (2 * math.pi * i / sides for i in range(sides))])
    for a, b in zip(rings, rings[1:]):
        for i in range(sides):
            j = (i + 1) % sides
            quad = [a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]]
            seen = []
            for v in quad:
                if v not in seen:
                    seen.append(v)
            if len(seen) > 2:
                bm.faces.new(seen)
    return put(from_bm(bm, "lathe"), "lathe", mat, loc, AXIS[axis], bevel, smooth)


def hopper(top, bottom, z0, z1, mat, thick=0.035, loc=(0, 0, 0), lip=0.07):
    """Open square funnel: (width, depth) at the top and the bottom."""
    bm = bmesh.new()
    rows = [(bottom, z0 - 0.12), (bottom, z0), (top, z1), (top, z1 + 0.1)]
    if lip:
        rows.append(((top[0] + lip * 2, top[1] + lip * 2), z1 + 0.1))
    loops = []
    for (w, d), z in rows:
        loops.append([bm.verts.new((sx * w / 2, sy * d / 2, z)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    for a, b in zip(loops, loops[1:]):
        for i in range(4):
            bm.faces.new((a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]))
    ob = put(from_bm(bm, "hopper"), "hopper", mat, loc, smooth=30)
    so = ob.modifiers.new("solid", "SOLIDIFY")
    so.thickness = thick
    so.offset = 0
    bv = ob.modifiers.new("bevel", "BEVEL")
    bv.width = 0.02
    bv.segments = 2
    return ob


def pipe(points, r, mat, closed=False):
    cu = bpy.data.curves.new("pipe", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = r
    cu.bevel_resolution = 6
    sp = cu.splines.new("NURBS" if len(points) > 3 else "POLY")
    sp.points.add(len(points) - 1)
    for p, co in zip(sp.points, points):
        p.co = (*co, 1)
    if len(points) > 3:
        sp.use_endpoint_u = True
        sp.order_u = 3
    sp.use_cyclic_u = closed
    cu.use_fill_caps = True
    cu.materials.append(mat)
    ob = bpy.data.objects.new("pipe", cu)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def bolts(spots, mat, r=0.035, axis="Y", high=0.035):
    for loc in spots:
        cyl(r, high, loc, mat, axis, bevel=0.008, sides=6)


def ring_of(n, r, cx, y, cz, start=0.0):
    return [(cx + r * math.cos(start + 2 * math.pi * i / n), y, cz + r * math.sin(start + 2 * math.pi * i / n)) for i in range(n)]


# ---------------------------------------------------------------- see-through things


def pixels(path):
    im = bpy.data.images.load(path, check_existing=False)
    im.colorspace_settings.name = "Non-Color"
    im.alpha_mode = "CHANNEL_PACKED"
    w, h = im.size
    a = np.empty(w * h * 4, np.float32)
    im.pixels.foreach_get(a)
    bpy.data.images.remove(im)
    return a.reshape(h, w, 4)


def save_pixels(a, path):
    h, w = a.shape[:2]
    im = bpy.data.images.new("out", w, h, alpha=True)
    im.colorspace_settings.name = "Non-Color"
    im.alpha_mode = "CHANNEL_PACKED"
    im.pixels.foreach_set(np.clip(a, 0, 1).astype(np.float32).ravel())
    im.filepath_raw = path
    im.file_format = "PNG"
    im.save()
    bpy.data.images.remove(im)


def shoot_glass(name, box, px, pitch, wall=(0.98, 0.95, 0.86)):
    """Glass over white and over black; the difference is how much of the wall shows through."""
    sc = bpy.context.scene
    sc.render.film_transparent = False
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    got = []
    for tone in (1.0, 0.0):
        bm = bmesh.new()
        bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=30)
        back = put(from_bm(bm, "back"), "back", plain("back", (0, 0, 0), 1, Specular_IOR_Level=0.0, Emission_Color=(1, 1, 1, 1), Emission_Strength=tone), (0, 6, 0), (90, 0, 0), smooth=0)
        back.visible_glossy = back.visible_diffuse = back.visible_shadow = False
        got.append(pixels(shoot(name, box, px, pitch))[..., :3])
        bpy.data.objects.remove(back)
    white, black = got
    through = np.clip(white - black, 0, 1)
    mean = through.mean(axis=2, keepdims=True)
    mean[mean > 0.985] = 1
    a = 1 - mean
    col = np.clip(black + (through - mean) * np.array(wall, np.float32), 0, 1) / np.maximum(a, 0.02)
    save_pixels(np.concatenate([np.clip(col, 0, 1), a], axis=2), os.path.join(OUT, name + ".png"))
