"""15 second vertical promo clip, drawn and sounded from the game's own assets.

    python scripts/make-tiktok.py        # English
    python scripts/make-tiktok.py ko     # Korean

Writes marketing/floodlings_tiktok_15s.mp4 (1080x1920, 30 fps). Needs ffmpeg.
"""
import importlib.util
import math
import os
import random
import subprocess
import sys

from PIL import Image, ImageDraw

here = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('art', os.path.join(here, 'make-store-art.py'))
art = importlib.util.module_from_spec(spec)
spec.loader.exec_module(art)

ROOT, W, H = art.ROOT, art.W, art.H
LANG = sys.argv[1] if len(sys.argv) > 1 else 'en'
SUFFIX = '' if LANG == 'en' else '_' + LANG
OUT = os.path.join(ROOT, 'marketing', f'floodlings_tiktok_15s{SUFFIX}.mp4')

TEXT = {
    'en': {'hook': 'CAN YOU BEAT THE FLOOD?', 'fast': 'MATCH FAST!', 'rising': 'THE WATER IS RISING...',
           'panic': 'OH NO OH NO OH NO', 'bucket': 'BUCKET TIME!', 'great': 'GREAT!', 'amazing': 'AMAZING!',
           'wave': 'WAVE INCOMING!', 'saved': 'SAVED!', 'tagline': 'Save the animals!', 'cta': 'PLAY FREE'},
    'ko': {'hook': '홍수를 이길 수 있어?', 'fast': '빨리 맞춰!', 'rising': '물이 차오른다...',
           'panic': '안 돼 안 돼 안 돼', 'bucket': '양동이 타임!', 'great': '좋아!', 'amazing': '대박!',
           'wave': '파도가 온다!', 'saved': '살았다!', 'tagline': '동물들을 구해줘!', 'cta': '무료 플레이'},
}[LANG]
if LANG == 'ko':  # the game's own Korean display font
    art.FONT = os.path.join(ROOT, 'node_modules/@expo-google-fonts/gaegu/700Bold/Gaegu_700Bold.ttf')
FPS, LENGTH = 30, 15.0
ROWS, COLS, SIZE, GAP = 9, 7, 122, 8
PITCH = SIZE + GAP
LEFT, TOP = (W - COLS * PITCH + GAP) // 2, 430
NAMES = ['tiger', 'panda', 'flaming', 'peacock', 'zebra']
END_CARD = 12.0

rnd = random.Random(5)


def sprite(name):
    img = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
    art.box(img, (0, 0, SIZE - 1, SIZE - 1), 26, art.COLORS[name])
    img.alpha_composite(art.animal(name, SIZE - 20), (10, 10))
    return img


SPRITES = {n: sprite(n) for n in NAMES}


def matches(g):
    found = set()
    for r in range(ROWS):
        for c in range(COLS):
            for dr, dc in ((0, 1), (1, 0)):
                cells = [(r + dr * i, c + dc * i) for i in range(3)]
                if all(y < ROWS and x < COLS and g[y][x] == g[r][c] for y, x in cells):
                    found.update(cells)
    return found


def new_board():
    while True:
        g = [[rnd.choice(NAMES) for _ in range(COLS)] for _ in range(ROWS)]
        if not matches(g):
            return g


def find_move(g):
    options = []
    for r in range(ROWS - 4):  # stay above the water so the swap is visible
        for c in range(COLS):
            for r2, c2 in ((r, c + 1), (r + 1, c)):
                if c2 >= COLS:
                    continue
                g[r][c], g[r2][c2] = g[r2][c2], g[r][c]
                n = len(matches(g))
                g[r][c], g[r2][c2] = g[r2][c2], g[r][c]
                if n:
                    options.append((n, rnd.random(), (r, c), (r2, c2)))
    if not options:
        return None
    best = max(options)
    return best[2], best[3]


def build_moves(times):
    """Plays the moves ahead of time. Returns segments (start, end, kind, data)."""
    g = new_board()
    first = [row[:] for row in g]
    segments, free = [], 0.0
    for when in times:
        t = max(when, free)
        move = find_move(g)
        if not move:
            continue
        a, b = move
        segments.append((t, t + 0.22, 'swap', ([row[:] for row in g], a, b)))
        t += 0.22
        g[a[0]][a[1]], g[b[0]][b[1]] = g[b[0]][b[1]], g[a[0]][a[1]]
        chain = 1
        while True:
            gone = matches(g)
            if not gone or chain > 3:
                break
            segments.append((t, t + 0.25, 'pop', ([row[:] for row in g], gone, chain)))
            t += 0.25
            drops = {}
            for c in range(COLS):
                kept = [(r, g[r][c]) for r in range(ROWS) if (r, c) not in gone]
                missing = ROWS - len(kept)
                column = [(r - missing, rnd.choice(NAMES)) for r in range(missing)] + kept
                for r, (old, name) in enumerate(column):
                    g[r][c] = name
                    drops[(r, c)] = r - old
            segments.append((t, t + 0.25, 'fall', ([row[:] for row in g], drops)))
            t += 0.25
            chain += 1
        free = t + 0.05
    return first, segments


FIRST, SEGMENTS = build_moves([0.7, 1.8, 3.0, 3.9, 4.7, 5.5, 6.3, 7.6, 9.2, 10.9])

# (time, flooded rows)
WATER = [(0, 2.0), (3, 3.4), (4.6, 3.2), (7, 5.6), (7.6, 6.0), (8.4, 7.1), (10.3, 7.9),
         (11.2, 3.0), (15, 3.3)]


def water_rows(t):
    for (t0, v0), (t1, v1) in zip(WATER, WATER[1:]):
        if t0 <= t <= t1:
            k = (t - t0) / (t1 - t0)
            k = k * k * (3 - 2 * k)
            return v0 + (v1 - v0) * k
    return WATER[-1][1]


def draw_tile(img, name, row, col, scale=1.0):
    if scale <= 0.02 or row < -0.9:
        return
    s = SPRITES[name]
    x, y = LEFT + col * PITCH, TOP + row * PITCH
    if scale != 1.0:
        side = max(1, int(SIZE * scale))
        s = s.resize((side, side), Image.BILINEAR)
        x += (SIZE - side) / 2
        y += (SIZE - side) / 2
    img.alpha_composite(s, (int(x), max(0, int(y))))


def draw_board(frame, t):
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    seg = next((s for s in SEGMENTS if s[0] <= t < s[1]), None)
    if seg is None:
        done = [s for s in SEGMENTS if s[1] <= t]
        if not done:
            g = FIRST
        else:
            last = done[-1]
            g = last[3][0]
        for r in range(ROWS):
            for c in range(COLS):
                draw_tile(layer, g[r][c], r, c)
    else:
        start, end, kind, data = seg
        k = (t - start) / (end - start)
        g = data[0]
        for r in range(ROWS):
            for c in range(COLS):
                row, col, scale = r, c, 1.0
                if kind == 'swap':
                    a, b = data[1], data[2]
                    for here_, there in ((a, b), (b, a)):
                        if (r, c) == here_:
                            row, col = r + (there[0] - r) * k, c + (there[1] - c) * k
                            scale = 1.12
                elif kind == 'pop' and (r, c) in data[1]:
                    scale = 1 + 0.25 * k * 2 if k < 0.5 else 1.25 * (1 - k) * 2
                elif kind == 'fall':
                    row = r - data[1][(r, c)] * (1 - k * k)
                draw_tile(layer, g[r][c], row, col, scale)

    bottom = TOP + ROWS * PITCH
    art.box(frame, (LEFT - 20, TOP - 20, W - LEFT + 20, bottom + 12), 40, (27, 14, 51, 235))
    # clip falling tiles to the board
    frame.alpha_composite(layer.crop((0, TOP - 12, W, bottom + 6)), (0, TOP - 12))

    surface = bottom - water_rows(t) * PITCH
    pool = Image.new('RGBA', (W - 2 * LEFT + 40, bottom + 12), (0, 0, 0, 0))
    d = ImageDraw.Draw(pool)
    wave = [(x, surface + 12 * math.sin(x / 55 + t * 5)) for x in range(0, pool.width + 10, 10)]
    d.polygon(wave + [(pool.width, pool.height), (0, pool.height)], fill=(30, 130, 235, 165))
    d.line(wave, fill=(210, 240, 255, 240), width=9)
    for i in range(18):
        x = (i * 137) % pool.width
        span = max(1, pool.height - surface - 30)
        y = pool.height - ((t * (60 + i * 7) + i * 91) % span)
        r = 5 + i % 4 * 3
        d.ellipse((x - r, y - r, x + r, y + r), outline=(225, 245, 255, 160), width=3)
    frame.alpha_composite(pool, (LEFT - 20, 0))


def caption(img, words, color, y, size, pop=1.0):
    size = int(size * pop)
    while art.font(size).getlength(words) > W - 120:
        size -= 4
    art.text(img, (W // 2, y), words, size, color, stroke=10)


def pop_in(t, start):
    k = min(1, max(0, (t - start) / 0.18))
    return 0.6 + 0.4 * k + 0.15 * math.sin(math.pi * k)


BG = art.background('jungle', (W, H))
END_BG = art.background('meadow', (W, H))


def game_frame(t):
    img = BG.copy()
    draw_board(img, t)
    art.box(img, (40, 165, W - 40, 370), 60, (27, 14, 51, 215))
    beats = [(0, TEXT['hook'], '#FFFFFF'), (2.6, TEXT['fast'], '#FFD60A'),
             (5.3, TEXT['rising'], '#7FD0FF'), (7.6, TEXT['panic'], '#FF5C5C'),
             (10.4, TEXT['bucket'], '#5CFF8A')]
    start, words, color = [b for b in beats if b[0] <= t][-1]
    caption(img, words, color, 265, 100, pop_in(t, start) if start else 1.0)

    # combo callouts on cascades
    for s in SEGMENTS:
        if s[2] == 'pop' and s[3][2] > 1 and s[0] <= t < s[0] + 0.6:
            caption(img, [TEXT['great'], TEXT['amazing']][min(s[3][2] - 2, 1)], '#FFD60A', 760, 130, pop_in(t, s[0]))

    if 8.2 <= t < 10.3:
        art.box(img, (190, 480, 890, 640), 45, (10, 70, 170, 245), 'white', 7)
        art.text(img, (540, 555), TEXT['wave'], int(80 * pop_in(t, 8.2)))
    if 10.35 <= t < 11.4:
        k = (t - 10.35) / 1.05
        art.emoji(img, (540, int(700 + 120 * math.sin(math.pi * k))), '🪣', 220)
    if 11.2 <= t < END_CARD:
        caption(img, TEXT['saved'], '#5CFF8A', 900, 200, pop_in(t, 11.2))

    if 7.6 <= t < 10.4:
        beat = max(0, math.sin((t - 7.6) * math.pi * 2.2)) ** 3
        red = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(red)
        for i in range(12):
            a = int((60 + 130 * beat) * (1 - i / 12))
            d.rectangle((i * 9, i * 9, W - i * 9, H - i * 9), outline=(255, 30, 30, a), width=10)
        img.alpha_composite(red)
        shake = int(14 * beat)
        if shake:
            moved = BG.copy()
            moved.alpha_composite(img.crop((shake, 0, W, H)), (0, 0))
            img = moved
    return img


def end_frame(t):
    img = END_BG.copy()
    k = t - END_CARD
    art.water(img, 1330 - 40 * math.sin(k * 2), 200)
    art.box(img, (40, 330, W - 40, 800), 70, (27, 14, 51, 225))
    caption(img, 'FLOODLINGS', '#FFFFFF', 480, 220, pop_in(t, END_CARD))
    caption(img, TEXT['tagline'], '#FFD60A', 660, 96)
    for i, name in enumerate(['penguin', 'panda', 'tiger', 'lion', 'capybara']):
        bob = int(26 * math.sin(k * 6 + i * 1.3))
        x, y = [60, 250, 420, 640, 830][i], 960 + (0 if i == 2 else 60) + bob
        img.alpha_composite(art.animal(name, 240 if i == 2 else 190), (x, y))
    if k > 0.7:
        art.box(img, (200, 1370, 880, 1510), 70, '#2EC45A', 'white', 8)
        caption(img, TEXT['cta'], '#FFFFFF', 1438, 96, pop_in(t, END_CARD + 0.7))
    return img


def main():
    audio = os.path.join(ROOT, 'assets', 'audio')
    sounds = os.path.join(ROOT, 'assets', 'sounds')
    cues = []  # (file, start seconds, volume)
    for s in SEGMENTS:
        if s[2] == 'pop' and s[0] < END_CARD:
            cues.append((os.path.join(audio, 'match.mp3') if s[3][2] == 1 else os.path.join(sounds, 'combo.mp3'), s[0], 0.9))
    cues += [(os.path.join(audio, 'heartbeat.mp3'), 7.6 + i * 0.55, 1.6) for i in range(5)]
    cues += [(os.path.join(audio, 'water_alarm.mp3'), 8.2, 0.7),
             (os.path.join(audio, 'water_drain.mp3'), 10.45, 1.4),
             (os.path.join(sounds, 'clear.mp3'), 11.2, 1.0),
             (os.path.join(sounds, 'clear.mp3'), END_CARD + 0.1, 0.7)]

    cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24',
           '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
           '-i', os.path.join(audio, 'music_upbeat.mp3')]
    for f, _, _ in cues:
        cmd += ['-i', f]
    graph = [f'[1:a]atrim=0:{LENGTH},volume=0.6,afade=t=out:st={LENGTH - 1}:d=1[m]']
    for i, (_, start, vol) in enumerate(cues):
        graph.append(f'[{i + 2}:a]adelay={int(start * 1000)}:all=1,volume={vol}[s{i}]')
    mix = '[m]' + ''.join(f'[s{i}]' for i in range(len(cues)))
    graph.append(f'{mix}amix=inputs={len(cues) + 1}:duration=first:normalize=0,alimiter=limit=0.95[a]')
    cmd += ['-filter_complex', ';'.join(graph), '-map', '0:v', '-map', '[a]',
            '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p',
            '-c:a', 'aac', '-b:a', '160k', '-t', str(LENGTH), '-movflags', '+faststart', OUT]

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for i in range(int(LENGTH * FPS)):
        t = i / FPS
        frame = game_frame(t) if t < END_CARD else end_frame(t)
        proc.stdin.write(frame.convert('RGB').tobytes())
    proc.stdin.close()
    if proc.wait():
        raise SystemExit('ffmpeg failed')
    print('wrote', os.path.relpath(OUT, ROOT))


if __name__ == '__main__':
    main()
