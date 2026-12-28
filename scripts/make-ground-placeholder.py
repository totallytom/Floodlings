# A grass tile that repeats edge to edge. Swap in final art under the same name.
import os, random, sys
from PIL import Image, ImageDraw

S = 256
path = os.path.join(os.path.dirname(__file__), '..', 'assets', 'village', 'ground_grass.png')
if os.path.exists(path) and '--force' not in sys.argv:
    sys.exit('exists; use --force to overwrite')
random.seed(4)
im = Image.new('RGB', (S, S), (141, 166, 86))
d = ImageDraw.Draw(im)
def wrapped(draw):
    for dx in (-S, 0, S):
        for dy in (-S, 0, S):
            draw(dx, dy)
for _ in range(14):  # soft patches
    x, y, r = random.randrange(S), random.randrange(S), random.randint(14, 30)
    wrapped(lambda dx, dy: d.ellipse((x - r + dx, y - r // 2 + dy, x + r + dx, y + r // 2 + dy), fill=(147, 172, 90)))
for _ in range(46):  # tufts
    x, y = random.randrange(S), random.randrange(S)
    wrapped(lambda dx, dy: [d.line((x + dx, y + dy, x + dx + o, y + dy - 7), fill=(112, 138, 66), width=2) for o in (-4, 0, 4)])
im.save(path, optimize=True)
