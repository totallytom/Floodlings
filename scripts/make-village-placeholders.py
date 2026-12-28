"""Draws the placeholder village art into assets/village/.

Replace any PNG with final art under the same name and nothing else changes.
Existing files are never overwritten unless you pass --force, so re-running
this can't wipe art you've swapped in.

    python scripts/make-village-placeholders.py
"""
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
