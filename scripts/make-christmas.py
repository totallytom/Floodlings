"""15 second vertical Christmas greeting for TikTok and YouTube Shorts.

    python scripts/make-christmas.py

Writes marketing/floodlings_christmas.mp4 (1080x1920, 30 fps). Needs ffmpeg.
The music is "We Wish You a Merry Christmas" (public domain), synthesized here.
"""
import array
import importlib.util
import math
import os
import random
import subprocess
import tempfile
import wave

from PIL import Image, ImageDraw

here = os.path.dirname(os.path.abspath(__file__))


def load(name, file):
    spec = importlib.util.spec_from_file_location(name, os.path.join(here, file))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


tt = load('tiktok', 'make-tiktok.py')  # board, tile and caption drawing
art = tt.art
ROOT, W, H = tt.ROOT, tt.W, tt.H
OUT = os.path.join(ROOT, 'marketing', 'floodlings_christmas.mp4')
FPS, LENGTH = 30, 15.0
GAME_START, END_START = 3.2, 9.6
RED, GOLD, GREEN = '#D7263D', '#FFD60A', '#2EC45A'
PANEL = (27, 14, 51, 225)

# fraction of the sprite height where the top of each head sits
HEAD = {'penguin': 0.14, 'panda': 0.23, 'tiger': 0.25, 'lion': 0.23, 'flaming': 0.16,
        'peacock': 0.18, 'zebra': 0.18, 'polarbear': 0.22, 'redpanda': 0.22, 'seal': 0.18,
        'koala': 0.21, 'hamster': 0.22, 'owl': 0.24}


def santa_hat(size):
    """A hat `size` pixels wide, drawn large and scaled down for smooth edges."""
    img = Image.new('RGBA', (400, 300), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    cone = [(75, 235), (110, 120), (185, 45), (275, 40), (345, 120), (355, 190),
            (300, 130), (255, 130), (325, 235)]
    d.polygon(cone, fill=RED)
    d.line(cone + [cone[0]], fill='#1B0E33', width=12, joint='curve')
    d.rounded_rectangle((55, 205, 345, 280), 37, fill='white', outline='#1B0E33', width=12)
    d.ellipse((312, 155, 392, 235), fill='white', outline='#1B0E33', width=12)
    return img.resize((size, size * 3 // 4), Image.LANCZOS)


def hatted(name, size, ratio=0.62):
    """The animal wearing a hat, on a canvas with headroom above the sprite."""
    pad = size // 3
    img = Image.new('RGBA', (size, size + pad), (0, 0, 0, 0))
    img.alpha_composite(art.animal(name, size), (0, pad))
    hat = santa_hat(int(size * ratio))
    y = pad + int(size * HEAD[name]) - int(hat.height * 0.74)
    img.alpha_composite(hat, ((size - hat.width) // 2, max(0, y)))
    return img


# game tiles with hats on
for name in tt.NAMES:
    tile = Image.new('RGBA', (tt.SIZE, tt.SIZE), (0, 0, 0, 0))
    art.box(tile, (0, 0, tt.SIZE - 1, tt.SIZE - 1), 26, art.COLORS[name])
    inner = hatted(name, tt.SIZE - 24)
    tile.alpha_composite(inner.resize((tt.SIZE - 24, tt.SIZE - 4), Image.LANCZOS), (12, 1))
    tt.SPRITES[name] = tile

tt.FIRST, tt.SEGMENTS = tt.build_moves([3.8, 4.7, 5.6, 6.5, 7.4])
tt.WATER = [(0, 3.0), (GAME_START, 3.4), (6.0, 5.4), (7.2, 6.4), (8.0, 6.6), (8.9, 2.0),
            (LENGTH, 2.0)]

NIGHT_BG = Image.alpha_composite(art.background('arctic', (W, H)),
                                 Image.new('RGBA', (W, H), (10, 14, 60, 110)))
END_BG = Image.alpha_composite(art.background('arctic', (W, H)),
                               Image.new('RGBA', (W, H), (8, 10, 45, 185)))

rnd = random.Random(12)
FLAKES = [(rnd.random() * W, rnd.random() * H, rnd.uniform(3, 9), rnd.uniform(90, 220),
           rnd.random() * 6.3) for _ in range(130)]


def snow(img, t):
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for x, y, r, speed, phase in FLAKES:
        px = (x + 30 * math.sin(t * 1.3 + phase)) % W
        py = (y + t * speed) % H
        d.ellipse((px - r, py - r, px + r, py + r), fill=(255, 255, 255, int(90 + r * 17)))
    img.alpha_composite(layer)


CREW = {name: hatted(name, size) for name, size in
        (('penguin', 300), ('panda', 340), ('tiger', 330))}


def intro_frame(t):
    img = NIGHT_BG.copy()
    surface = 1560 - 230 * min(1, t / GAME_START)
    bob = 18 * math.sin(t * 3.5)
    floe = surface + bob
    for name, x in (('penguin', 60), ('tiger', 710), ('panda', 370)):
        s = CREW[name]
        img.alpha_composite(s, (x, int(floe - s.height + 50 + 8 * math.sin(t * 5 + x))))
    art.box(img, (70, int(floe), W - 70, int(floe + 110)), 55, '#EAF8FF', '#8FD0F5', 9)
    art.water(img, surface + 70, 190)
    snow(img, t)
    art.box(img, (40, 300, W - 40, 620), 70, PANEL)
    tt.caption(img, "IT'S CHRISTMAS!", '#FFFFFF', 400, 140, tt.pop_in(t, 0.15) if t > 0.15 else 1.0)
    if t >= 1.5:
        tt.caption(img, 'but the water is rising...', '#7FD0FF', 530, 92, tt.pop_in(t, 1.5))
    return img


def game_frame(t):
    img = NIGHT_BG.copy()
    tt.draw_board(img, t)
    snow(img, t)
    art.box(img, (40, 165, W - 40, 370), 60, PANEL)
    if t < 8.0:
        tt.caption(img, 'MATCH TO SAVE CHRISTMAS!', GOLD, 265, 100, tt.pop_in(t, GAME_START))
    else:
        tt.caption(img, 'CHRISTMAS SAVED!', '#5CFF8A', 265, 120, tt.pop_in(t, 8.0))
    for s in tt.SEGMENTS:
        if s[2] == 'pop' and s[3][2] > 1 and s[0] <= t < s[0] + 0.6:
            tt.caption(img, 'MERRY!' if s[3][2] == 2 else 'JOLLY!', '#FFFFFF', 760, 150,
                       tt.pop_in(t, s[0]))
    return img


# tree of animals: (centre x, top y) of each tile
TILE = 160
TREE_NAMES = ['tiger', 'panda', 'penguin', 'lion', 'flaming', 'redpanda', 'seal', 'koala',
              'hamster', 'polarbear']
TREE = []
for row in range(4):
    for i in range(row + 1):
        TREE.append((W // 2 + (i - row / 2) * (TILE + 14), 640 + row * (TILE + 14)))


def tree_tile(name):
    img = Image.new('RGBA', (TILE, TILE), (0, 0, 0, 0))
    art.box(img, (0, 0, TILE - 1, TILE - 1), 40, '#1F8A4C', '#8CF0AE', 6)
    inner = hatted(name, TILE - 34)
    img.alpha_composite(inner.resize((TILE - 34, TILE - 8), Image.LANCZOS), (17, 2))
    return img


TREE_TILES = [tree_tile(n) for n in TREE_NAMES]


def star(img, cx, cy, r):
    points = []
    for i in range(10):
        a = -math.pi / 2 + i * math.pi / 5
        k = r if i % 2 == 0 else r * 0.45
        points.append((cx + k * math.cos(a), cy + k * math.sin(a)))
    ImageDraw.Draw(img).polygon(points, fill=GOLD, outline='white', width=6)


def end_frame(t):
    img = END_BG.copy()
    k = t - END_START
    snow(img, t)
    ImageDraw.Draw(img).rectangle((W // 2 - 55, 1320, W // 2 + 55, 1370), fill='#7A4A22')
    for i, ((x, y), tile) in enumerate(zip(TREE, TREE_TILES)):
        drop = min(1, max(0, (k - i * 0.09) / 0.3))
        if not drop:
            continue
        img.alpha_composite(tile, (int(x - TILE / 2), int(y - (1 - drop) ** 2 * 260)))
    if k > 1.1:
        star(img, W // 2, 565, 74 * tt.pop_in(t, END_START + 1.1) + 4 * math.sin(k * 7))
        # twinkling baubles between the tiles
        d = ImageDraw.Draw(img)
        lights = [(x + dx, y + TILE - 4) for x, y in TREE for dx in (-86, 86)]
        for i, (x, y) in enumerate(lights):
            if (int(k * 4) + i) % 3:
                color = [RED, GOLD, '#4FC3FF'][i % 3]
                d.ellipse((x - 14, y - 14, x + 14, y + 14), fill=color, outline='white', width=3)
    tt.caption(img, 'MERRY', '#FFFFFF', 225, 190, tt.pop_in(t, END_START))
    tt.caption(img, 'CHRISTMAS!', GOLD, 405, 190, tt.pop_in(t, END_START + 0.2))
    if k > 1.6:
        tt.caption(img, 'from FLOODLINGS', '#FFFFFF', 1425, 96, tt.pop_in(t, END_START + 1.6))
    if k > 2.3:
        art.box(img, (290, 1495, 790, 1600), 57, GREEN, 'white', 7)
        tt.caption(img, 'PLAY FREE', '#FFFFFF', 1546, 72, tt.pop_in(t, END_START + 2.3))
    return img


def frame(t):
    if t < GAME_START:
        return intro_frame(t)
    return game_frame(t) if t < END_START else end_frame(t)


def music(path):
    """Music box melody, soft bass and sleigh bells."""
    rate, beat, first = 44100, 0.48, 0.15
    mix = array.array('f', [0.0]) * int(rate * LENGTH)

    def tone(start, midi, length, volume, partials):
        freq = 440 * 2 ** ((midi - 69) / 12)
        begin = int(start * rate)
        for i in range(min(int(length * rate), len(mix) - begin)):
            s = i / rate
            env = min(1, s / 0.004) * math.exp(-3.2 * s / length)
            v = sum(a * math.sin(2 * math.pi * freq * m * s) for m, a in partials)
            mix[begin + i] += volume * env * v

    noise = random.Random(3)

    def bells(start, volume):
        begin = int(start * rate)
        for i in range(min(int(0.11 * rate), len(mix) - begin)):
            s = i / rate
            ring = math.sin(2 * math.pi * 5200 * s) + math.sin(2 * math.pi * 6900 * s)
            mix[begin + i] += volume * math.exp(-38 * s) * (0.6 * noise.uniform(-1, 1) + 0.4 * ring)

    # (MIDI note, beats)
    melody = [(62, 1),
              (67, 1), (67, .5), (69, .5), (67, .5), (66, .5), (64, 1), (64, 1), (64, 1),
              (69, 1), (69, .5), (71, .5), (69, .5), (67, .5), (66, 1), (62, 1), (62, 1),
              (71, 1), (71, .5), (72, .5), (71, .5), (69, .5), (67, 1), (64, 1), (62, .5), (62, .5),
              (64, 1), (69, 1), (66, 1), (67, 4)]
    at = 0.0
    for midi, beats in melody:
        tone(first + at * beat, midi + 12, max(0.55, beats * beat * 1.5), 0.26,
             [(1, 1.0), (2, 0.35), (3, 0.12), (4.2, 0.08)])
        at += beats
    for bar, root in enumerate([43, 48, 45, 50, 47, 48, 50, 43]):
        start = first + (1 + bar * 3) * beat
        tone(start, root, beat * 3, 0.2, [(1, 1.0), (2, 0.3)])
        for k in (1, 2):
            for note in (root + 19, root + 24):
                tone(start + k * beat, note, beat, 0.045, [(1, 1.0), (2, 0.2)])
    n = 0
    while first + n * beat / 2 < LENGTH - 0.3:
        bells(first + n * beat / 2, 0.075 if n % 2 == 0 else 0.035)
        n += 1

    peak = max(abs(v) for v in mix)
    pcm = array.array('h', (int(v / peak * 26000) for v in mix))
    with wave.open(path, 'wb') as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(rate)
        out.writeframes(pcm.tobytes())


def main():
    audio = os.path.join(ROOT, 'assets', 'audio')
    sounds = os.path.join(ROOT, 'assets', 'sounds')
    with tempfile.TemporaryDirectory() as tmp:
        song = os.path.join(tmp, 'song.wav')
        music(song)
        cues = [(os.path.join(audio, 'match.mp3') if s[3][2] == 1 else os.path.join(sounds, 'combo.mp3'),
                 s[0], 0.5) for s in tt.SEGMENTS if s[2] == 'pop' and s[0] < END_START]
        cues += [(os.path.join(audio, 'water_drain.mp3'), 8.0, 0.8),
                 (os.path.join(sounds, 'clear.mp3'), 8.05, 0.7)]

        cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24',
               '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-i', song]
        for f, _, _ in cues:
            cmd += ['-i', f]
        graph = [f'[1:a]afade=t=out:st={LENGTH - 0.8}:d=0.8[m]']
        for i, (_, start, vol) in enumerate(cues):
            graph.append(f'[{i + 2}:a]adelay={int(start * 1000)}:all=1,volume={vol}[s{i}]')
        mix = '[m]' + ''.join(f'[s{i}]' for i in range(len(cues)))
        graph.append(f'{mix}amix=inputs={len(cues) + 1}:duration=first:normalize=0,alimiter=limit=0.84:level=false[a]')
        cmd += ['-filter_complex', ';'.join(graph), '-map', '0:v', '-map', '[a]',
                '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p',
                '-c:a', 'aac', '-b:a', '160k', '-ar', '44100', '-t', str(LENGTH),
                '-movflags', '+faststart', OUT]

        proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
        for i in range(int(LENGTH * FPS)):
            proc.stdin.write(frame(i / FPS).convert('RGB').tobytes())
        proc.stdin.close()
        if proc.wait():
            raise SystemExit('ffmpeg failed')
    print('wrote', os.path.relpath(OUT, ROOT))


if __name__ == '__main__':
    main()
