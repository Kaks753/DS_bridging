"""make_icons.py — generate PWA/app icons for the DS Bridging Bootcamp site.

Draws the bridge logo (two bars + deck line + cable curve + mini chart bars)
on a purple->cyan diagonal gradient, at every manifest size. Output:
public/assets/icons/*.png
"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "assets" / "icons"
OUT.mkdir(parents=True, exist_ok=True)

BRAND = (124, 92, 255)    # #7c5cff
BRAND2 = (77, 208, 225)   # #4dd0e1
INK = (255, 255, 255)     # logo shapes in white


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def gradient_bg(size):
    """Diagonal gradient rendered row by row (fast enough at these sizes)."""
    img = Image.new("RGB", (size, size))
    px = img.load()
    denom = 2.0 * (size - 1)
    for y in range(size):
        for x in range(size):
            px[x, y] = lerp(BRAND, BRAND2, (x + y) / denom)
    return img


def rounded_mask(size, radius_ratio):
    m = Image.new("L", (size, size), 0)
    d = ImageDraw.Draw(m)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * radius_ratio), fill=255)
    return m


def draw_logo(d, size, scale_shape=1.0):
    """Bridge logo from the 48x48 viewBox, scaled to `size`, centered."""
    s = size / 48.0 * scale_shape
    ox = (size - 48 * s) / 2.0
    oy = (size - 48 * s) / 2.0

    def P(x, y):
        return (ox + x * s, oy + y * s)

    w = max(2.0, 3.2 * s)          # bar / deck width
    lw = max(2.0, 2.2 * s)         # cable width
    sw = max(1.5, 1.4 * s)         # chart-bars width

    # two vertical bars (rounded via circles at ends + rect)
    for (bx, by, bh) in ((9, 12, 26), (35.8, 7, 31)):
        x0, y0 = P(bx, by)
        x1, y1 = P(bx + 3.2, by + bh)
        d.rounded_rectangle([x0, y0, x1, y1], radius=1.4 * s, fill=INK)
    # deck line
    d.line([P(4, 34), P(44, 27)], fill=INK, width=int(round(w)), joint="curve")
    # cable curve (cubic bezier approximated)
    p0, p1, p2, p3 = P(10.6, 13), P(18, 26), P(30, 22), P(37.4, 8.5)
    pts = []
    n = 40
    for i in range(n + 1):
        t = i / n
        mt = 1 - t
        x = mt**3 * p0[0] + 3 * mt**2 * t * p1[0] + 3 * mt * t**2 * p2[0] + t**3 * p3[0]
        y = mt**3 * p0[1] + 3 * mt**2 * t * p1[1] + 3 * mt * t**2 * p2[1] + t**3 * p3[1]
        pts.append((x, y))
    d.line(pts, fill=INK, width=int(round(lw)), joint="curve")
    # mini chart bars
    for (cx, cy0, cy1) in ((15, 20, 33), (20, 22, 32), (25, 22, 31), (30, 20, 30)):
        d.line([P(cx, cy0), P(cx, cy1)], fill=INK, width=int(round(sw)))


def make(size, maskable=False):
    if maskable:
        # full-bleed square, logo inside the 80% safe zone
        img = gradient_bg(size)
        d = ImageDraw.Draw(img)
        draw_logo(d, size, scale_shape=0.62)
    else:
        img = gradient_bg(size)
        mask = rounded_mask(size, 0.22)
        out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        out.paste(img, (0, 0), mask)
        d = ImageDraw.Draw(out)
        draw_logo(d, size)
        img = out
    return img


SIZES = [72, 96, 128, 144, 152, 180, 192, 384, 512]
for s in SIZES:
    make(s).save(OUT / f"icon-{s}.png")
    print(f"icon-{s}.png")
make(512, maskable=True).save(OUT / "icon-maskable-512.png")
print("icon-maskable-512.png")
print("done ->", OUT)