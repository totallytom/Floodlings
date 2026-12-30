# Draws assets/village/village_bg_moonshroom.png (1080x1920), the "Moonshroom
# Hollow" background. Drawn at twice the size and scaled down for smooth edges.
import math, random
from PIL import Image, ImageDraw, ImageFilter, ImageChops

W, H, K = 1080, 1920, 2
random.seed(7)
INK = (60, 45, 74)
GRASS, TUFT, LIGHT = (185, 163, 227), (143, 118, 196), (204, 186, 240)
RED, RED_DARK, CREAM = (228, 73, 91), (184, 48, 74), (255, 241, 222)
YELLOW, YELLOW_DARK = (255, 215, 94), (233, 166, 56)
WATER, WATER_DARK, FOAM = (158, 216, 245), (112, 184, 232), (232, 250, 255)
CRYSTAL, CRYSTAL_DARK, SAND = (191, 233, 242), (139, 194, 222), (232, 201, 214)

img = Image.new('RGB', (W * K, H * K), GRASS)
d = ImageDraw.Draw(img)

def P(pts): return [(x * K, y * K) for x, y in pts]
def box(x0, y0, x1, y1): return [x0 * K, y0 * K, x1 * K, y1 * K]
def oval(x, y, rx, ry, fill, line=0, dr=None):
    (dr or d).ellipse(box(x - rx, y - ry, x + rx, y + ry), fill=fill, outline=INK if line else None, width=int(line * K))
def poly(pts, fill, line=0):
    d.polygon(P(pts), fill=fill)
    if line:
        d.line(P(pts + pts[:2]), fill=INK, width=int(line * K), joint='curve')
def stroke(pts, color, width):
    d.line(P(pts), fill=color, width=int(width * K), joint='curve')
    for x, y in (pts[0], pts[-1]): oval(x, y, width / 2, width / 2, color)

def soft(x, y, rx, ry, color, alpha, blur):
    """A blurred blot, on the backdrop or on a see-through piece."""
    global img, d
    mask = Image.new('L', img.size, 0)
    ImageDraw.Draw(mask).ellipse(box(x - rx, y - ry, x + rx, y + ry), fill=alpha)
    if blur:
        mask = mask.filter(ImageFilter.GaussianBlur(blur * K))
    if img.mode == 'RGBA':
        layer = Image.new('RGBA', img.size, color + (0,))
        layer.putalpha(mask)
        img = Image.alpha_composite(img, layer)
    else:
        img = Image.composite(Image.new('RGB', img.size, color), img, mask)
    d = ImageDraw.Draw(img)

def glow(x, y, r, color, alpha):
    if img.mode == 'RGBA':
        r = r * 0.45  # a piece has no room for a wide halo
    soft(x, y, r, r, color, alpha, r * 0.45)

# Ground: soft patches, then tufts.
for _ in range(70):
    glow(random.uniform(0, W), random.uniform(200, 1600), random.uniform(60, 190),
         random.choice([LIGHT, (170, 147, 216)]), 120)
def tuft(x, y, s=1.0):
    for dx, h in ((-9, 12), (0, 19), (9, 13)):
        stroke([(x + dx * s * 0.45, y), (x + dx * s, y - h * s)], TUFT, 4 * s)
for _ in range(430):
    tuft(random.uniform(10, W - 10), random.uniform(250, 1620), random.uniform(0.6, 1.0))

# Sky, with a ringed planet and two moons, over a far ridge.
top, bottom = (43, 34, 82), (132, 104, 182)
for y in range(0, 250):
    t = y / 250
    d.rectangle(box(0, y, W, y + 1), fill=tuple(int(a + (b - a) * t) for a, b in zip(top, bottom)))
for _ in range(90):
    r = random.choice([1.5, 2, 2.5, 4])
    oval(random.uniform(0, W), random.uniform(5, 190), r, r, (255, 247, 220))
def ring(a0, a1):
    cx, cy = 800, 105
    pts = []
    for a in range(a0, a1 + 1, 4):
        x, y = 128 * math.cos(math.radians(a)), 30 * math.sin(math.radians(a))
        c, s = math.cos(-0.28), math.sin(-0.28)
        pts.append((cx + x * c - y * s, cy + x * s + y * c))
    stroke(pts, INK, 20); stroke(pts, (255, 222, 160), 11)
glow(800, 105, 130, (255, 200, 190), 110)
ring(180, 360)
oval(800, 105, 68, 68, (244, 158, 150), 5)
for dx, dy, rx, ry in ((-18, -26, 30, 12), (14, 14, 38, 10), (-22, 34, 18, 8)):
    oval(800 + dx, 105 + dy, rx, ry, (232, 132, 140))
ring(0, 180)
for x, y, r in ((190, 80, 40), (300, 145, 20)):
    glow(x, y, r * 2, (230, 225, 255), 130)
    oval(x, y, r, r, (233, 230, 255), 4)
    oval(x - r * 0.3, y - r * 0.2, r * 0.24, r * 0.2, (199, 192, 232))
    oval(x + r * 0.3, y + r * 0.35, r * 0.17, r * 0.15, (199, 192, 232))
ridge = [(x, 215 + 26 * math.sin(x / 97) + 14 * math.sin(x / 41)) for x in range(-20, W + 40, 20)]
poly(ridge + [(W + 40, 300), (-20, 300)], (158, 132, 208), 4)
near = [(x, 262 + 18 * math.sin(x / 71 + 2)) for x in range(-20, W + 40, 20)]
poly(near + [(W + 40, 320), (-20, 320)], GRASS, 0)
stroke(near, INK, 4)

def shadow(x, y, rx, ry):
    soft(x, y, rx, ry, (96, 74, 150), 90, 0)

def mushroom(x, y, s):
    shadow(x + 10 * s, y + 2 * s, 70 * s, 20 * s)
    stem = [(x - 24 * s, y - 100 * s), (x - 27 * s, y - 45 * s), (x - 38 * s, y - 6 * s), (x - 18 * s, y + 6 * s),
            (x + 20 * s, y + 6 * s), (x + 38 * s, y - 6 * s), (x + 26 * s, y - 45 * s), (x + 24 * s, y - 100 * s)]
    poly(stem, CREAM, 5)
    stroke([(x + 13 * s, y - 80 * s), (x + 18 * s, y - 15 * s)], (232, 208, 190), 9 * s)
    cy, rx, ry = y - 100 * s, 92 * s, 82 * s
    oval(x, cy, rx * 0.96, 20 * s, (240, 214, 196), 5)
    cap = [(x + rx * math.cos(math.radians(a)), cy + ry * math.sin(math.radians(a))) for a in range(180, 361, 6)]
    cap += [(x + rx * 0.6, cy + 9 * s), (x, cy + 13 * s), (x - rx * 0.6, cy + 9 * s)]
    poly(cap, RED, 6)
    stroke([(x + rx * 0.82 * math.cos(math.radians(a)), cy + ry * 0.82 * math.sin(math.radians(a))) for a in range(322, 356, 5)], RED_DARK, 10 * s)
    for dx, dy, r in ((-48, -30, 15), (-8, -58, 18), (38, -38, 13), (8, -16, 10), (-72, -6, 8), (64, -8, 9)):
        oval(x + dx * s, cy + dy * s, r * s, r * s * 0.8, CREAM)

def bulbs(x, y, s):
    glow(x, y - 35 * s, 75 * s, (255, 232, 150), 120)
    shadow(x, y + 2, 40 * s, 10 * s)
    for dx, h, r in ((-28, 40, 14), (30, 52, 16), (2, 78, 20)):
        pts = [(x + dx * s * t * t, y - h * s * t) for t in (0, .25, .5, .75, 1)]
        stroke(pts, INK, 11 * s); stroke(pts, YELLOW_DARK, 5 * s)
        oval(x + dx * s, y - h * s, r * s, r * s * 1.1, YELLOW, 4)
        oval(x + dx * s - r * s * .3, y - h * s - r * s * .35, r * s * .28, r * s * .28, (255, 246, 200))
    for side in (-1, 1):
        poly([(x, y), (x + side * 26 * s, y - 24 * s), (x + side * 46 * s, y - 14 * s), (x + side * 24 * s, y + 3 * s)], YELLOW_DARK, 3.5)

def frond(x, y, s, side):
    pts = [(x, y)]
    a, px, py = -90.0, x, y
    for i in range(34):
        a += side * (2 + i * 0.55)
        step = (6.4 - i * 0.12) * s
        px, py = px + step * math.cos(math.radians(a)), py + step * math.sin(math.radians(a))
        pts.append((px, py))
    stroke(pts, INK, 17 * s); stroke(pts, YELLOW, 9 * s)

def crystal(x, y, s):
    glow(x, y - 25 * s, 60 * s, FOAM, 110)
    shadow(x, y + 2, 46 * s, 11 * s)
    for dx, h, w, lean in ((-24, 46, 15, -12), (24, 38, 13, 14), (0, 74, 20, 2)):
        bx = x + dx * s
        tip = (bx + lean * s, y - h * s)
        l = [(bx - w * s, y), (bx - w * s + lean * s * .6, y - h * s * .68)]
        r = [(bx + w * s + lean * s * .6, y - h * s * .68), (bx + w * s, y)]
        poly(l + [tip] + r, CRYSTAL, 4)
        poly([(bx + 2 * s, y - 2), tip] + r, CRYSTAL_DARK, 3)

# River along the bottom.
def bank(x): return 1668 + 46 * math.sin(x / 190 + 0.6) + 12 * math.sin(x / 67)
def shore(x): return 1868 + 34 * math.sin(x / 210 + 1.5)
xs = list(range(-30, W + 60, 15))
for grow, fill, line in ((26, SAND, 5), (0, WATER, 5)):
    poly([(x, bank(x) - grow) for x in xs] + [(x, shore(x) + grow) for x in xs[::-1]], fill, line)
glow(540, 1775, 90, FOAM, 90)
for gx in range(120, 1000, 240):
    glow(gx, bank(gx) + 100, 80, FOAM, 100)
stroke([(x, bank(x) + 22) for x in xs], WATER_DARK, 15)
for _ in range(34):
    x = random.uniform(0, W - 90); f = random.uniform(.25, .85)
    n = random.uniform(30, 90)
    stroke([(x + i, bank(x + i) + (shore(x + i) - bank(x + i)) * f + 7 * math.sin(i / n * math.pi)) for i in range(0, int(n), 6)], FOAM, 5)
for _ in range(60):
    x = random.uniform(0, W)
    oval(x, random.uniform(bank(x) + 30, shore(x) - 20), 3, 3, (255, 255, 255))

# Plants: a frame round the sides, leaving the middle open for the village.
things = [('m', 70, 420, 1.25), ('m', 235, 345, .8), ('m', 405, 315, .55), ('m', 690, 325, .62), ('m', 880, 355, .9),
          ('m', 1030, 450, 1.3), ('b', 185, 455, .95), ('b', 810, 420, .8), ('f', 320, 375, .8), ('c', 560, 320, .7),
          ('m', 25, 700, .85), ('f', 100, 790, 1.0), ('c', 75, 900, .9), ('m', 40, 1130, 1.15), ('b', 110, 1210, .9),
          ('m', 1050, 760, .95), ('b', 985, 865, 1.0), ('f', 1000, 1040, .9), ('m', 1055, 1290, 1.05), ('c', 990, 1370, 1.0),
          ('b', 75, 1440, 1.0), ('m', 50, 1590, .95), ('f', 175, 1605, .9), ('c', 300, 1580, .65), ('b', 930, 1565, 1.05),
          ('m', 1035, 1640, .8), ('b', 700, 1612, .6), ('c', 120, 1915, 1.1), ('b', 330, 1925, .8), ('m', 1010, 1930, .9),
          ('b', 840, 1918, .9), ('c', 620, 1905, .65)]
for kind, x, y, s in sorted(things, key=lambda t: t[2]):
    if kind == 'm':
        mushroom(x, y, s)
        if s > .8: mushroom(x + (70 if x < W / 2 else -70) * s, y + 22, s * .32)
    elif kind == 'b': bulbs(x, y, s)
    elif kind == 'c': crystal(x, y, s)
    else:
        frond(x, y, s, 1); frond(x - 16, y + 4, s * .8, -1)

# Floating spores.
for _ in range(55):
    x, y = random.uniform(20, W - 20), random.uniform(300, 1620)
    r = random.uniform(2.5, 5)
    glow(x, y, r * 3.5, (255, 250, 215), 150)
    oval(x, y, r, r, (255, 250, 225))

img.resize((W, H), Image.LANCZOS).save('assets/village/village_bg_moonshroom.png', optimize=True)


# ---- The pieces the village map is built from (assets/village/moon_*.png) ----

def canvas(w, h, fill=(0, 0, 0, 0)):
    global img, d
    img = Image.new('RGBA', (w * K, h * K), fill)
    d = ImageDraw.Draw(img)

def save(name, w, h):
    img.resize((w, h), Image.LANCZOS).save(f'assets/village/moon_{name}.png', optimize=True)

random.seed(11)
# Edge plants: each stands on a foot nine tenths of the way down its square.
canvas(256, 256); mushroom(128, 230, 1.15); save('mushroom', 256, 256)
canvas(128, 128); bulbs(64, 114, 1.0); save('bulbs', 128, 128)
canvas(128, 128); crystal(64, 114, 1.1); save('crystal', 128, 128)
canvas(176, 176); frond(100, 156, 1.15, 1); frond(78, 158, .95, -1); save('frond', 176, 176)

# The sky along the top of the map, as wide as the biggest town.
SW, SH = 2300, 170
canvas(SW, SH)
for y in range(0, 135):
    t = y / 135
    d.rectangle(box(0, y, SW, y + 1), fill=tuple(int(a + (b - a) * t) for a, b in zip(top, bottom)) + (255,))
for _ in range(220):
    r = random.choice([1.5, 2, 2.5, 3.5])
    oval(random.uniform(0, SW), random.uniform(4, 100), r, r, (255, 247, 220))
def planet(cx, cy, k):
    def band(a0, a1):
        pts = []
        for a in range(a0, a1 + 1, 4):
            x, y = 128 * k * math.cos(math.radians(a)), 30 * k * math.sin(math.radians(a))
            c, s = math.cos(-0.28), math.sin(-0.28)
            pts.append((cx + x * c - y * s, cy + x * s + y * c))
        stroke(pts, INK, 20 * k); stroke(pts, (255, 222, 160), 11 * k)
    band(180, 360)
    oval(cx, cy, 68 * k, 68 * k, (244, 158, 150), 5 * k)
    for dx, dy, rx, ry in ((-18, -26, 30, 12), (14, 14, 38, 10), (-22, 34, 18, 8)):
        oval(cx + dx * k, cy + dy * k, rx * k, ry * k, (232, 132, 140))
    band(0, 180)
def moon(x, y, r):
    oval(x, y, r, r, (233, 230, 255), 4)
    oval(x - r * .3, y - r * .2, r * .24, r * .2, (199, 192, 232))
    oval(x + r * .3, y + r * .35, r * .17, r * .15, (199, 192, 232))
planet(1180, 62, .78); planet(2120, 48, .45)
moon(270, 50, 32); moon(350, 88, 16); moon(1740, 56, 24)
ridge = [(x, 112 + 17 * math.sin(x / 97) + 9 * math.sin(x / 41)) for x in range(-20, SW + 40, 20)]
poly(ridge + [(SW + 40, SH), (-20, SH)], (158, 132, 208), 4)
near = [(x, 148 + 11 * math.sin(x / 71 + 2)) for x in range(-20, SW + 40, 20)]
poly(near + [(SW + 40, SH + 20), (-20, SH + 20)], GRASS)
stroke(near, INK, 4)
save('sky', SW, SH)

# River water, repeating sideways.
TW, TH = 256, 152
canvas(TW, TH, WATER + (255,))
d.rectangle(box(0, 0, TW, 16), fill=WATER_DARK)
for x, y, n in ((24, 46, 62), (150, 80, 80), (58, 112, 52), (188, 128, 40), (116, 34, 34)):
    stroke([(x + i, y + 6 * math.sin(i / n * math.pi)) for i in range(0, n + 1, 4)], FOAM, 5)
for x, y in ((12, 90), (100, 70), (220, 40), (140, 135), (236, 108)):
    oval(x, y, 3, 3, (255, 255, 255))
save('water', TW, TH)

# The first road: the dirt tiles turned to pink moon sand, shapes unchanged.
for mask in range(16):
    base = Image.open(f'assets/village/path_{mask}.png').convert('RGBA')
    px = base.load()
    for y in range(base.height):
        for x in range(base.width):
            r, g, b, a = px[x, y]
            if a:
                k = min(1.1, (0.3 * r + 0.59 * g + 0.11 * b) / 180)
                c = INK if r < 150 else tuple(min(255, int(v * k)) for v in SAND)
                px[x, y] = c + (a,)
    base.save(f'assets/village/moon_path_{mask}.png', optimize=True)
