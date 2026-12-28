"""Google Play art for Floodlings, drawn from the game's own assets.

    python scripts/make-store-art.py

Writes store-listing/google-play/: a 1024x500 feature graphic and five
1080x1920 phone screenshots.
"""
import os
import random
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'store-listing', 'google-play')
FONT = os.path.join(ROOT, 'node_modules/@expo-google-fonts/patrick-hand/400Regular/PatrickHand_400Regular.ttf')
EMOJI = 'C:/Windows/Fonts/seguiemj.ttf'
W, H = 1080, 1920

COLORS = {
    'tiger': '#94fcee', 'panda': '#808486', 'flaming': '#FF375F', 'peacock': '#d19aff',
    'zebra': '#FFD60A', 'chameleon': '#00C7BE', 'lion': '#FF9F0A', 'penguin': '#0A84FF',
    'pig': '#FF8FB1', 'giraffe': '#D4A373', 'koala': '#A8E05F', 'owl': '#5E5CE6',
    'bear': '#A0522D', 'duck': '#34C759', 'seal': '#64D2FF', 'redpanda': '#C0392B',
    'hamster': '#FFB37A', 'sloth': '#8E9A5B', 'raccoon': '#3E5C76', 'dog': '#F7E1B5',
    'polarbear': '#B9E6FF', 'capybara': '#E76F51',
}
NIGHT = '#1B0E33'


def font(size):
    return ImageFont.truetype(FONT, size)


def asset(path):
    return Image.open(os.path.join(ROOT, 'assets', path)).convert('RGBA')


def animal(name, size):
    return asset(f'img/zoo/{name}.png').resize((size, size), Image.LANCZOS)


def text(img, xy, s, size, fill='white', stroke=0, stroke_fill=NIGHT, anchor='mm'):
    ImageDraw.Draw(img).text(xy, s, font=font(size), fill=fill, anchor=anchor,
                             stroke_width=stroke, stroke_fill=stroke_fill)


def emoji(img, xy, s, size):
    ImageDraw.Draw(img).text(xy, s, font=ImageFont.truetype(EMOJI, size), anchor='mm', embedded_color=True)


def box(img, rect, radius, fill, outline=None, width=0):
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    ImageDraw.Draw(layer).rounded_rectangle(rect, radius, fill=fill, outline=outline, width=width)
    img.alpha_composite(layer)


def background(name, size):
    """Cover `size` with a map painting, cropped from its middle."""
    bg = asset(f'map/{name}.webp')
    scale = max(size[0] / bg.width, size[1] / bg.height)
    bg = bg.resize((round(bg.width * scale), round(bg.height * scale)), Image.LANCZOS)
    x, y = (bg.width - size[0]) // 2, (bg.height - size[1]) // 2
    return bg.crop((x, y, x + size[0], y + size[1]))


def water(img, top, alpha=170):
    """Translucent water with a wavy surface from `top` to the bottom."""
    import math
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    surface = [(x, top + 14 * math.sin(x / 55)) for x in range(0, img.width + 10, 10)]
    d.polygon(surface + [(img.width, img.height), (0, img.height)], fill=(30, 130, 235, alpha))
    d.line(surface, fill=(200, 235, 255, 235), width=10)
    rnd = random.Random(7)
    for _ in range(28):
        x, y, r = rnd.randrange(img.width), rnd.randrange(int(top) + 30, max(int(top) + 31, img.height)), rnd.randrange(5, 16)
        d.ellipse((x - r, y - r, x + r, y + r), outline=(220, 245, 255, 150), width=3)
    img.alpha_composite(layer)


def headline(img, title, sub):
    box(img, (0, -40, W, 330), 40, NIGHT)
    size = 108
    while font(size).getlength(title) > W - 80:
        size -= 4
    text(img, (W // 2, 130), title, size, '#FFD60A')
    size = 54
    while font(size).getlength(sub) > W - 80:
        size -= 2
    text(img, (W // 2, 245), sub, size)


def tile(img, x, y, size, name, badge=None, glow=False):
    if glow:
        box(img, (x - 8, y - 8, x + size + 8, y + size + 8), 34, '#FFFFFF')
    box(img, (x, y, x + size, y + size), 28, COLORS[name])
    pad = size // 12
    img.alpha_composite(animal(name, size - 2 * pad), (x + pad, y + pad))
    if badge:
        box(img, (x + size - 54, y + size - 54, x + size + 4, y + size + 4), 29, 'white')
        emoji(img, (x + size - 25, y + size - 25), badge, 36)


def board(img, top, flooded, seed, specials):
    names = ['tiger', 'panda', 'flaming', 'peacock', 'zebra']
    rnd = random.Random(seed)
    grid = []
    for r in range(9):
        row = []
        for c in range(7):
            options = [n for n in names
                       if not (c > 1 and row[c - 1] == n and row[c - 2] == n)
                       and not (r > 1 and grid[r - 1][c] == n and grid[r - 2][c] == n)]
            row.append(rnd.choice(options))
        grid.append(row)
    size, gap = 130, 10
    left = (W - 7 * size - 6 * gap) // 2
    box(img, (left - 22, top - 22, W - left + 22, top + 9 * (size + gap) + 12), 40, (27, 14, 51, 235))
    for r in range(9):
        for c in range(7):
            name, badge = grid[r][c], None
            if (r, c) in specials:
                name, badge = specials[(r, c)]
            tile(img, left + c * (size + gap), top + r * (size + gap), size, name, badge, glow=badge is not None)
    surface = top + (9 - flooded) * (size + gap)
    layer = img.crop((left - 22, 0, W - left + 22, top + 9 * (size + gap) + 12))
    water(layer, surface, 150)
    img.paste(layer, (left - 22, 0))


def stat_bar(img, y, left_text, right_text):
    box(img, (60, y, W - 60, y + 100), 36, (30, 110, 220, 240))
    text(img, (100, y + 48), left_text, 58, anchor='lm')
    text(img, (W - 100, y + 48), right_text, 58, anchor='rm')


def save(img, name):
    img.convert('RGB').save(os.path.join(OUT, name), optimize=True)
    print('wrote store-listing/google-play/' + name)


def feature_graphic():
    img = background('jungle', (1024, 500))
    water(img, 360, 205)
    text(img, (512, 112), 'FLOODLINGS', 156, '#FFFFFF', stroke=11)
    box(img, (232, 200, 792, 262), 31, (27, 14, 51, 225))
    text(img, (512, 229), 'Match fast. Save the animals!', 42, '#FFD60A')
    crew = [('penguin', 150, 70, 300), ('panda', 180, 235, 292), ('tiger', 230, 397, 265),
            ('lion', 180, 610, 292), ('capybara', 150, 804, 305)]
    for name, size, x, y in crew:
        img.alpha_composite(animal(name, size), (x, y))
    water(img, 440, 130)
    save(img, 'feature-graphic-1024x500.png')


def shot_flood():
    img = background('meadow', (W, H))
    headline(img, 'BEAT THE FLOOD!', 'Match before the water reaches the top')
    stat_bar(img, 370, 'LEVEL 12', '5,420')
    board(img, 520, 3.4, 3, {(2, 3): ('lion', '⚡'), (4, 1): ('penguin', '❄️')})
    save(img, 'screenshot-1-flood.png')


def shot_powers():
    img = Image.new('RGBA', (W, H), NIGHT)
    headline(img, 'ANIMAL POWERS', 'Match 4 to unleash them')
    cards = [('lion', '⚡', 'Row Roar', 'Clears the whole row'),
             ('penguin', '❄️', 'Deep Freeze', 'Stops the water rising'),
             ('capybara', '🫧', 'Life Float', 'Saves you from the flood once'),
             ('panda', '💥', 'Blast', 'Clears everything around it')]
    for i, (name, badge, title, desc) in enumerate(cards):
        y = 390 + i * 372
        box(img, (50, y, W - 50, y + 336), 48, '#2C1A4D', COLORS[name], 8)
        tile(img, 100, y + 58, 220, name)
        box(img, (268, y + 228, 358, y + 318), 45, 'white')
        emoji(img, (313, y + 273), badge, 54)
        text(img, (400, y + 125), title, 82, anchor='lm')
        text(img, (400, y + 220), desc, 44, '#E4DAFA', anchor='lm')
    save(img, 'screenshot-2-powers.png')


def shot_worlds():
    img = Image.new('RGBA', (W, H), NIGHT)
    worlds = [('jungle', 'JUNGLE'), ('savanna', 'SAVANNA'), ('arctic', 'ARCTIC'), ('meadow', 'MEADOW')]
    band = (H - 330) // 4
    for i, (key, label) in enumerate(worlds):
        img.alpha_composite(background(key, (W, band)), (0, 330 + i * band))
    path = [(540, 1810), (720, 1640), (500, 1470), (330, 1270), (570, 1090), (750, 880),
            (520, 700), (340, 520), (560, 410)]
    ImageDraw.Draw(img).line(path, fill='white', width=16, joint='curve')
    for i, (x, y) in enumerate(path):
        current = i == 4
        r = 76 if current else 60
        fill = '#B855F0' if current else ('#3CC85A' if i < 4 else '#D9D4E6')
        box(img, (x - r, y - r, x + r, y + r), r, fill, 'white', 9)
        if i <= 4:
            text(img, (x, y - 4), str(17 + i), 70 if current else 58)
        else:
            emoji(img, (x, y), '🔒', 50)
    for i, (_, label) in enumerate(worlds):
        y = 330 + i * band + 80
        box(img, (40, y - 40, 300, y + 40), 22, '#8A5A2B', '#5C3A18', 6)
        text(img, (170, y - 3), label, 50, '#FFF1D0')
    for name, x, y in [('penguin', 720, 1060), ('lion', 90, 860), ('tiger', 820, 1500), ('flaming', 110, 1700)]:
        img.alpha_composite(animal(name, 170), (x, y))
    headline(img, 'EXPLORE WILD WORLDS', 'Meadow, Arctic, Savanna and Jungle')
    save(img, 'screenshot-3-worlds.png')


def shot_zoo():
    img = Image.new('RGBA', (W, H), NIGHT)
    headline(img, 'RESCUE 22 ANIMALS', 'Fill your own zoo as you play')
    box(img, (40, 370, W - 40, H - 40), 60, '#2C1A4D')
    names = list(COLORS)
    for i, name in enumerate(names[:20]):
        x, y = 80 + (i % 4) * 240, 420 + (i // 4) * 262
        tile(img, x, y, 200, name)
    text(img, (W // 2, 1790), '...and more to discover!', 64, '#FFD60A')
    save(img, 'screenshot-4-zoo.png')


def shot_endless():
    img = background('arctic', (W, H))
    headline(img, 'ENDLESS FLOOD', 'It only gets faster. How long can you last?')
    stat_bar(img, 370, 'TIME 2:47', 'SPEED 9')
    board(img, 520, 5.3, 11, {(1, 5): ('capybara', '🫧')})
    box(img, (230, 760, 850, 940), 50, (10, 70, 170, 245), 'white', 7)
    text(img, (540, 820), 'WAVE INCOMING!', 78)
    text(img, (540, 897), 'Make a big match to block it', 40, '#BFE0FF')
    save(img, 'screenshot-5-endless.png')


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    feature_graphic()
    shot_flood()
    shot_powers()
    shot_worlds()
    shot_zoo()
    shot_endless()
