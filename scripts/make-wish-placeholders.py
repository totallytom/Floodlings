# Placeholder art for the villager wishes. Swap in final pictures under the same
# names. Existing files are kept unless run with --force.
import os, sys
from PIL import Image, ImageDraw, ImageEnhance

OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'village')
S, INK = 256, (60, 45, 40, 255)

def canvas():
    im = Image.new('RGBA', (S, S))
    return im, ImageDraw.Draw(im)

def save(name, im):
    path = os.path.join(OUT, name + '.png')
    if os.path.exists(path) and '--force' not in sys.argv:
        return
    im.save(path, optimize=True)
    print('wrote', name)

def item(kind, colour):
    im, d = canvas()
    box = lambda *xy, **kw: d.rounded_rectangle(xy, radius=10, outline=INK, width=7, fill=kw.get('fill', colour))
    if kind == 'bench':
        box(40, 100, 216, 136); box(32, 150, 224, 180); box(52, 180, 76, 224); box(180, 180, 204, 224)
    elif kind == 'mailbox':
        box(116, 130, 140, 232, fill=(150, 105, 70, 255)); box(66, 60, 190, 140); box(170, 34, 188, 90, fill=(214, 80, 70, 255))
    elif kind == 'fountain':
        d.ellipse((24, 164, 232, 232), fill=colour, outline=INK, width=7); box(112, 80, 144, 190, fill=(200, 196, 190, 255))
        d.ellipse((76, 50, 180, 100), fill=colour, outline=INK, width=7)
    else:  # picnic table
        box(30, 96, 226, 132); box(66, 132, 90, 216); box(166, 132, 190, 216); box(16, 168, 240, 192)
    return im

def tinted(name, hue):
    base = Image.open(os.path.join(OUT, name + '.png')).convert('RGBA')
    h, s, v = base.convert('RGB').convert('HSV').split()
    out = Image.merge('HSV', (h.point(lambda x: (x + hue) % 256), s, v)).convert('RGBA')
    out.putalpha(base.getchannel('A'))
    return out

# The lantern and flower bed borrow the decorations already drawn.
for name, src in (('lantern', 'lantern'), ('flowerbed', 'flowers')):
    save(f'{name}_a', Image.open(os.path.join(OUT, src + '.png')).convert('RGBA'))
    save(f'{name}_b', tinted(src, 130))
for kind in ('bench', 'mailbox', 'fountain', 'picnic'):
    save(f'{kind}_a', item(kind, (196, 140, 86, 255)))
    save(f'{kind}_b', item(kind, (110, 170, 190, 255)))

FACES = [(245, 170, 80), (160, 200, 120), (170, 160, 220), (240, 150, 160), (120, 190, 210), (220, 200, 110)]
for i, colour in enumerate(FACES):
    im, d = canvas()
    for x in (40, 160):
        d.ellipse((x, 20, x + 56, 90), fill=colour + (255,), outline=INK, width=8)
    d.ellipse((24, 44, 232, 236), fill=colour + (255,), outline=INK, width=9)
    for x in (82, 150):
        d.ellipse((x, 108, x + 24, 144), fill=INK)
    d.arc((96, 140, 160, 190), 20, 160, fill=INK, width=8)
    save(f'villager_{i + 1}', im)
