# Turns your original pictures into game-sized ones.
#
#   python scripts/prepare-art.py house_1 bench villager_1
#
# Reads art-source/village/<name>.png, takes the image generator's sparkle out of
# the bottom right corner of a 1024px original, shrinks it to the size the game
# uses and writes assets/village/<name>.png. Only the names given are touched.
import sys
from PIL import Image

SRC, OUT = 'art-source/village', 'assets/village'
X0, Y0, N = 872, 872, 64  # the box holding the sparkle
# Originals that are empty around the sparkle, used to measure it.
CLEAR = ['plot_empty', 'bakery_1', 'bakery_3', 'dock_1', 'tree', 'lantern', 'icon_leaf', 'flowers', 'icon_coin']


def load(name):
    return Image.open(f'{SRC}/{name}.png').convert('RGBA')


def size_of(name):
    return 512 if name.split('_')[0] in ('bakery', 'teahouse', 'dock', 'plot', 'house', 'city', 'library', 'store') else 256


def measure():
    px = [list(load(c).crop((X0, Y0, X0 + N, Y0 + N)).getdata()) for c in CLEAR]
    mid = len(CLEAR) // 2
    mask = [sorted(p[i][3] for p in px)[mid] / 255 for i in range(N * N)]
    tint = [tuple(sorted(p[i][k] for p in px)[mid] for k in range(3)) for i in range(N * N)]
    return mask, tint


def unblend(im, mask, tint):
    im = im.copy()
    p = im.load()
    for j in range(N):
        for i in range(N):
            s = mask[j * N + i]
            if s <= 0.004:
                continue
            r, g, b, a = p[X0 + i, Y0 + j]
            ao = a / 255
            a0 = max(0.0, (ao - s) / (1 - s))
            if a0 < 0.03:
                p[X0 + i, Y0 + j] = (0, 0, 0, 0)
                continue
            c = [max(0, min(255, round((v * ao - t * s) / (a0 * (1 - s))))) for v, t in zip((r, g, b), tint[j * N + i])]
            p[X0 + i, Y0 + j] = (*c, round(a0 * 255))
    return im


def main(names):
    mask, tint = measure()
    for name in names:
        im = load(name)
        if im.size == (1024, 1024):
            im = unblend(im, mask, tint)
        else:
            print(f'{name}: not 1024 x 1024, so any sparkle is left in')
        ground = name.startswith('ground_') or name == 'water_tile'
        if not ground and im.getextrema()[3][0] == 255:
            print(f'{name}: has no transparent background, so it will show as a square')
        side = size_of(name)
        out = (im.convert('RGB') if ground else im).resize((side, side), Image.LANCZOS)
        out.save(f'{OUT}/{name}.png', optimize=True)
        print(f'{name}: written at {side}px')


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit('name the pictures, for example: python scripts/prepare-art.py house_1 bench')
    main(sys.argv[1:])
