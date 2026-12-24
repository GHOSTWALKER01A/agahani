"""Packs the renders into sheets, draws an ink version of each, and writes the map the film reads.

blender -b --factory-startup -P post.py -- <folder with renders> <sheet folder> <real-map.ts>
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import np, pixels, save_pixels  # noqa: E402

SRC, DST, MAP = sys.argv[-3:]
SLUGS = ["everyday-rice", "katarni-rice", "chana-dal", "tur-dal", "makhana", "besan", "sattu"]
PAPER = np.array([0xF5, 0xE9, 0xCF], np.float32) / 255
INK = np.array([0x1B, 0x1F, 0x3A], np.float32) / 255
# id: (left, right, top, bottom) around the origin, in film pixels. Same numbers as the render calls.
BODY = (118, 118, 462, 10)
SHEETS = {
    "grain": {
        **{f"bed-{s}": (150, 150, 150, 150) for s in SLUGS},
        **{f"heap-{s}": (102, 102, 102, 102) for s in SLUGS},
        **{f"bit-{s}": (400, 400, 50, 50) for s in SLUGS},
    },
    "mill": {
        "m0": BODY, "m1": BODY, "m2": BODY, "m3": BODY,
        "m4-base": (118, 118, 116, 20), "m4-decks": (118, 118, 322, 20),
        "drum": (78,) * 4, "pulley": (66,) * 4, "roller": (34,) * 4,
        "stage": (124, 124, 432, 12), "hopper": (152, 152, 184, 22), "tray": (206, 206, 36, 36),
        "rig": (236, 290, 512, 26), "bin": (180, 180, 76, 22),
        "katori-side": (60, 60, 66, 14), "katori-top": (58,) * 4,
        "sack0": (66, 66, 78, 8), "sack1": (66, 66, 78, 8),
        "scale": (470, 470, 46, 26), "indicator": (182, 182, 94, 214), "printer": (80, 80, 90, 14),
    },
    "lab": {
        "microscope": (92, 92, 262, 10), "analyser": (96, 96, 156, 18),
        **{f"jar-{n}": (48, 48, 134, 10) for n in ("flask", "bottle", "round", "cylinder")},
        "cork": (34, 34, 28, 28), "spoon": (90, 500, 178, 50),
    },
}


def ink(a, fine):
    """Line drawing of a render: dark lines where it changes, paper everywhere else inside it."""
    al = a[..., 3]
    lum = (a[..., :3] @ np.array([0.3, 0.59, 0.11], np.float32)) * al + (1 - al) * 1.25
    soft = lum.copy()
    for _ in range(2):
        p = np.pad(soft, 1, mode="edge")
        soft = (p[1:-1, 1:-1] * 4 + p[:-2, 1:-1] * 2 + p[2:, 1:-1] * 2 + p[1:-1, :-2] * 2 + p[1:-1, 2:] * 2 + p[:-2, :-2] + p[2:, 2:] + p[:-2, 2:] + p[2:, :-2]) / 16
    p = np.pad(soft, 1, mode="edge")
    gx = p[1:-1, 2:] - p[1:-1, :-2]
    gy = p[2:, 1:-1] - p[:-2, 1:-1]
    g = np.hypot(gx, gy)
    t = np.clip((g - fine) / (fine * 1.9), 0, 1)[..., None] * 0.88
    rgb = PAPER * (1 - t) + INK * t
    return np.concatenate([rgb, np.maximum(al, t[..., 0] * al)[..., None]], axis=2)


entries = {}
for sheet, items in SHEETS.items():
    got = {n: pixels(os.path.join(SRC, n + ".png"))[::-1] for n in items}
    order = sorted(got, key=lambda n: -got[n].shape[0])
    width, x, y, row, spots = 2048, 0, 0, 0, {}
    for n in order:
        h, w = got[n].shape[:2]
        if x + w > width:
            x, y, row = 0, y + row + 4, 0
        spots[n] = (x, y, w, h)
        x += w + 4
        row = max(row, h)
    page = np.zeros((y + row, width, 4), np.float32)
    lines = page.copy()
    for n, (px, py, w, h) in spots.items():
        page[py : py + h, px : px + w] = got[n]
        lines[py : py + h, px : px + w] = ink(got[n], 0.07 if sheet == "grain" else 0.045)
        entries[n] = (sheet, px, py, w, h, *items[n])
    save_pixels(page[::-1], os.path.join(DST, sheet + ".png"))
    save_pixels(lines[::-1], os.path.join(DST, sheet + "-ink.png"))
    print("SHEET", sheet, page.shape, flush=True)

with open(MAP, "w", encoding="utf8", newline="\n") as fh:
    fh.write("/** Written by scripts/film-models/post.py. Do not edit by hand. */\n")
    fh.write("export type Sheet = " + " | ".join(f"'{s}'" for s in SHEETS) + ";\n")
    fh.write("/** Sheet, then x, y, width and height in it, then left, right, top and bottom in film pixels. */\n")
    fh.write("export type Spot = readonly [Sheet, number, number, number, number, number, number, number, number];\n")
    fh.write("export const SPOTS = {\n")
    for n, e in entries.items():
        fh.write(f"  '{n}': ['{e[0]}', {', '.join(str(v) for v in e[1:])}],\n")
    fh.write("} as const satisfies Record<string, Spot>;\n")
    fh.write("export type PictureId = keyof typeof SPOTS;\n")
print("ALL DONE", flush=True)
