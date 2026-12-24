"""The mill line, the intake sieves, the weighing equipment, sacks and katoris."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: F403

GREEN = (0.035, 0.16, 0.085)
BLUE = (0.045, 0.12, 0.24)
CREAM = (0.62, 0.55, 0.4)
RED = (0.36, 0.04, 0.03)
GREY = (0.2, 0.22, 0.24)


def legs(w, d, z, mat, bar=0.13, brace=0.5):
    """Angle-iron stand, `z` tall."""
    for sx in (-1, 1):
        for sy in (-1, 1):
            box((bar, bar, z), (sx * w / 2, sy * d / 2, z / 2), mat, 0.012)
            box((bar * 2, bar * 2, 0.05), (sx * w / 2, sy * d / 2, 0.025), mat, 0.01)
        box((bar * 0.8, d, bar * 0.8), (sx * w / 2, 0, brace), mat, 0.01)
    for sy in (-1, 1):
        box((w, bar * 0.8, bar * 0.8), (0, sy * d / 2, brace), mat, 0.01)
        box((w + bar, bar, bar), (0, sy * d / 2, z - bar / 2), mat, 0.012)


def motor(x, y, z, r, length, mat, dark):
    cyl(r, length, (x, y, z), mat, "Y", bevel=0.05)
    for i in range(20):
        a = 2 * math.pi * i / 20
        box((0.022, length * 0.74, 0.07), (x + math.cos(a) * r, y, z + math.sin(a) * r), mat, 0.004, (0, 90 - math.degrees(a), 0))
    cyl(r * 0.96, 0.08, (x, y - length / 2 - 0.03, z), dark, "Y")
    box((r * 1.5, length * 0.7, 0.08), (x, y, z - r), dark)


def spout(z, mat, w=0.62, y=-0.62):
    """Sloping steel outlet in the middle of the front."""
    ob = hopper((w, 0.5), (w * 0.52, 0.3), z - 0.42, z, mat, 0.03, (0, y, 0), lip=0.03)
    return ob


def nameplate(x, y, z, brass):
    box((0.46, 0.02, 0.2), (x, y, z), brass, 0.01)
    bolts([(x + sx * 0.19, y - 0.015, z + sz * 0.065) for sx in (-1, 1) for sz in (-1, 1)], brass, 0.014, high=0.02)


def stuff():
    return dict(
        st=steel(),
        stz=steel("steelz", along="Z"),
        dk=iron("frame", (0.045, 0.05, 0.055), 0.5, 0.2),
        cast=iron("cast", (0.075, 0.075, 0.08), 0.5, 0.15),
        bolt=plain("bolt", (0.5, 0.5, 0.5), 0.35, 1.0),
        brass=plain("brass", (0.72, 0.5, 0.2), 0.32, 1.0),
        rub=plain("rubber", (0.018, 0.018, 0.02), 0.7),
        hole=plain("hole", (0.01, 0.01, 0.01), 1),
    )


# ---------------------------------------------------------------- five machines


def rice_mill():
    m = stuff()
    g = paint("enamel", GREEN)
    legs(1.7, 1.3, 1.62, m["dk"])
    box((1.66, 1.2, 1.42), (0, 0, 2.33), g, 0.09)
    box((1.8, 1.32, 0.1), (0, 0, 1.66), m["dk"], 0.02)
    # Milling chamber cover on the left half, drive wheel on the right (drawn by the film as it turns).
    cyl(0.4, 0.3, (-0.36, -0.68, 2.42), g, "Y", bevel=0.04)
    cyl(0.31, 0.08, (-0.36, -0.85, 2.42), m["cast"], "Y", bevel=0.02)
    bolts(ring_of(8, 0.355, -0.36, -0.84, 2.42), m["bolt"], 0.026)
    pipe([(-0.36, -0.9, 2.42), (-0.36, -1.0, 2.42)], 0.05, m["bolt"])
    cyl(0.09, 0.4, (0.47, -0.7, 2.42), m["bolt"], "Y")
    for z in (1.86, 2.9):
        bolts([(x * 0.38, -0.605, z) for x in (-2, 2)], m["bolt"], 0.03)
    nameplate(-0.36, -0.61, 1.9, m["brass"])
    motor(0.42, -0.1, 0.92, 0.3, 0.8, paint("motor", BLUE), m["dk"])
    cyl(0.13, 0.14, (0.42, -0.72, 0.92), m["cast"], "Y")
    # Belt between the motor and the drive wheel.
    for s in (-1, 1):
        pipe([(0.42 + s * 0.13, -0.72, 0.92), (0.47 + s * 0.42, -0.72, 2.42)], 0.03, m["rub"])
    box((0.62, 0.5, 0.36), (0, 0, 3.16), g, 0.04)
    hopper((1.72, 1.3), (0.5, 0.42), 3.32, 4.3, m["st"])
    spout(1.62, m["st"])


def dal_splitter():
    m = stuff()
    g = paint("enamel", BLUE)
    legs(1.7, 1.3, 1.62, m["dk"])
    box((1.8, 1.32, 0.1), (0, 0, 1.66), m["dk"], 0.02)
    # Open front so that the two rollers can be seen.
    box((1.66, 0.08, 1.42), (0, 0.56, 2.33), g)
    for s in (-1, 1):
        box((0.14, 1.2, 1.42), (s * 0.76, 0, 2.33), g, 0.03)
        bolts([(s * 0.76, -0.61, z) for z in (1.78, 2.1, 2.56, 2.88)], m["bolt"], 0.024)
    box((1.66, 1.2, 0.2), (0, 0, 2.94), g, 0.04)
    box((1.66, 1.2, 0.16), (0, 0, 1.76), g, 0.04)
    box((1.4, 0.02, 1.1), (0, 0.5, 2.35), plain("inner", (0.03, 0.032, 0.036), 0.7), 0)
    nameplate(0, -0.61, 2.95, m["brass"])
    motor(0, 0.05, 0.9, 0.3, 0.8, paint("motor", GREY), m["dk"])
    box((0.62, 0.5, 0.36), (0, 0, 3.16), g, 0.04)
    hopper((1.72, 1.3), (0.5, 0.42), 3.32, 4.3, m["st"])
    spout(1.62, m["st"])
    # Hand wheel that sets the gap.
    lathe([(0.17, -0.02), (0.2, 0), (0.17, 0.02), (0.15, 0), (0.17, -0.02)], (0.95, -0.2, 2.35), m["cast"], "X")
    pipe([(0.8, -0.2, 2.35), (1.0, -0.2, 2.35)], 0.03, m["bolt"])


def chakki():
    m = stuff()
    w = wood("beam", (0.3, 0.16, 0.075))
    wz = wood("post", (0.3, 0.16, 0.075), "Z")
    g = granite()
    legs_z = 1.55
    for sx in (-1, 1):
        for sy in (-1, 1):
            box((0.2, 0.2, legs_z), (sx * 0.78, sy * 0.52, legs_z / 2), wz, 0.025)
        box((0.14, 1.04, 0.16), (sx * 0.78, 0, 0.5), w, 0.02)
        box((0.16, 0.16, 1.95), (sx * 0.98, 0.2, legs_z + 0.9), wz, 0.02)
    for sy in (-1, 1):
        box((1.7, 0.14, 0.18), (0, sy * 0.52, 1.36), w, 0.02)
    box((1.9, 1.4, 0.13), (0, 0, 1.6), w, 0.03)
    # Flour trough, bed stone and runner stone with an iron tyre.
    lathe([(0.0, 0), (0.97, 0), (1.0, 0.03), (1.0, 0.2), (0.96, 0.2), (0.95, 0.06), (0, 0.06)], (0, 0, 1.67), m["st"])
    cyl(0.86, 0.4, (0, 0, 1.95), g, bevel=0.03, sides=120)
    cyl(0.83, 0.42, (0, 0, 2.4), g, bevel=0.05, sides=120)
    lathe([(0.835, -0.05), (0.862, -0.05), (0.862, 0.05), (0.835, 0.05)], (0, 0, 2.4), m["cast"], sides=120)
    lathe([(0.0, 0), (0.2, 0), (0.2, 0.1), (0.16, 0.12), (0, 0.12)], (0, 0, 2.6), m["cast"])
    box((2.1, 0.16, 0.16), (0, 0.2, 3.42), w, 0.02)
    hopper((1.5, 1.2), (0.3, 0.3), 2.95, 3.95, wood("funnel", (0.42, 0.24, 0.11)), 0.06, lip=0.0)
    pipe([(0, 0, 2.95), (0, 0, 2.7)], 0.08, m["st"])
    spout(1.6, m["st"], 0.56, -0.86)


def roaster():
    m = stuff()
    body = iron("drum", (0.05, 0.047, 0.047), 0.42, 0.3)
    legs(1.6, 1.2, 1.42, m["dk"])
    # Burner box under the drum; the film draws the flames in its mouth.
    r = paint("enamel", RED, 0.45)
    box((1.6, 1.1, 0.12), (0, 0, 1.42), r, 0.02)
    for s in (-1, 1):
        box((0.12, 1.1, 0.5), (s * 0.74, 0, 1.66), r, 0.02)
    box((1.6, 0.1, 0.5), (0, 0.5, 1.66), r, 0.02)
    pipe([(-0.62, -0.1, 1.52), (0.62, -0.1, 1.52)], 0.05, m["brass"])
    for i in range(9):
        cyl(0.035, 0.06, (-0.52 + i * 0.13, -0.1, 1.58), m["brass"])
    # Drum open to the front.
    lathe([(0.86, -0.6), (0.86, 0.55), (0.93, 0.56), (0.95, 0.6), (0.93, 0.66), (0.86, 0.67), (0.76, 0.66), (0.75, 0.6), (0.75, -0.5), (0.0, -0.5)], (0, 0, 2.72), body, "Y", smooth=30)
    lathe([(0.862, -0.05), (0.9, -0.05), (0.9, 0.05), (0.862, 0.05)], (0, -0.1, 2.72), m["bolt"], "Y")
    for s in (-1, 1):
        box((0.16, 0.5, 1.2), (s * 1.0, 0.1, 2.1), m["dk"], 0.02)
        cyl(0.14, 0.2, (s * 0.92, -0.25, 1.98), m["bolt"], "Y")
    # Feed pipe and flue.
    pipe([(-0.42, 0.2, 3.3), (-0.42, 0.2, 4.3)], 0.12, m["stz"])
    lathe([(0.12, 0), (0.3, 0.3), (0.32, 0.36), (0.29, 0.36), (0.1, 0.02)], (-0.42, 0.2, 4.02), m["st"])
    pipe([(0.46, 0.3, 3.3), (0.46, 0.3, 4.36)], 0.15, m["cast"])
    lathe([(0.0, 0.2), (0.25, 0.04), (0.25, 0.0), (0, 0.0)], (0.46, 0.3, 4.36), m["cast"])
    spout(1.4, m["st"], 0.56, -0.62)


def drum_inside():
    m = stuff()
    body = iron("drum", (0.11, 0.1, 0.095), 0.38, 0.4)
    lathe([(0.0, 0.0), (0.745, 0.0), (0.75, 0.3)], (0, 0, 0), body, "Y")
    for i in range(6):
        a = 2 * math.pi * i / 6
        box((0.17, 0.3, 0.035), (math.cos(a) * 0.65, -0.12, math.sin(a) * 0.65), m["cast"], 0.008, (0, -math.degrees(a), 0))
    cyl(0.07, 0.3, (0, -0.1, 0), m["bolt"], "Y")


def sifter_base():
    m = stuff()
    lathe([(0.0, 0), (0.86, 0), (0.88, 0.06), (0.8, 0.12), (0.78, 0.62), (0.84, 0.7), (0.0, 0.7)], (0, 0, 0.0), paint("enamel", BLUE))
    nameplate(0, -0.83, 0.36, m["brass"])
    for i in range(10):
        a = 2 * math.pi * i / 10 + 0.31
        x, y = math.cos(a) * 0.72, math.sin(a) * 0.72
        pts = [(x + 0.055 * math.cos(t * 0.9), y + 0.055 * math.sin(t * 0.9), 0.7 + t * 0.0088) for t in range(42)]
        pipe(pts, 0.014, m["bolt"])


def sifter_decks():
    m = stuff()
    st = m["stz"]
    lathe([(0.0, 0.0), (0.5, 0.0), (0.84, 0.14), (0.86, 0.3)], (0, 0, 0), m["st"])
    for i in range(5):
        z = 0.3 + i * 0.52
        lathe([(0.86, 0), (0.9, 0.0), (0.9, 0.05), (0.86, 0.07), (0.86, 0.43), (0.9, 0.45), (0.9, 0.5), (0.83, 0.5), (0.83, 0.0), (0.86, 0)], (0, 0, z), st)
        # Clamp band and its latch, one outlet per deck.
        lathe([(0.9, -0.045), (0.94, -0.03), (0.94, 0.03), (0.9, 0.045)], (0, 0, z), m["cast"])
        box((0.16, 0.08, 0.1), ((-1) ** i * 0.3, -0.92, z), m["bolt"], 0.015)
        if i == 0:
            # The graded puffs leave by the front chute.
            box((0.42, 0.5, 0.05), (0, -1.06, z + 0.06), m["st"], 0.012, (28, 0, 0))
            for w in (-0.2, 0.2):
                box((0.03, 0.5, 0.16), (w, -1.06, z + 0.12), m["st"], 0.008, (28, 0, 0))
        else:
            s = 1 if i % 2 else -1
            box((0.34, 0.26, 0.2), (s * 0.98, -0.12, z + 0.2), m["st"], 0.02, (0, s * 24, 0))
        lathe([(0.0, 0), (0.82, 0)], (0, 0, z + 0.4), plain("mesh%d" % i, (0.42, 0.42, 0.42), 0.5, 0.8))


def pulley():
    m = stuff()
    c = m["cast"]
    lathe([(0.52, -0.08), (0.62, -0.08), (0.63, -0.06), (0.6, -0.02), (0.6, 0.02), (0.63, 0.06), (0.62, 0.08), (0.52, 0.08), (0.5, 0.05), (0.5, -0.05), (0.52, -0.08)], (0, 0, 0), c, "Y")
    for i in range(6):
        a = 2 * math.pi * i / 6
        box((0.42, 0.06, 0.1), (math.cos(a) * 0.3, 0, math.sin(a) * 0.3), c, 0.02, (0, -math.degrees(a), 0))
    lathe([(0.0, 0.12), (0.07, 0.12), (0.075, 0.1), (0.15, 0.09), (0.16, 0.0), (0.16, -0.1), (0, -0.1)], (0, 0, 0), c, "Y")
    cyl(0.055, 0.3, (0, -0.03, 0), m["bolt"], "Y")


def roller():
    m = stuff()
    st = plain("ground", (0.5, 0.5, 0.51), 0.3, 1.0)
    bm = bmesh.new()
    n = 44
    ring = []
    for i in range(n * 2):
        a = math.pi * i / n
        r = 0.31 if i % 2 else 0.285
        ring.append((r * math.cos(a), r * math.sin(a)))
    lo = [bm.verts.new((x, 0.2, z)) for x, z in ring]
    hi = [bm.verts.new((x, -0.2, z)) for x, z in ring]
    for i in range(len(ring)):
        j = (i + 1) % len(ring)
        bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    bm.faces.new(hi)
    put(from_bm(bm, "roll"), "roll", st, smooth=20)
    lathe([(0.2, -0.2), (0.2, -0.17), (0.0, -0.17)], (0, 0, 0), m["cast"], "Y")
    cyl(0.2, 0.03, (0, -0.205, 0), m["cast"], "Y", bevel=0.01)
    for i in range(4):
        a = 2 * math.pi * i / 4 + 0.4
        cyl(0.024, 0.04, (math.cos(a) * 0.14, -0.225, math.sin(a) * 0.14), m["bolt"], "Y", bevel=0.005, sides=6)
    cyl(0.055, 0.1, (0, -0.23, 0), m["bolt"], "Y")


# ---------------------------------------------------------------- intake


def stage():
    """Steel loading platform with a ladder; the miller stands on it."""
    m = stuff()
    y = paint("rail", (0.72, 0.44, 0.035), 0.4)
    for sx in (-1, 1):
        for sy in (-0.45, 0.45):
            box((0.12, 0.12, 4.1), (sx * 0.84, sy, 2.05), m["dk"], 0.012)
        box((0.09, 0.9, 0.09), (sx * 0.84, 0, 2.2), m["dk"], 0.01)
    for i in range(9):
        cyl(0.035, 1.68, (0, -0.45, 0.45 + i * 0.42), y, "X", bevel=0.005)
    box((2.2, 1.3, 0.1), (0, 0, 4.18), m["st"], 0.012)
    box((2.2, 0.05, 0.2), (0, -0.66, 4.13), y, 0.012)
    bolts([(x, -0.69, 4.13) for x in (-0.95, -0.3, 0.3, 0.95)], m["bolt"], 0.03)


def big_hopper():
    m = stuff()
    hopper((2.7, 1.7), (0.62, 0.5), 0.12, 1.6, m["st"], 0.04)
    for z, w in ((1.02, 2.0), (0.62, 1.42)):
        box((w, 0.05, 0.07), (0, -(0.25 + (z - 0.12) / 1.48 * 0.6) - 0.03, z), m["st"], 0.01)
    for s in (-1, 1):
        box((0.12, 0.16, 0.3), (s * 1.2, -0.6, 1.36), m["dk"], 0.015)
    box((0.8, 0.62, 0.1), (0, 0, 0.0), m["cast"], 0.015)
    pipe([(0.36, -0.2, 0.0), (0.72, -0.2, 0.0)], 0.03, m["cast"])
    cyl(0.07, 0.14, (0.76, -0.2, 0.0), paint("grip", RED), "X")


def tray():
    """One sieve deck: a steel frame round a wire mesh."""
    m = stuff()
    g = paint("enamel", GREEN, wear=0.25)
    w, d, h = 3.9, 1.5, 0.26
    for sy in (-1, 1):
        box((w, 0.07, h), (0, sy * d / 2, 0), g, 0.015)
    for sx in (-1, 1):
        box((0.07, d, h), (sx * w / 2, 0, 0), g, 0.015)
    wire = plain("wire", (0.55, 0.55, 0.55), 0.35, 1.0)
    for i in range(78):
        box((0.012, d - 0.1, 0.012), (-w / 2 + 0.05 + i * 0.05, 0, 0.04), wire, 0)
    for i in range(29):
        box((w - 0.1, 0.012, 0.012), (0, -d / 2 + 0.05 + i * 0.05, 0.052), wire, 0)
    bolts([(-w / 2 + 0.25 + i * 0.68, -d / 2 - 0.045, 0) for i in range(6)], m["bolt"], 0.03)
    for s in (-1, 1):
        box((0.2, 0.05, 0.34), (s * 1.72, -d / 2 - 0.05, 0.02), m["cast"], 0.012)


def rig():
    """Posts, springs and the drive that carry the two sieve decks."""
    m = stuff()
    for sx in (-1, 1):
        for sy in (-0.8, 0.8):
            tall = 4.95 if sy > 0 else 2.95
            box((0.14, 0.14, tall), (sx * 2.12, sy, tall / 2), m["dk"], 0.012)
            box((0.32, 0.32, 0.05), (sx * 2.12, sy, 0.025), m["dk"], 0.01)
        for z in (0.55, 2.85):
            box((0.1, 1.6, 0.1), (sx * 2.12, 0, z), m["dk"], 0.01)
        for z in (1.32, 2.48):
            pts = [(sx * 1.98 + 0.05 * math.cos(t * 0.9), -0.88 + 0.05 * math.sin(t * 0.9), z - 0.22 + t * 0.0062) for t in range(46)]
            pipe(pts, 0.013, m["bolt"])
    for z in (0.55, 4.6):
        box((4.3, 0.1, 0.1), (0, 0.8, z), m["dk"], 0.01)
    # The drive sits on a braced shelf bolted to the right-hand posts.
    motor(2.47, -0.45, 1.9, 0.2, 0.5, paint("motor", BLUE), m["dk"])
    box((0.1, 1.6, 0.1), (2.12, 0, 1.62), m["dk"], 0.01)
    box((0.78, 0.74, 0.07), (2.44, -0.5, 1.63), m["dk"], 0.01)
    for y in (-0.84, -0.18):
        pipe([(2.78, y, 1.6), (2.16, y, 1.14)], 0.035, m["dk"])
    bolts([(2.12, -0.885, z) for z in (1.14, 1.62)], m["bolt"], 0.028)


def bin_():
    m = stuff()
    hopper((3.3, 1.5), (2.9, 1.2), 0.12, 0.56, m["st"], 0.035)
    for s in (-1, 1):
        pipe([(s * 1.1, -0.78, 0.36), (s * 1.1, -0.92, 0.36), (s * 0.75, -0.92, 0.36), (s * 0.75, -0.78, 0.36)], 0.025, m["cast"])


# ---------------------------------------------------------------- weighing, sacks, katoris


def scale_bed():
    """Low platform scale with a chequer-plate top and ramps."""
    m = stuff()
    top = steel("plate", 0.42, 0.42)
    box((7.9, 2.3, 0.16), (0, 0, 0.14), m["dk"], 0.02)
    box((7.8, 2.2, 0.03), (0, 0, 0.235), top, 0.008)
    n = 0
    for j in range(9):
        for i in range(48):
            x = -3.78 + i * 0.16 + (j % 2) * 0.08
            y = -0.98 + j * 0.245
            ob = box((0.12, 0.026, 0.012), (x, y, 0.254), top, 0, (0, 0, 45 if n % 2 else -45))
            n += 1
    for s in (-1, 1):
        box((7.9, 0.03, 0.05), (0, s * 1.15, 0.19), paint("edge%d" % s, (0.75, 0.46, 0.03)), 0.006)
        bm = bmesh.new()
        v = [bm.verts.new(p) for p in ((0, -1.1, 0), (0, 1.1, 0), (0, 1.1, 0.24), (0, -1.1, 0.24), (s * 0.7, -1.1, 0), (s * 0.7, 1.1, 0))]
        for f in ((0, 1, 2, 3), (3, 2, 5, 4), (0, 3, 4), (1, 5, 2), (0, 4, 5, 1)):
            bm.faces.new([v[i] for i in f])
        put(from_bm(bm, "ramp"), "ramp", top, (s * 3.95, 0, 0), smooth=0)


def indicator():
    """Weight display: the film writes the figures on its dark window."""
    m = stuff()
    body = plain("case", (0.62, 0.63, 0.62), 0.42, Coat_Weight=0.2)
    box((3.5, 0.5, 1.72), (0, 0, 0), body, 0.12)
    box((3.1, 0.06, 0.92), (0, -0.25, 0.26), plain("bezel", (0.02, 0.022, 0.025), 0.3), 0.05)
    box((2.94, 0.03, 0.78), (0, -0.28, 0.26), plain("window", (0.016, 0.006, 0.005), 0.12, Coat_Weight=0.4), 0.02)
    for i in range(6):
        box((0.36, 0.06, 0.2), (-1.2 + i * 0.48, -0.27, -0.52), plain("key%d" % i, (0.05, 0.14, 0.3) if i < 5 else (0.45, 0.05, 0.03), 0.5), 0.03)
    box((0.24, 0.24, 1.4), (0, 0.1, -1.5), m["st"], 0.02)


def printer():
    m = stuff()
    body = plain("case", (0.1, 0.105, 0.115), 0.45)
    box((1.5, 1.0, 0.74), (0, 0, 0.37), body, 0.1)
    box((1.1, 0.2, 0.05), (0, -0.2, 0.755), m["hole"], 0.01)
    box((1.2, 0.03, 0.26), (0, -0.505, 0.3), plain("face", (0.2, 0.21, 0.23), 0.4), 0.03)
    cyl(0.035, 0.03, (0.45, -0.53, 0.33), plain("led", (0.02, 0.5, 0.08), 0.3, Emission_Color=(0.05, 1, 0.2, 1), Emission_Strength=3), "Y")


STRIPES = [(0.285, 0.31), (0.33, 0.355), (0.375, 0.4)]


def sack(seed):
    """Full jute sack as it lies in a stack: fat in the middle, pinched and stitched at both ends."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=60, use_grid_fill=True)
    o = Vector((seed * 4.1, seed, 2))
    for v in bm.verts:
        x, y, z = v.co
        ax = abs(x)
        r = max(abs(y), abs(z), 1e-4)
        q = r / max(1e-4, math.hypot(y, z))
        soft = 0.8 - 0.5 * ax**6
        ky = y * (soft * q + 1 - soft)
        kz = z * (soft * q + 1 - soft)
        body = (1 - min(1.0, ax * 1.02) ** 3.4) ** 0.55 if ax < 0.98 else 0.0
        high = 0.075 + 0.285 * body
        deep = 0.06 + 0.34 * body
        # The ends spread into ears where the mouth is sewn flat.
        ear = max(0.0, (ax - 0.86) / 0.14)
        high += 0.075 * ear * abs(z)
        a = math.atan2(z, y)
        fold = 0.03 * math.sin(a * 9 + seed * 2 + 3 * noise.noise(Vector((x * 2, a, seed)))) * ax**2 * (1 - ear)
        p = Vector((x * 1.4, y, z))
        n = 0.11 * noise.noise(p * 1.3 + o) + 0.055 * noise.noise(p * 3.2 + o) + 0.02 * noise.noise(p * 8 + o)
        v.co = Vector((x * (0.6 + 0.012 * noise.noise(Vector((z * 3, y * 3, seed)))), ky * deep * (1 + n), kz * high * (1 + n) + fold * kz + fold * 0.5))
        if v.co.z < 0:
            v.co.z *= 0.86
        v.co.z -= 0.05 * x * x
    put(from_bm(bm, "sack"), "sack", jute("jute%d" % seed, (0.44, 0.29, 0.145) if seed % 2 else (0.5, 0.35, 0.19), STRIPES), (0, 0, 0.33), smooth=180)
    thread = plain("thread", (0.8, 0.74, 0.6), 0.8)
    for s in (-1, 1):
        for i in range(8):
            box((0.05, 0.02, 0.014), (s * 0.548, -0.055, 0.23 + i * 0.022), thread, 0.004, (0, 40 * s, 0))


def katori(top=False):
    k = steel("katori", 0.66, 0.2, grain=0.35)
    lathe([(0, 0.0), (0.3, 0.0), (0.34, 0.012), (0.44, 0.12), (0.5, 0.3), (0.525, 0.46), (0.545, 0.475), (0.55, 0.468), (0.538, 0.44), (0.515, 0.3), (0.455, 0.105), (0.345, -0.012), (0.3, -0.022), (0, -0.022)][::-1], (0, 0, 0.022), k, sides=128, smooth=60)


def sheet(name, fn, box_, px, pitch=10, **light):
    if wanted(name):
        fresh(**light)
        fn()
        shoot(name, box_, px, pitch)


BODY = (118, 118, 462, 10)
sheet("m0", rice_mill, BODY, 1.75)
sheet("m1", dal_splitter, BODY, 1.75)
sheet("m2", chakki, BODY, 1.75)
sheet("m3", roaster, BODY, 1.75)
sheet("m4-base", sifter_base, (118, 118, 116, 20), 1.75)
sheet("m4-decks", sifter_decks, (118, 118, 322, 20), 1.75)
sheet("drum", drum_inside, (78, 78, 78, 78), 1.75, 0)
sheet("pulley", pulley, (66, 66, 66, 66), 1.75, 0)
sheet("roller", roller, (34, 34, 34, 34), 2.0, 0)
sheet("stage", stage, (124, 124, 432, 12), 1.4)
sheet("hopper", big_hopper, (152, 152, 184, 22), 1.4)
sheet("tray", tray, (206, 206, 36, 36), 1.4, 14)
sheet("rig", rig, (236, 290, 512, 26), 1.4)
sheet("bin", bin_, (180, 180, 76, 22), 1.4)
sheet("scale", scale_bed, (470, 470, 46, 26), 1.35, 14)
sheet("indicator", indicator, (182, 182, 94, 214), 1.5, 4)
sheet("printer", printer, (80, 80, 90, 14), 1.5, 14)
sheet("sack0", lambda: sack(0), (66, 66, 78, 8), 1.8)
sheet("sack1", lambda: sack(1), (66, 66, 78, 8), 1.8)
sheet("katori-side", katori, (60, 60, 66, 14), 2.4, 14)
sheet("katori-top", katori, (58, 58, 58, 58), 3.2, 90, key=(-5, 5, 8), key_power=700)
print("ALL DONE", flush=True)
