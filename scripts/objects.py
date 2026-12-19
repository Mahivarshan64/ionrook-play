"""Prepare object images for the site.

Masters (any size, transparent PNG) live in art/objects/ and are not shipped.
A big PNG dropped straight into public/objects/ is treated as a new master:
it is moved to art/objects/ first.

For each object this writes:
  public/objects/<name>.webp   trimmed, max 512px (rook 768px)
  public/objects/<name>.png    same, fallback
  src/objects/shapes.json      size + a low-vertex convex hull traced from alpha

Run: npm run objects   (needs Python 3 + Pillow)
"""

import json
import shutil
import sys
from collections import deque
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "art" / "objects"
OUT = ROOT / "public" / "objects"
SHAPES = ROOT / "src" / "objects" / "shapes.json"

NAMES = [
    "rook", "bowling-ball", "feather", "apple", "rubber-duck", "balloon",
    "elastic-band", "horseshoe-magnet", "paperclip", "paint-tube", "broken-mug",
    "rubber-stamp", "planet", "moon", "paper-plane", "bubble-wrap-roll",
    "slime-jar", "sand-timer", "cookie", "cookie-bitten", "popup-stack",
    "loading-wheel", "red-button", "red-button-pressed",
]
MAX = {"rook": 768}
GRID = 256          # mask resolution for component analysis
KEEP = 0.015        # keep alpha islands at least this share of the largest one
MAX_VERTS = 10


def components(mask, n):
    """4-connected islands of a flat bool list (n x n). Returns list of index lists."""
    seen = bytearray(n * n)
    out = []
    for start in range(n * n):
        if not mask[start] or seen[start]:
            continue
        seen[start] = 1
        q = deque([start])
        comp = []
        while q:
            i = q.popleft()
            comp.append(i)
            x, y = i % n, i // n
            for j in (i - 1 if x else -1, i + 1 if x < n - 1 else -1, i - n if y else -1, i + n if y < n - 1 else -1):
                if j >= 0 and mask[j] and not seen[j]:
                    seen[j] = 1
                    q.append(j)
        out.append(comp)
    return out


def clean_alpha(im):
    """Zero alpha outside the object's own islands (drops stray marks and haze)."""
    a = im.getchannel("A")
    small = a.resize((GRID, GRID), Image.BOX)
    mask = [v > 40 for v in small.getdata()]
    comps = components(mask, GRID)
    if not comps:
        return im
    big = max(len(c) for c in comps)
    keep = bytearray(GRID * GRID)
    for c in comps:
        if len(c) >= big * KEEP:
            for i in c:
                keep[i] = 255
    k = Image.frombytes("L", (GRID, GRID), bytes(keep))
    # dilate two cells so soft edges survive
    from PIL import ImageFilter
    k = k.filter(ImageFilter.MaxFilter(5)).resize(im.size, Image.NEAREST)
    from PIL import ImageChops
    im.putalpha(ImageChops.multiply(a, k))
    return im


def hull(points):
    pts = sorted(set(points))
    if len(pts) < 3:
        return pts
    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lower, upper = [], []
    for p in pts:
        while len(lower) >= 2 and cross(lower[-2], lower[-1], p) <= 0:
            lower.pop()
        lower.append(p)
    for p in reversed(pts):
        while len(upper) >= 2 and cross(upper[-2], upper[-1], p) <= 0:
            upper.pop()
        upper.append(p)
    return lower[:-1] + upper[:-1]


def simplify(poly, n):
    """Visvalingam: drop the vertex that adds the least area until n remain."""
    poly = list(poly)
    def area(a, b, c):
        return abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2
    while len(poly) > n:
        m = len(poly)
        i = min(range(m), key=lambda k: area(poly[k - 1], poly[k], poly[(k + 1) % m]))
        poly.pop(i)
    return poly


def trace(im):
    a = im.getchannel("A")
    w, h = im.size
    s = 160 / max(w, h)
    sw, sh = max(2, round(w * s)), max(2, round(h * s))
    small = a.resize((sw, sh), Image.BOX)
    px = small.load()
    edge = []
    for y in range(sh):
        row = [x for x in range(sw) if px[x, y] > 96]
        if row:
            edge += [(row[0], y), (row[-1] + 1, y), (row[0], y + 1), (row[-1] + 1, y + 1)]
    poly = simplify(hull(edge), MAX_VERTS)
    return [[round(x / sw, 4), round(y / sh, 4)] for x, y in poly]


def process(name):
    src = ART / f"{name}.png"
    dropped = OUT / f"{name}.png"
    if dropped.exists():
        with Image.open(dropped) as probe:
            is_master = max(probe.size) > MAX.get(name, 512)
        if is_master:
            ART.mkdir(parents=True, exist_ok=True)
            shutil.move(str(dropped), str(src))
            print(f"  moved master {name}.png to art/objects/")
    if not src.exists():
        return None
    im = Image.open(src).convert("RGBA")
    im = clean_alpha(im)
    bbox = im.getchannel("A").point(lambda v: 255 if v > 10 else 0).getbbox()
    if not bbox:
        return None
    pad = 4
    bbox = (max(0, bbox[0] - pad), max(0, bbox[1] - pad), min(im.width, bbox[2] + pad), min(im.height, bbox[3] + pad))
    im = im.crop(bbox)
    m = MAX.get(name, 512)
    scale = min(1, m / max(im.size))
    im = im.resize((max(1, round(im.width * scale)), max(1, round(im.height * scale))), Image.LANCZOS)
    OUT.mkdir(parents=True, exist_ok=True)
    im.save(OUT / f"{name}.webp", "WEBP", quality=80, method=6)
    im.save(OUT / f"{name}.png", "PNG", optimize=True)
    return {"w": im.width, "h": im.height, "hull": trace(im)}


def main():
    shapes = {}
    missing = []
    for name in NAMES:
        r = process(name)
        if r:
            shapes[name] = r
            kb = (OUT / f"{name}.webp").stat().st_size // 1024
            print(f"{name:20s} {r['w']}x{r['h']}  {len(r['hull'])} verts  webp {kb} KB")
        else:
            missing.append(name)
    SHAPES.parent.mkdir(parents=True, exist_ok=True)
    SHAPES.write_text(json.dumps(shapes, separators=(",", ":")) + "\n")
    if missing:
        print("missing (placeholders will show):", ", ".join(missing))
    return 0


if __name__ == "__main__":
    sys.exit(main())
