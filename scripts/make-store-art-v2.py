"""Second set of Google Play screenshots: bigger captions, one idea per picture.

    python scripts/make-store-art-v2.py

Writes five 1080x1920 images to store-listing/google-play-v2/. Reuses the
drawing helpers in make-store-art.py and leaves the first set untouched.
"""
import importlib.util
import os

from PIL import Image, ImageDraw

_spec = importlib.util.spec_from_file_location(
    'store_art', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'make-store-art.py'))
art = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(art)

W, H, NIGHT = art.W, art.H, art.NIGHT
OUT = os.path.join(art.ROOT, 'store-listing', 'google-play-v2')
YELLOW = '#FFD60A'

# Board geometry, matching art.board()
SIZE, GAP = 130, 10
LEFT = (W - 7 * SIZE - 6 * GAP) // 2
TOP = 520


def caption(img, line1, line2):
    """Two large lines, readable at thumbnail size."""
    art.box(img, (0, -40, W, 440), 50, NIGHT)
    for line, y, fill in ((line1, 135, 'white'), (line2, 305, YELLOW)):
        size = 170
        while art.font(size).getlength(line) > W - 90:
            size -= 4
        art.text(img, (W // 2, y), line, size, fill, stroke=3, stroke_fill=fill)


def pill(img, y, s, fill=(10, 70, 170, 245)):
    size = 70
    while art.font(size).getlength(s) > W - 200:
        size -= 2
    half = art.font(size).getlength(s) / 2 + 55
    art.box(img, (W / 2 - half, y, W / 2 + half, y + 128), 64, fill, 'white', 7)
    art.text(img, (W // 2, y + 60), s, size)


def cell(row, col):
    """Top-left corner of a board cell."""
    return LEFT + col * (SIZE + GAP), TOP + row * (SIZE + GAP)


def shot_swap():
    img = art.background('meadow', (W, H))
    # A tiger pair in row 1 with a third tiger one swipe below the gap.
    specials = {(1, 1): ('tiger', None), (1, 2): ('tiger', None), (1, 3): ('panda', None),
                (2, 3): ('tiger', None), (1, 0): ('zebra', None), (1, 4): ('peacock', None)}
    art.board(img, TOP, 4.2, 3, specials)
    for r, c, name in ((1, 1, 'tiger'), (1, 2, 'tiger'), (2, 3, 'tiger')):
        art.tile(img, *cell(r, c), SIZE, name, glow=True)
    x, y = cell(2, 3)
    cx = x + SIZE // 2
    d = ImageDraw.Draw(img)
    d.line((cx, y + 60, cx, y - 55), fill=NIGHT, width=40)
    d.polygon([(cx - 62, y - 40), (cx + 62, y - 40), (cx, y - 118)], fill=NIGHT)
    d.line((cx, y + 52, cx, y - 55), fill='white', width=20)
    d.polygon([(cx - 40, y - 50), (cx + 40, y - 50), (cx, y - 100)], fill='white')
    art.emoji(img, (cx + 45, y + 125), '👆', 130)
    caption(img, 'MATCH 3', 'BEAT THE FLOOD')
    save(img, '1-match-3.png')


def shot_danger():
    img = art.background('jungle', (W, H))
    art.board(img, TOP, 7.2, 11, {})
    caption(img, 'WATER IS RISING!', 'MATCH FAST')
    pill(img, 590, 'Fill the bucket to drain it')
    for name, x in (('tiger', 90), ('panda', 420), ('penguin', 750)):
        img.alpha_composite(art.animal(name, 240), (x, 790))
        art.emoji(img, (x + 220, 800), '💦', 90)
    save(img, '2-water-rising.png')


def shot_powers():
    img = Image.new('RGBA', (W, H), NIGHT)
    caption(img, 'MATCH 4', 'UNLEASH POWERS')
    cards = [('lion', '⚡', 'Clear a row'),
             ('penguin', '❄️', 'Freeze the water'),
             ('capybara', '🫧', 'Float to safety')]
    for i, (name, badge, label) in enumerate(cards):
        y = 490 + i * 465
        art.box(img, (50, y, W - 50, y + 420), 60, '#2C1A4D', art.COLORS[name], 12)
        art.tile(img, 105, y + 60, 300, name)
        art.box(img, (330, y + 285, 450, y + 405), 60, 'white')
        art.emoji(img, (390, y + 345), badge, 72)
        size = 92
        while art.font(size).getlength(label) > 500:
            size -= 4
        art.text(img, (735, y + 205), label, size, stroke=2, stroke_fill='white')
    save(img, '3-powers.png')


def shot_zoo():
    img = Image.new('RGBA', (W, H), NIGHT)
    caption(img, 'RESCUE THEM ALL', '22 CUTE ANIMALS')
    for i, name in enumerate(list(art.COLORS)[:18]):
        art.tile(img, 105 + (i % 3) * 332, 485 + (i // 3) * 236, 206, name)
    save(img, '4-animals.png')


def shot_relax():
    img = art.background('arctic', (W, H))
    caption(img, 'NO LIVES.', 'PLAY OFFLINE')
    modes = [('🌊', 'Levels', 'Beat the water'), ('🦁', 'Species Rescue', 'Save the animal in need'),
             ('⏱️', 'Endless Flood', 'How long can you last?'), ('🌿', 'Zen Mode', 'No water. Just relax.')]
    for i, (icon, title, sub) in enumerate(modes):
        y = 520 + i * 300
        art.box(img, (60, y, W - 60, y + 255), 55, (27, 14, 51, 240), 'white', 7)
        art.emoji(img, (200, y + 127), icon, 120)
        art.text(img, (330, y + 92), title, 90, YELLOW, anchor='lm')
        art.text(img, (330, y + 180), sub, 56, anchor='lm')
    img.alpha_composite(art.animal('panda', 200), (440, 1710))
    save(img, '5-modes.png')


def save(img, name):
    img.convert('RGB').save(os.path.join(OUT, name), optimize=True)
    print('wrote store-listing/google-play-v2/' + name)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    shot_swap()
    shot_danger()
    shot_powers()
    shot_zoo()
    shot_relax()
