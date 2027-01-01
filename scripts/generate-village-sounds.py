# Makes the village's sounds: taps, villager voices and the outdoor loops. All
# synthesised here, so there's nothing to license. Needs ffmpeg on the PATH.
#   python scripts/generate-village-sounds.py
import math
import os
import random
import struct
import subprocess
import tempfile
import wave

RATE = 44100
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'sounds')


def silence(seconds):
    return [0.0] * int(RATE * seconds)


def add(buf, at, part, gain=1.0):
    start = int(RATE * at)
    for i, v in enumerate(part):
        if start + i < len(buf):
            buf[start + i] += v * gain


def tone(f0, f1, seconds, attack=0.004, decay=4.0, harmonic=0.0, vibrato=0.0):
    """A note sliding from f0 to f1 that dies away."""
    n = int(RATE * seconds)
    out, phase = [], 0.0
    for i in range(n):
        k = i / n
        f = f0 + (f1 - f0) * k + vibrato * math.sin(2 * math.pi * 24 * i / RATE)
        phase += 2 * math.pi * f / RATE
        env = min(1.0, i / (RATE * attack)) * math.exp(-decay * k) * min(1.0, (n - i) / (RATE * 0.008))
        out.append((math.sin(phase) + harmonic * math.sin(2 * phase)) * env)
    return out


def save(name, buf, peak):
    top = max(abs(v) for v in buf) or 1.0
    data = b''.join(struct.pack('<h', int(v / top * peak * 32767)) for v in buf)
    wav = os.path.join(tempfile.gettempdir(), name + '.wav')
    with wave.open(wav, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(data)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-b:a', '96k',
                    os.path.join(OUT, name + '.mp3')], check=True)
    os.remove(wav)


def breeze(seconds, level):
    """Soft wind: noise with the highs taken off, swelling slowly."""
    fade = 2.0
    n = int(RATE * (seconds + fade))
    out, a, b = [], 0.0, 0.0
    for i in range(n):
        a += 0.045 * (random.uniform(-1, 1) - a)
        b += 0.045 * (a - b)
        swell = 0.7 + 0.3 * math.sin(2 * math.pi * 3 * i / (RATE * seconds))
        out.append(b * swell * level)
    # The tail is folded over the start, so the loop has no seam.
    body = int(RATE * seconds)
    for i in range(n - body):
        k = i / (n - body)
        out[i] = out[i] * math.sqrt(k) + out[body + i] * math.sqrt(1 - k)
    return out[:body]


def main():
    random.seed(7)

    # A button: a short wooden tick.
    tap = silence(0.09)
    add(tap, 0, tone(920, 620, 0.07, decay=6, harmonic=0.25))
    save('tap', tap, 0.5)

    # A building: a warmer two-note knock.
    knock = silence(0.3)
    add(knock, 0, tone(330, 300, 0.14, decay=6, harmonic=0.4))
    add(knock, 0.07, tone(495, 480, 0.22, decay=5, harmonic=0.3), 0.8)
    save('building', knock, 0.6)

    # A villager answering a tap: three happy little voices.
    for k, notes in enumerate([[(620, 900), (880, 1180)], [(760, 640), (720, 1100)], [(900, 1150), (1150, 950), (1000, 1400)]]):
        voice = silence(0.12 * len(notes) + 0.15)
        for i, (f0, f1) in enumerate(notes):
            add(voice, 0.11 * i, tone(f0, f1, 0.13, attack=0.012, decay=2.5, harmonic=0.35, vibrato=18))
        save(f'villager_{k + 1}', voice, 0.55)

    # Outdoors by day: a breeze and a few birds.
    day = breeze(24, 1.0)
    top = max(abs(v) for v in day)
    day = [v / top * 0.22 for v in day]
    for at in [1.6, 4.9, 8.2, 12.5, 15.1, 19.3, 21.7]:
        base = random.uniform(2400, 3600)
        for i in range(random.randint(2, 5)):
            add(day, at + i * 0.13, tone(base, base * random.uniform(1.1, 1.35), 0.09, attack=0.015, decay=2), random.uniform(0.08, 0.17))
    save('ambience_day', day, 0.5)

    # By night: a quieter breeze and crickets.
    night = breeze(24, 1.0)
    top = max(abs(v) for v in night)
    night = [v / top * 0.16 for v in night]
    at = 0.4
    while at < 23.2:
        for i in range(3):
            add(night, at + i * 0.055, tone(4300, 4300, 0.035, attack=0.006, decay=1), 0.07)
        at += random.uniform(0.55, 0.9)
    save('ambience_night', night, 0.45)


if __name__ == '__main__':
    main()
