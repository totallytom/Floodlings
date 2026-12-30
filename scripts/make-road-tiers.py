# Draws the two upgraded road sets (path2_*, path3_*) from the dirt ones, so
# their shapes and corners match exactly. Run from the repo root.
from PIL import Image

W, H = 164, 84
S = 4  # drawn this much larger, then shrunk, for smooth edges

TIERS = {
    # stones: the fill; gap: between them; edge: the kerb; glint: one stone in five
    2: dict(stones=[(196, 190, 178), (182, 176, 166), (208, 202, 188)], gap=(140, 132, 120), edge=(104, 98, 90), per=4),
    3: dict(stones=[(201, 108, 74), (186, 94, 64), (212, 124, 86)], gap=(244, 222, 170), edge=(226, 170, 52), per=6),
}


def colour(tier, x, y):
    # Position along the two road directions; one square is 1 by 1, so the
    # pattern carries on into the next square.
    dx, dy = (x - W * S / 2) / (W * S), (y - H * S / 2) / (H * S)
    u, v = dx + dy + 4, dx - dy + 4
    n = tier['per']
    row = int(v * n // 1)
    along = u * n / (2 if n == 6 else 1) + (0.5 if row % 2 else 0)
    in_u, in_v = along % 1, (v * n) % 1
    gap = 0.07 if n == 6 else 0.1
    if in_u < gap or in_v < gap * 1.4:
        return tier['gap']
    # The same stone is the same shade in every square.
    column = int(along // 1) % (n // 2 if n == 6 else n)
    return tier['stones'][(column * 5 + (row % n) * 3) % 3]


for number, tier in TIERS.items():
    for mask in range(16):
        base = Image.open(f'assets/village/path_{mask}.png').convert('RGBA').resize((W * S, H * S), Image.BICUBIC)
        src, out = base.load(), Image.new('RGBA', base.size)
        dst = out.load()
        for y in range(H * S):
            for x in range(W * S):
                r, g, b, a = src[x, y]
                if a:
                    dst[x, y] = (tier['edge'] if r < 183 else colour(tier, x, y)) + (a,)
        out.resize((W, H), Image.LANCZOS).save(f'assets/village/path{number}_{mask}.png')
print('done')
