"""Lab instruments, glassware, cork and the sampling spoon."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: F403

WHITE = plain
dark = lambda: plain("dark", (0.03, 0.033, 0.04), 0.45)  # noqa: E731
chrome = lambda: plain("chrome", (0.75, 0.76, 0.78), 0.14, 1.0)  # noqa: E731
case = lambda: plain("case", (0.82, 0.83, 0.82), 0.36, Coat_Weight=0.3)  # noqa: E731


def microscope():
    w, d, ch = case(), dark(), chrome()
    # Seen from the side: base, arm, stage, turret, head and eyepiece.
    box((1.5, 1.0, 0.2), (-0.05, 0, 0.1), w, 0.07)
    box((0.62, 0.8, 0.22), (0.42, 0, 0.28), w, 0.08)
    cyl(0.2, 0.12, (-0.32, 0, 0.26), d)
    cyl(0.13, 0.05, (-0.32, 0, 0.33), plain("lamp", (1, 0.9, 0.6), 0.3, Emission_Color=(1, 0.86, 0.55, 1), Emission_Strength=4))
    arm = [(0.5, 0, 0.3), (0.62, 0, 0.7), (0.62, 0, 1.2), (0.42, 0, 1.62), (0.1, 0, 1.78)]
    for y in (-0.13, 0, 0.13):
        pipe([(x, y, z) for x, _, z in arm], 0.15, w)
    box((0.95, 0.9, 0.07), (-0.22, 0, 0.88), d, 0.015)
    box((0.3, 0.3, 0.2), (0.22, 0, 0.8), d, 0.03)
    box((0.56, 0.2, 0.012), (-0.3, -0.12, 0.925), plain("slide", (0.7, 0.85, 0.9), 0.05, Transmission_Weight=0.6), 0)
    cyl(0.16, 0.2, (-0.3, 0, 0.72), d)
    for y in (-0.36,):
        cyl(0.19, 0.16, (0.56, y, 0.58), d, "Y", bevel=0.03)
        cyl(0.11, 0.12, (0.56, y - 0.13, 0.58), ch, "Y", bevel=0.02)
    # Turret with three objectives.
    cyl(0.25, 0.14, (-0.24, 0, 1.52), ch, bevel=0.03)
    for dx, tilt, col in ((0, 0, (0.75, 0.6, 0.1)), (-0.17, 24, (0.1, 0.3, 0.6)), (0.17, -24, (0.6, 0.1, 0.08))):
        for r, l, z, mt in ((0.075, 0.34, -0.22, ch), (0.055, 0.1, -0.42, ch)):
            a = math.radians(tilt)
            ob = cyl(r, l, (-0.24 + dx * 0.6 + math.sin(-a) * -z * -1, -0.02, 1.5 + z * math.cos(a)), mt)
            ob.rotation_euler = (0, a, 0)
        if dx == 0:
            cyl(0.079, 0.035, (-0.24, -0.02, 1.34), plain("band", col, 0.4))
    box((0.62, 0.52, 0.3), (-0.2, 0, 1.74), w, 0.09)
    a = math.radians(-38)
    d_ = Vector((math.sin(a), 0, math.cos(a)))
    base = Vector((-0.22, 0, 1.82))
    for r, l, at_, mt in ((0.17, 0.3, 0.16, w), (0.125, 0.36, 0.42, ch), (0.15, 0.2, 0.66, d), (0.12, 0.05, 0.78, d)):
        ob = cyl(r, l, base + d_ * at_, mt, bevel=0.02)
        ob.rotation_euler = (0, a, 0)


def analyser():
    w, d, ch = case(), dark(), chrome()
    box((1.7, 1.5, 0.5), (0, 0, 0.29), w, 0.09)
    for s in (-1, 1):
        cyl(0.09, 0.08, (s * 0.7, -0.5, 0.04), d)
    # Heating hood, tipped open.
    box((0.98, 0.9, 0.3), (0.28, 0.32, 1.12), w, 0.1, (-38, 0, 0))
    for s in (-1, 1):
        box((0.1, 0.12, 0.95), (0.28 + s * 0.36, 0.62, 0.95), d, 0.02)
    box((0.8, 0.72, 0.02), (0.28, 0.13, 0.99), d, 0.01, (-38, 0, 0))
    lathe([(0.24, -0.02), (0.27, 0), (0.24, 0.02), (0.22, 0), (0.24, -0.02)], (0.28, 0.1, 0.96), plain("coil", (1, 0.4, 0.1), 0.4, Emission_Color=(1, 0.24, 0.04, 1), Emission_Strength=5)).rotation_euler = (math.radians(-38), 0, 0)
    lathe([(0, 0), (0.36, 0), (0.4, 0.05), (0.42, 0.05), (0.38, -0.02), (0, -0.02)][::-1], (0.28, -0.24, 0.62), ch)
    cyl(0.44, 0.03, (0.28, -0.24, 0.55), d)
    # Sloped panel.
    box((1.56, 0.06, 0.34), (0, -0.765, 0.3), plain("panel", (0.12, 0.15, 0.2), 0.4), 0.02)
    box((0.78, 0.03, 0.24), (-0.3, -0.8, 0.3), plain("lcd", (0.2, 0.42, 0.36), 0.15, Emission_Color=(0.2, 0.62, 0.5, 1), Emission_Strength=0.7), 0.01)
    for i in range(4):
        cyl(0.05, 0.03, (0.28 + i * 0.14, -0.8, 0.36 if i % 2 else 0.25), plain("k%d" % i, ((0.7, 0.72, 0.74), (0.1, 0.45, 0.2))[i == 3], 0.4), "Y", bevel=0.01)


def bottle_glass(profile, wall=0.03):
    outer = [(r, z) for r, z in profile]
    inner = [(max(0.0, r - wall), z + (wall if i == 0 else 0)) for i, (r, z) in enumerate(profile)]
    return outer, inner


def vessel(profile, liquid=None, level=0.0, tint=(1, 1, 1), x=0.0, rim=True):
    """Glass vessel from its outer profile, with an optional liquid up to `level`."""
    g = glass("g%.2f" % x, tint)
    outer, inner = bottle_glass(profile)
    lathe([(0, outer[0][1])] + outer + inner[::-1] + [(0, inner[0][1])], (x, 0, 0), g, smooth=50)
    if rim:
        r, z = outer[-1]
        lathe([(r - 0.035, z - 0.02), (r + 0.03, z - 0.02), (r + 0.045, z), (r + 0.03, z + 0.03), (r - 0.035, z + 0.03), (r - 0.035, z - 0.02)], (x, 0, 0), g)
    if liquid:
        pts = []
        for (r0, z0), (r1, z1) in zip(inner, inner[1:]):
            if z0 > level:
                break
            pts.append((max(0, r0 - 0.004), z0 + 0.004))
            if z1 > level:
                t = (level - z0) / (z1 - z0)
                pts.append((max(0, r0 + (r1 - r0) * t - 0.004), level))
        lathe([(0, pts[0][1])] + pts + [(0, level)], (x, 0, 0), plain("liq%.2f" % x, liquid, 0.0, Transmission_Weight=1.0, IOR=1.33), smooth=50)


def flask():
    vessel([(0.38, 0.0), (0.42, 0.05), (0.15, 0.82), (0.135, 0.9), (0.135, 1.24)], (0.35, 0.62, 0.3), 0.42)


def bottle():
    vessel([(0.32, 0.0), (0.34, 0.04), (0.34, 0.78), (0.3, 0.9), (0.15, 0.98), (0.14, 1.1)], None, 0, (0.55, 0.22, 0.05))
    cyl(0.18, 0.22, (0, 0, 1.17), plain("cap", (0.03, 0.03, 0.035), 0.5))
    lathe([(0.347, 0.24), (0.347, 0.66)], (0, 0, 0), plain("label", (0.86, 0.84, 0.78), 0.8))


def round_flask():
    prof = [(0.12, 0.0)] + [(0.37 * math.sin(a), 0.385 - 0.37 * math.cos(a)) for a in [0.36 + i * 0.16 for i in range(15)]]
    prof = [p for p in prof if p[0] > 0.12 or p[1] < 0.3] + [(0.12, 0.78), (0.115, 1.2)]
    vessel(prof, (0.85, 0.55, 0.1), 0.36)


def cylinder():
    vessel([(0.15, 0.06), (0.155, 0.1), (0.155, 1.26)], (0.3, 0.5, 0.75), 0.74)
    cyl(0.3, 0.06, (0, 0, 0.03), glass("foot"), sides=6, bevel=0.01)
    ink = plain("marks", (0.1, 0.14, 0.24), 0.6)
    for i in range(16):
        box((0.12 if i % 5 == 0 else 0.07, 0.004, 0.01), (0.02, -0.158, 0.22 + i * 0.062), ink, 0)


def cork():
    m, nt, b = _mat("cork")
    v = _coords(nt)
    nt.links.new(_ramp(nt, _noise(nt, v, 9, 8, 0.75), [(0.36, (0.12, 0.055, 0.02)), (0.43, (0.44, 0.25, 0.1)), (0.7, (0.64, 0.42, 0.2))]), b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.9
    _bump(nt, b, _noise(nt, v, 12, 8, 0.7), 0.6, 0.015)
    cyl(0.24, 0.46, (0, 0, 0), m, r2=0.29, bevel=0.03)


def spoon():
    bm = bmesh.new()
    nx, ny = 160, 28
    rows = []
    for i in range(nx + 1):
        t = i / nx
        x = -0.8 + 5.6 * t
        if x < 0.62:
            hw = 0.6 * max(0.0, 1 - ((x + 0.02) / 0.79) ** 2) ** 0.5
        else:
            hw = 0
        neck = 0.075 + 0.075 * max(0, (x - 1.2) / 3.6) ** 1.2
        if x > 0.3:
            hw = max(hw, neck)
        end = max(0.0, (x - 4.62) / 0.18)
        hw *= max(0.02, 1 - end**2) ** 0.5
        hw = max(hw, 0.006)
        row = []
        for j in range(ny + 1):
            v = j / ny * 2 - 1
            y = v * hw
            q = (x / 0.8) ** 2 + (y / 0.6) ** 2
            z = -0.34 * max(0.0, 1 - q) ** 0.8 if x < 0.8 else 0
            if x > 0.6:
                s = (x - 0.6) / 4.2
                z += 0.12 * math.sin(min(1, s * 5) * math.pi / 2) * min(1, s * 5) + 1.32 * s**1.25
                z -= 0.05 * v * v * min(1, s * 6)
            row.append(bm.verts.new((x, y, z)))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for j in range(ny):
            bm.faces.new((a[j], a[j + 1], b[j + 1], b[j]))
    ob = put(from_bm(bm, "spoon"), "spoon", steel("spoon", 0.7, 0.16, grain=0.15), smooth=180)
    so = ob.modifiers.new("solid", "SOLIDIFY")
    so.thickness = 0.035
    bv = ob.modifiers.new("bevel", "BEVEL")
    bv.width = 0.012
    bv.segments = 2


from kit import _bump, _coords, _mat, _noise, _ramp  # noqa: E402


def sheet(name, fn, box_, px, pitch=10, clear=False, **light):
    if wanted(name):
        fresh(**light)
        fn()
        (shoot_glass if clear else shoot)(name, box_, px, pitch)


CALM = dict(key=(-5.5, -6.0, 7.5), key_power=700, fill=300)
sheet("microscope", microscope, (92, 92, 262, 10), 1.6, 8, **CALM)
sheet("analyser", analyser, (96, 96, 156, 18), 1.6, 12, **CALM)
for n, fn in (("flask", flask), ("bottle", bottle), ("round", round_flask), ("cylinder", cylinder)):
    sheet("jar-" + n, fn, (48, 48, 134, 10), 1.7, 6, True, **CALM)
sheet("cork", cork, (34, 34, 28, 28), 2.2, 6, **CALM)
sheet("spoon", spoon, (90, 500, 178, 50), 1.35, 28, **CALM)
print("ALL DONE", flush=True)
