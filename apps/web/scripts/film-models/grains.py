"""Grain pictures: loose grains, a flat bed and a heap seen from above, for each of the seven products."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: F403

R = random.Random(7)


def grain_mat(name, stops, rough, sss=0.0, spots=None, spot_scale=2.4, spot_at=0.66, bump=0.0, bump_scale=30):
    """Colour varies from grain to grain, then a little within each one."""
    m, nt, b = _mat(name)
    info = nt.nodes.new("ShaderNodeObjectInfo")
    col = _ramp(nt, info.outputs["Random"], stops)
    vec = _coords(nt)
    if spots:
        add = nt.nodes.new("ShaderNodeVectorMath")
        nt.links.new(vec, add.inputs[0])
        off = nt.nodes.new("ShaderNodeCombineXYZ")
        mul = nt.nodes.new("ShaderNodeMath")
        mul.operation = "MULTIPLY"
        mul.inputs[1].default_value = 37
        nt.links.new(info.outputs["Random"], mul.inputs[0])
        nt.links.new(mul.outputs[0], off.inputs[0])
        nt.links.new(off.outputs[0], add.inputs[1])
        mask = _ramp(nt, _noise(nt, add.outputs[0], spot_scale, 6, 0.62), [(spot_at, (0, 0, 0)), (spot_at + 0.07, (1, 1, 1))])
        col = _mix(nt, mask, col, spots)
    nt.links.new(col, b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = rough
    if sss:
        b.inputs["Subsurface Weight"].default_value = sss
        b.inputs["Subsurface Radius"].default_value = (0.05, 0.04, 0.03)
        b.inputs["Subsurface Scale"].default_value = 1
    if bump:
        _bump(nt, b, _noise(nt, vec, bump_scale, 4), bump, 0.01)
    return m


from kit import _bump, _coords, _mat, _mix, _noise, _ramp  # noqa: E402


def ball(fn, sub=4):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    for v in bm.verts:
        v.co = Vector(fn(v.co.copy()))
    me = from_bm(bm, "grain")
    me.shade_smooth()
    return me


def rice(L, W, point, seed):
    def f(p):
        x = p.x
        r = (max(0.0, 1 - abs(x) ** point)) ** 0.5
        k = r / max(1e-4, math.hypot(p.y, p.z))
        n = 1 + 0.05 * noise.noise(p * 2 + Vector((seed, 0, 0)))
        bend = 0.018 * L * (x * x - 0.4)
        return (x * L / 2, p.y * k * W / 2 * n + bend, p.z * k * W / 2 * 0.86 * n)

    return ball(f)


def split(a, high, long, seed, dent):
    """Half of a split pulse: domed on one side, flat with a soft rim on the other."""

    def f(p):
        o = Vector((seed * 3.1, 0, 0))
        n = 1 + dent * noise.noise(p * 1.7 + o) + dent * 0.4 * noise.noise(p * 5 + o)
        z = p.z * high if p.z > 0 else p.z * 0.2
        return (p.x * a * long * n, p.y * a * n, z * a * n)

    return ball(f)


def puff(a, seed):
    """Popped makhana: a light, lumpy ball."""

    def f(p):
        o = Vector((seed * 5.7, seed, 0))
        n = 1 + 0.15 * noise.noise(p * 1.35 + o) + 0.085 * noise.noise(p * 2.7 + o) + 0.02 * noise.noise(p * 8 + o)
        crease = abs(noise.noise(p * 1.9 - o))
        n -= 0.09 * max(0.0, 0.12 - crease) / 0.12
        return p * a * n

    return ball(f, 5)


def crumb(a, seed):
    def f(p):
        o = Vector((seed * 2.3, 0, seed))
        n = 1 + 0.45 * noise.noise(p * 1.5 + o) + 0.22 * noise.noise(p * 4 + o) + 0.1 * noise.noise(p * 11 + o)
        return Vector((p.x * 1.1, p.y, p.z * 0.8)) * a * n

    return ball(f, 5)


# name: length of one grain against its cell, meshes, material, how flat it lies
def kinds():
    white = grain_mat("rice", [(0.0, (0.80, 0.69, 0.50)), (0.5, (0.90, 0.82, 0.66)), (1.0, (0.96, 0.90, 0.78))], 0.3, 0.5)
    cream = grain_mat("katarni", [(0.0, (0.72, 0.53, 0.27)), (0.5, (0.85, 0.69, 0.42)), (1.0, (0.92, 0.80, 0.56))], 0.3, 0.45)
    chana = grain_mat("chana", [(0.0, (0.62, 0.29, 0.045)), (0.45, (0.76, 0.42, 0.075)), (1.0, (0.86, 0.56, 0.16))], 0.48, 0.06, bump=0.18, bump_scale=9)
    tur = grain_mat("tur", [(0.0, (0.70, 0.24, 0.02)), (0.5, (0.83, 0.35, 0.035)), (1.0, (0.90, 0.47, 0.07))], 0.36, 0.06, bump=0.1, bump_scale=9)
    mak = grain_mat("makhana", [(0.0, (0.84, 0.72, 0.52)), (0.5, (0.92, 0.84, 0.68)), (1.0, (0.96, 0.91, 0.80))], 0.85, 0.2, spots=(0.36, 0.13, 0.035), spot_scale=3.3, spot_at=0.585, bump=0.16, bump_scale=8)
    return {
        "everyday-rice": (0.31, 0.105, [rice(1, 0.295, 2.5, i) for i in range(5)], white, 16),
        "katarni-rice": (0.265, 0.074, [rice(1, 0.235, 2.0, i) for i in range(5)], cream, 16),
        "chana-dal": (0.235, 0.17, [split(0.5, 0.78, 1.12, i, 0.09) for i in range(6)], chana, 34),
        "tur-dal": (0.19, 0.15, [split(0.5, 0.66, 1.05, i, 0.05) for i in range(6)], tur, 34),
        "makhana": (0.52, 0.46, [puff(0.5, i + 1) for i in range(8)], mak, 180),
    }


FLOUR = {
    "besan": ((0.80, 0.50, 0.10), (0.90, 0.63, 0.17), (0.95, 0.73, 0.28)),
    "sattu": ((0.50, 0.32, 0.11), (0.63, 0.43, 0.17), (0.73, 0.53, 0.24)),
}


def flour_mat(slug):
    a, b_, c = FLOUR[slug]
    m, nt, b = _mat(slug)
    vec = _coords(nt)
    nt.links.new(_ramp(nt, _noise(nt, vec, 5, 8, 0.7), [(0.32, a), (0.5, b_), (0.7, c)]), b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 1
    b.inputs["Specular IOR Level"].default_value = 0.1
    b.inputs["Diffuse Roughness"].default_value = 0.6
    _bump(nt, b, _noise(nt, vec, 60, 6, 0.75), 0.32, 0.012)
    return m


def drop(meshes, mat, L, at, tilt, turn=None):
    me = R.choice(meshes)
    if not me.materials:
        me.materials.append(mat)
    ob = bpy.data.objects.new("g", me)
    ob.location = at
    k = L * R.uniform(0.9, 1.1)
    ob.scale = (k, k, k)
    if tilt >= 180:
        ob.rotation_euler = [R.uniform(0, 6.28) for _ in range(3)]
    else:
        t = math.radians(tilt)
        flip = math.pi if R.random() < 0.42 and tilt > 20 else 0
        ob.rotation_euler = (R.gauss(0, t) + flip, R.gauss(0, t), R.uniform(0, 6.28) if turn is None else turn)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def lights_for_grain(size):
    fresh(key=(0, 0, 9), key_power=1, fill=1, back=1)
    for ob in list(bpy.context.scene.objects):
        if ob.type == "LIGHT":
            bpy.data.objects.remove(ob)
    # A window up to the left, a weak warm bounce from the right.
    k = size * size
    area("win", (-2.6 * size, 2.4 * size, 2.7 * size), 1.4 * size, 215 * k, (1.0, 0.96, 0.9), aim=(0, 0, 0))
    area("bounce", (3 * size, -2 * size, 2 * size), 2 * size, 42 * k, (1.0, 0.86, 0.68), aim=(0, 0, 0))
    bpy.context.scene.world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.5
    # Pale grain takes the colour of the sky, so give it daylight without the blue.
    ramp = bpy.context.scene.world.node_tree.nodes["Color Ramp"].color_ramp
    for e in ramp.elements:
        e.color = (1.0, 0.93, 0.82, 1)


def layers(slug, spec, half, dome=None):
    """Loose layers of grain on a jittered grid. `dome` gives the height at a point, or None outside."""
    L, wide, meshes, mat, tilt = spec
    step = (L * wide) ** 0.5 * (0.84 if slug == "makhana" else 1.02)
    n = int(half / step) + 2
    for layer in range(3):
        for j in range(-n, n + 1):
            for i in range(-n, n + 1):
                x = (i + 0.5 * (j % 2) + R.uniform(-0.42, 0.42)) * step
                y = (j + R.uniform(-0.42, 0.42)) * step
                z = 0.0
                if dome:
                    z = dome(x, y)
                    if z is None:
                        continue
                drop(meshes, mat, L, (x, y, z + (layer - 2) * wide * 0.62 + R.uniform(-0.3, 0.3) * wide), tilt)


def flour_sheet(slug, half, dome=None, n=420):
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=n, y_segments=n, size=half)
    o = Vector((3.3 if slug == "besan" else 9.1, 1, 0))
    gone = []
    for v in bm.verts:
        p = Vector((v.co.x, v.co.y, 0))
        z = 0.0
        if dome:
            z = dome(p.x, p.y)
            if z is None:
                gone.append(v)
                continue
        lump = noise.multi_fractal(p * 2.6 + o, 1.0, 2.1, 3) * 0.042
        clump = max(0.0, noise.noise(p * 7 + o)) ** 2 * 0.075
        v.co.z = z + lump + clump + noise.noise(p * 30 + o) * 0.005
    bmesh.ops.delete(bm, geom=gone, context="VERTS")
    put(from_bm(bm, "sheet"), "sheet", flour_mat(slug), smooth=180)


def ground(half, col):
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=half)
    put(from_bm(bm, "ground"), "ground", plain("ground", col, 1), (0, 0, -0.32), smooth=0)


UNDER = {
    "everyday-rice": (0.62, 0.54, 0.4),
    "katarni-rice": (0.55, 0.42, 0.24),
    "chana-dal": (0.3, 0.12, 0.02),
    "tur-dal": (0.36, 0.1, 0.01),
    "makhana": (0.5, 0.4, 0.27),
}
SLUGS = ["everyday-rice", "katarni-rice", "chana-dal", "tur-dal", "makhana", "besan", "sattu"]


def dome_of(r, high):
    def f(x, y):
        d = math.hypot(x, y) / r
        if d > 1:
            return None
        return high * (1 - d**2.2)

    return f


for slug in SLUGS:
    flour = slug in FLOUR
    if wanted("bed-" + slug):
        lights_for_grain(2)
        if flour:
            flour_sheet(slug, 1.75)
        else:
            layers(slug, kinds()[slug], 1.75)
            ground(2, UNDER[slug])
        shoot("bed-" + slug, (150, 150, 150, 150), 512 / 300, 90)
    if wanted("heap-" + slug):
        lights_for_grain(1.6)
        if flour:
            flour_sheet(slug, 1.0, dome_of(0.99, 0.42))
        else:
            k = kinds()[slug]
            fine = 0.74 if slug == "makhana" else 0.62
            k = (k[0] * fine, k[1] * fine, *k[2:])
            edge = k[0] * 0.3
            layers(slug, k, 1.0, dome_of(0.97 - edge, 0.36))
            ob = lathe([(0, 0.05), (0.6, 0.0), (0.93 - edge, -0.2)], (0, 0, 0), plain("under", UNDER[slug], 1))
        shoot("heap-" + slug, (102, 102, 102, 102), 1.85, 90)
    if wanted("bit-" + slug):
        lights_for_grain(1.8)
        if flour:
            meshes, mat, size, tilt = [crumb(0.5, i) for i in range(8)], flour_mat(slug), 0.62, 180
        else:
            L, wide, meshes, mat, tilt = kinds()[slug]
            size, tilt = (0.8 if slug == "makhana" else 0.9), (180 if slug == "makhana" else 7 if "rice" in slug else 30)
        for i in range(8):
            me = meshes[i % len(meshes)]
            if not me.materials:
                me.materials.append(mat)
            ob = drop([me], mat, size, ((i % 8 - 3.5), 0, 0), tilt, turn=0 if tilt < 180 else None)
            if i % 2 and tilt < 180:
                ob.rotation_euler.x += math.pi * 0.5 if "rice" in slug else math.pi
        shoot("bit-" + slug, (400, 400, 50, 50), 0.96, 90)
print("ALL DONE", flush=True)
