# Builds the Floodlings icon set from the existing tiger art (assets/tiger-icon/icon.png).
import math
from PIL import Image, ImageDraw, ImageFilter
S = 1024
src = Image.open('assets/tiger-icon/icon.png').convert('RGB')
bgc = src.getpixel((8, 8))
# key the flat teal background out of the tiger
tiger = Image.new('RGBA', src.size)
sp, tp = src.load(), tiger.load()
for y in range(S):
    for x in range(S):
        r, g, b = sp[x, y]
        d = abs(r-bgc[0]) + abs(g-bgc[1]) + abs(b-bgc[2])
        tp[x, y] = (r, g, b, 0 if d < 30 else 255 if d > 70 else int((d-30)/40*255))
tiger = tiger.crop(tiger.getbbox())

def gradient(top, bot):
    g = Image.new('RGB', (S, S))
    d = ImageDraw.Draw(g)
    for y in range(S):
        t = y / S
        d.line([(0, y), (S, y)], fill=tuple(int(top[i]*(1-t)+bot[i]*t) for i in range(3)))
    return g

def waves(img, level, amp, color, phase, alpha):
    layer = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    pts = [(x, level + amp*math.sin(x/S*math.pi*4 + phase)) for x in range(0, S+8, 8)]
    d.polygon(pts + [(S, S), (0, S)], fill=color + (alpha,))
    img.alpha_composite(layer)

def scene(scale, ty, with_bg):
    base = (gradient((120, 214, 255), (24, 90, 190)) if with_bg else Image.new('RGB', (S, S))).convert('RGBA')
    if not with_bg: base = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    w = int(S*scale); h = int(tiger.height*w/tiger.width)
    t = tiger.resize((w, h), Image.LANCZOS)
    base.alpha_composite(t, ((S-w)//2, ty))
    lvl = ty + int(h*0.82)
    waves(base, lvl, 14, (60, 160, 255), 0.0, 170)
    waves(base, lvl+34, 16, (30, 110, 220), 1.6, 210)
    # foam highlight + bubbles
    dl = ImageDraw.Draw(base)
    for x in range(0, S, 6):
        y = lvl + 14*math.sin(x/S*math.pi*4)
        dl.ellipse([x-3, y-3, x+3, y+3], fill=(255, 255, 255, 200))
    for bx, by, br in [(210, lvl+120, 22), (820, lvl+90, 16), (700, lvl+170, 26), (330, lvl+190, 12)]:
        dl.ellipse([bx-br, by-br, bx+br, by+br], outline=(255, 255, 255, 190), width=5)
    return base

icon = scene(0.62, 150, True).convert('RGB')
icon.save('assets/flood-icon/icon.png')
icon.resize((512, 512), Image.LANCZOS).save('assets/flood-icon/play-store-icon-512.png')
# adaptive foreground: keep everything inside the central 66% safe zone
fg = scene(0.46, 230, False)
fg.save('assets/flood-icon/android-icon-foreground.png')
print('bg color', gradient((120, 214, 255), (24, 90, 190)).getpixel((512, 512)))
