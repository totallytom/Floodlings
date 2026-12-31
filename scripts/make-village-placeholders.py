"""Draws the placeholder village art into assets/village/.

Replace any PNG with final art under the same name and nothing else changes.
Existing files are never overwritten unless you pass --force, so re-running
this can't wipe art you've swapped in.

    python scripts/make-village-placeholders.py
"""
import math
import os
import sys

from PIL import Image, ImageDraw, ImageFont

OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'village')
FORCE = '--force' in sys.argv
INK = (60, 45, 40, 255)


def label(draw, w, h, text):
    size = max(11, min(w // 9, 34))
    font = ImageFont.load_default(size=size)
    box = draw.textbbox((0, 0), text, font=font)
    tw, th = box[2] - box[0], box[3] - box[1]
    x, y = (w - tw) / 2, h - th - size * 0.8
    draw.rounded_rectangle((x - 6, y - 3, x + tw + 6, y + th + 9), 6, fill=(255, 255, 255, 225))
    draw.text((x, y), text, font=font, fill=INK)


def save(name, image):
    path = os.path.join(OUT, name + '.png')
    if os.path.exists(path) and not FORCE:
        print('kept   ', name)
        return
    image.save(path, optimize=True)
    print('wrote  ', name)


def canvas(w, h, fill=(0, 0, 0, 0)):
    image = Image.new('RGBA', (w, h), fill)
    return image, ImageDraw.Draw(image)


def background():
    w, h = 750, 1334
    image, d = canvas(w, h, (188, 224, 245, 255))
    d.ellipse((-200, 260, 520, 800), fill=(166, 208, 141, 255))
    d.ellipse((280, 300, 980, 820), fill=(150, 196, 128, 255))
    d.rectangle((0, 480, w, h), fill=(176, 213, 142, 255))
    label(d, w, 260, 'village_bg')
    save('village_bg', image)


def water():
    image, d = canvas(128, 128, (90, 180, 214, 255))
    for y in (24, 88):
        for x in (-32, 32, 96):
            d.arc((x, y, x + 32, y + 18), 200, 340, fill=(220, 245, 255, 255), width=4)
    font = ImageFont.load_default(size=14)
    d.text((24, 56), 'water_tile', font=font, fill=(20, 70, 100, 255))
    save('water_tile', image)


def plot():
    image, d = canvas(300, 300)
    d.ellipse((20, 180, 280, 270), fill=(170, 130, 95, 255))
    for x in (60, 228):
        d.rectangle((x, 130, x + 12, 215), fill=(130, 95, 70, 255))
    d.rectangle((50, 130, 250, 158), fill=(205, 170, 125, 255))
    label(d, 300, 300, 'plot_empty')
    save('plot_empty', image)


def shop(name, level, wall, roof):
    """Levels 1, 3 and 5 get a taller building with more windows."""
    image, d = canvas(300, 300)
    half = {1: 70, 3: 95, 5: 115}[level]
    top = {1: 150, 3: 115, 5: 80}[level]
    d.rectangle((150 - half, top, 150 + half, 255), fill=wall, outline=INK, width=4)
    d.polygon([(150 - half - 18, top), (150, top - 58), (150 + half + 18, top)], fill=roof, outline=INK)
    d.rectangle((134, 205, 166, 255), fill=INK)
    for i in range(level):
        x = 150 - half + 16 + (i % 3) * (half - 30)
        y = top + 16 + (i // 3) * 44
        d.rectangle((x, y, x + 28, y + 28), fill=(255, 235, 150, 255), outline=INK, width=3)
    # Chimney, where the smoke effect will start from.
    d.rectangle((150 + half - 34, top - 52, 150 + half - 12, top - 12), fill=(150, 90, 75, 255), outline=INK, width=3)
    label(d, 300, 300, name)
    save(name, image)


def floodling(name, color, hat):
    image, d = canvas(200, 200)
    d.ellipse((35, 45, 165, 170), fill=color, outline=INK, width=4)
    for x in (72, 112):
        d.ellipse((x, 88, x + 14, 104), fill=INK)
    d.arc((80, 100, 120, 130), 20, 160, fill=INK, width=4)
    d.pieslice((58, 20, 142, 82), 180, 360, fill=hat, outline=INK, width=4)
    label(d, 200, 200, name)
    save(name, image)


def icon(name, color, points=None):
    image, d = canvas(96, 96)
    if points:
        d.polygon(points, fill=color, outline=INK)
    else:
        d.ellipse((6, 6, 90, 90), fill=color, outline=INK, width=5)
        d.ellipse((26, 26, 70, 70), outline=INK, width=4)
    save(name, image)  # too small for a readable label


def tree():
    image, d = canvas(200, 260)
    d.rectangle((86, 150, 114, 225), fill=(130, 95, 70, 255))
    for box in ((30, 70, 130, 170), (80, 70, 180, 170), (50, 15, 150, 120)):
        d.ellipse(box, fill=(95, 165, 100, 255))
    label(d, 200, 260, 'tree')
    save('tree', image)


def lantern():
    image, d = canvas(100, 160)
    d.rectangle((44, 60, 56, 128), fill=INK)
    d.rounded_rectangle((24, 14, 76, 72), 12, fill=(255, 205, 90, 255), outline=INK, width=4)
    label(d, 100, 160, 'lantern')
    save('lantern', image)


def flowers():
    image, d = canvas(160, 100)
    for x, color in ((14, (240, 120, 150, 255)), (62, (255, 200, 70, 255)), (110, (180, 140, 230, 255))):
        d.line((x + 18, 34, x + 18, 68), fill=(80, 140, 80, 255), width=5)
        d.ellipse((x, 8, x + 36, 44), fill=color, outline=INK, width=2)
    label(d, 160, 100, 'flowers')
    save('flowers', image)


def milestones():
    """The four milestone rewards."""
    wood, stone, gold, red = (130, 95, 70, 255), (185, 190, 196, 255), (255, 205, 80, 255), (200, 70, 60, 255)
    image, d = canvas(256, 256)
    for x in (52, 192):
        d.rectangle((x, 60, x + 12, 232), fill=wood, outline=INK, width=4)
    d.polygon([(64, 70), (192, 70), (192, 150), (128, 180), (64, 150)], fill=red, outline=INK, width=4)
    d.ellipse((104, 92, 152, 140), fill=gold, outline=INK, width=4)
    save('banner', image)

    image, d = canvas(256, 256)
    for x in (62, 182):
        d.rectangle((x, 70, x + 12, 170), fill=wood, outline=INK, width=4)
    d.polygon([(40, 78), (128, 22), (216, 78)], fill=red, outline=INK, width=4)
    d.rounded_rectangle((48, 160, 208, 232), 16, fill=stone, outline=INK, width=4)
    d.ellipse((58, 146, 198, 182), fill=(90, 180, 214, 255), outline=INK, width=4)
    save('well', image)

    image, d = canvas(256, 256)
    d.rectangle((92, 70, 164, 236), fill=stone, outline=INK, width=4)
    d.polygon([(76, 74), (128, 16), (180, 74)], fill=red, outline=INK, width=4)
    d.ellipse((100, 90, 156, 146), fill=(255, 250, 235, 255), outline=INK, width=4)
    d.line((128, 118, 128, 98), fill=INK, width=5)
    d.line((128, 118, 144, 118), fill=INK, width=5)
    save('clock', image)

    image, d = canvas(256, 256)
    d.rounded_rectangle((40, 196, 216, 236), 8, fill=stone, outline=INK, width=4)
    d.rectangle((72, 160, 184, 196), fill=stone, outline=INK, width=4)
    d.polygon([(106, 160), (116, 76), (140, 76), (150, 160)], fill=(215, 218, 224, 255), outline=INK, width=4)
    star = [(128, 14), (140, 44), (172, 46), (147, 66), (156, 98), (128, 80), (100, 98), (109, 66), (84, 46), (116, 44)]
    d.polygon(star, fill=gold, outline=INK, width=4)
    save('monument', image)


def requests():
    """What town request tickets bring."""
    wood, stone, red, green, blue = (130, 95, 70, 255), (185, 190, 196, 255), (200, 70, 60, 255), (110, 165, 90, 255), (90, 180, 214, 255)
    image, d = canvas(256, 256)
    d.polygon([(96, 232), (112, 96), (144, 96), (160, 232)], fill=(240, 228, 205, 255), outline=INK, width=4)
    d.polygon([(100, 100), (128, 60), (156, 100)], fill=red, outline=INK, width=4)
    for end in ((44, 20), (212, 20), (44, 188), (212, 188)):
        d.line((128, 104, *end), fill=wood, width=14)
    d.ellipse((116, 92, 140, 116), fill=INK)
    save('windmill', image)

    image, d = canvas(256, 256)
    for x in (52, 196):
        d.line((x, 40, x, 236), fill=wood, width=14)
    d.line((40, 46, 216, 46), fill=wood, width=14)
    for x in (100, 156):
        d.line((x, 50, x, 176), fill=INK, width=5)
    d.rounded_rectangle((86, 172, 170, 194), 6, fill=red, outline=INK, width=4)
    save('swing', image)

    image, d = canvas(256, 256)
    d.arc((48, 30, 208, 210), 180, 360, fill=green, width=28)
    for x in (48, 180):
        d.rectangle((x, 116, x + 28, 232), fill=green, outline=INK, width=4)
    for x, y in ((66, 80), (112, 44), (164, 52), (190, 100), (56, 150), (196, 180)):
        d.ellipse((x - 10, y - 10, x + 10, y + 10), fill=(240, 120, 150, 255), outline=INK, width=2)
    save('arch', image)

    image, d = canvas(256, 256)
    d.ellipse((20, 110, 236, 222), fill=stone, outline=INK, width=4)
    d.ellipse((40, 122, 216, 208), fill=blue, outline=INK, width=4)
    d.chord((86, 142, 136, 176), 30, 340, fill=green, outline=INK, width=3)
    d.ellipse((150, 170, 180, 188), fill=green, outline=INK, width=3)
    save('pond', image)


def winter():
    """The Winter pack's four decorations."""
    white, blue = (245, 250, 255, 255), (200, 228, 245, 255)
    image, d = canvas(256, 256)
    d.ellipse((60, 130, 196, 240), fill=white, outline=INK, width=4)
    d.ellipse((84, 60, 172, 146), fill=white, outline=INK, width=4)
    d.rectangle((96, 22, 160, 66), fill=INK)
    for x in (112, 138):
        d.ellipse((x, 88, x + 9, 97), fill=INK)
    d.polygon([(126, 104), (166, 112), (126, 118)], fill=(240, 140, 50, 255), outline=INK)
    d.rectangle((90, 138, 166, 154), fill=(210, 80, 80, 255), outline=INK, width=3)
    save('snowman', image)

    image, d = canvas(256, 256)
    d.rectangle((114, 190, 142, 240), fill=(130, 95, 70, 255), outline=INK, width=4)
    for top, half, bottom in ((88, 92, 200), (52, 72, 146), (16, 52, 94)):
        d.polygon([(128 - half, bottom), (128, top), (128 + half, bottom)], fill=(80, 140, 105, 255), outline=INK, width=4)
        d.polygon([(128 - half // 3, top + (bottom - top) // 3), (128, top), (128 + half // 3, top + (bottom - top) // 3)], fill=white)
    save('snowpine', image)

    image, d = canvas(256, 256)
    d.rounded_rectangle((40, 120, 200, 160), 10, fill=(205, 70, 70, 255), outline=INK, width=4)
    for x in (66, 160):
        d.line((x, 160, x, 196), fill=INK, width=8)
    d.line((30, 198, 196, 198), fill=(130, 95, 70, 255), width=10)
    d.arc((170, 142, 230, 200), 270, 90, fill=(130, 95, 70, 255), width=10)
    save('sled', image)

    image, d = canvas(256, 256)
    d.chord((24, 62, 232, 270), 180, 360, fill=white, outline=INK, width=4)
    for y in (100, 134):
        d.line((52, y, 204, y), fill=blue, width=5)
    d.chord((94, 118, 162, 214), 180, 360, fill=(90, 120, 150, 255), outline=INK, width=4)
    save('igloo', image)


def path_tile(mask):
    """One square of path, shaped by which neighbours it joins.

    Bits of `mask`: 1 up-left, 2 up-right, 4 down-right, 8 down-left. A side
    with no neighbour gets a darker kerb, and where two such sides meet the
    corner is rounded, so streets end, turn and join neatly.
    """
    ss = 3
    w, h = 164 * ss, 84 * ss
    dirt, kerb = (214, 180, 132, 255), (176, 138, 94, 255)
    image = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    px = image.load()
    left, up, right, down = (not mask & bit for bit in (1, 2, 4, 8))  # open sides
    radius, edge, bleed = 0.45, 0.11, 0.03
    for y in range(h):
        for x in range(w):
            nx = (x / ss - 82) / 80
            ny = (y / ss - 2) / 40
            u, v = (ny + nx) / 2, (ny - nx) / 2
            # Distance inside each open side; joined sides run past the edge.
            sides = [u if left else 9, v if up else 9, 1 - u if right else 9, 1 - v if down else 9]
            if (u < (0 if left else -bleed) or v < (0 if up else -bleed)
                    or u > 1 + (0 if right else bleed) or v > 1 + (0 if down else bleed)):
                continue
            depth = min(sides)
            for a, b in ((0, 1), (1, 2), (2, 3), (3, 0)):
                if sides[a] < radius and sides[b] < radius:
                    depth = min(depth, radius - math.hypot(radius - sides[a], radius - sides[b]))
            if depth < 0:
                continue
            px[x, y] = kerb if depth < edge else dirt
    d = ImageDraw.Draw(image)
    for x, y, r in ((70, 34, 4), (100, 46, 3), (80, 54, 3)):
        d.ellipse(((x - r) * ss, (y - r) * ss, (x + r) * ss, (y + r) * ss), fill=(190, 154, 108, 255))
    save('path_%d' % mask, image.resize((164, 84), Image.LANCZOS))


def baked(item):
    """The Bakery's six items, as simple shapes."""
    image, d = canvas(256, 256)
    edge = (107, 62, 38, 255)
    if item == 'roll':
        d.ellipse((30, 60, 226, 210), fill=(214, 150, 82, 255), outline=edge, width=8)
        d.arc((70, 90, 186, 180), 30, 330, fill=edge, width=10)
        d.arc((102, 112, 154, 158), 200, 120, fill=edge, width=10)
    elif item == 'bun':
        d.pieslice((28, 56, 228, 256), 180, 360, fill=(240, 222, 180, 255), outline=edge, width=8)
        for x in (90, 128, 166):
            d.line((x, 84, x, 128), fill=(120, 160, 80, 255), width=10)
    elif item == 'macaron':
        d.rounded_rectangle((36, 56, 220, 128), 40, fill=(240, 130, 150, 255), outline=edge, width=8)
        d.rounded_rectangle((36, 140, 220, 212), 40, fill=(240, 130, 150, 255), outline=edge, width=8)
        d.rectangle((48, 124, 208, 144), fill=(255, 240, 220, 255))
    elif item == 'tart':
        d.polygon([(28, 112), (228, 112), (196, 212), (60, 212)], fill=(214, 160, 90, 255), outline=edge)
        for x, y in ((72, 100), (112, 84), (152, 90), (188, 104), (128, 112)):
            d.ellipse((x - 24, y - 24, x + 24, y + 24), fill=(80, 90, 180, 255), outline=edge, width=5)
    elif item == 'cake':
        d.rectangle((48, 100, 208, 216), fill=(245, 222, 170, 255), outline=edge, width=8)
        d.ellipse((48, 70, 208, 130), fill=(130, 80, 50, 255), outline=edge, width=8)
        d.line((60, 172, 196, 150), fill=(130, 80, 50, 255), width=16)
    else:
        d.ellipse((32, 32, 224, 224), fill=(235, 190, 110, 255), outline=edge, width=8)
        for k, c in enumerate(((216, 74, 53), (242, 201, 60), (80, 160, 90), (70, 120, 200))):
            d.ellipse((60 + k * 14, 60 + k * 14, 196 - k * 14, 196 - k * 14), outline=c + (255,), width=12)
    save('item_' + item, image)


os.makedirs(OUT, exist_ok=True)
background()
water()
plot()
for level in (1, 3, 5):
    shop(f'bakery_{level}', level, (245, 205, 150, 255), (200, 100, 80, 255))
    shop(f'teahouse_{level}', level, (210, 232, 195, 255), (90, 135, 95, 255))
    shop(f'dock_{level}', level, (205, 180, 150, 255), (75, 120, 170, 255))
floodling('floodling_baker', (250, 190, 140, 255), (255, 255, 255, 255))
floodling('floodling_tea', (175, 220, 165, 255), (90, 135, 95, 255))
floodling('floodling_boat', (155, 200, 240, 255), (60, 85, 140, 255))
icon('icon_leaf', (110, 180, 90, 255), [(14, 82), (20, 36), (48, 14), (86, 10), (80, 52), (58, 76)])
icon('icon_coin', (255, 200, 60, 255))
icon('icon_waterdrop', (90, 175, 225, 255), [(48, 6), (78, 54), (74, 76), (48, 90), (22, 76), (18, 54)])
tree()
lantern()
flowers()
milestones()
requests()
winter()
for mask in range(16):
    path_tile(mask)
for item in ('roll', 'bun', 'macaron', 'tart', 'cake', 'cookie'):
    baked(item)


def account_badge():
    image, d = canvas(256, 256)
    edge = (107, 62, 38, 255)
    d.polygon([(128, 8), (232, 60), (232, 160), (128, 248), (24, 160), (24, 60)], fill=(255, 201, 51, 255), outline=edge)
    d.ellipse((60, 60, 196, 196), fill=(255, 248, 236, 255), outline=edge, width=10)
    save('account_badge', image)


account_badge()
