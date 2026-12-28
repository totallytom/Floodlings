// Synthesises the original background music + water sound effects for Floodlings.
// Everything is generated from math (sines, filtered noise) - no samples, no downloads,
// so it is original and royalty-free. Output: assets/audio/*.mp3 (needs ffmpeg on PATH
// to encode; falls back to leaving .wav files if ffmpeg is missing).
//
//   node scripts/generate-sounds.js
//
// The older swap/combo/clear/timeup/tick sounds in assets/sounds are untouched.
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const SR = 22050;
const OUT = path.join(__dirname, '..', 'assets', 'audio');
fs.mkdirSync(OUT, { recursive: true });

// deterministic noise so regenerated files are identical
let seed = 12345;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const noise = () => rnd() * 2 - 1;
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const buf = (sec) => new Float32Array(Math.round(sec * SR));

// Adds into b at time t (seconds). If wrap, samples past the end wrap to the start,
// which makes musical tails ring into the loop point seamlessly.
function add(b, t, sig, wrap) {
  const s0 = Math.round(t * SR);
  for (let i = 0; i < sig.length; i++) {
    let k = s0 + i;
    if (k >= b.length) { if (!wrap) break; k %= b.length; }
    b[k] += sig[i];
  }
}

// One note: soft additive tone with ADSR-ish exponential envelope.
function tone(freq, dur, { amp = 0.3, attack = 0.01, decay = 1.0, harm = [1, 0.3, 0.1], vib = 0 } = {}) {
  const n = Math.round(dur * SR);
  const o = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env = Math.min(1, t / attack) * Math.exp(-t / decay) * Math.min(1, (dur - t) / 0.05);
    const f = freq * (1 + vib * Math.sin(2 * Math.PI * 5 * t));
    let v = 0;
    for (let h = 0; h < harm.length; h++) v += harm[h] * Math.sin(2 * Math.PI * f * (h + 1) * t);
    o[i] = v * env * amp;
  }
  return o;
}

function lowpass(b, cutoff) {
  const a = Math.exp(-2 * Math.PI * cutoff / SR);
  let y = 0;
  for (let i = 0; i < b.length; i++) { y = (1 - a) * b[i] + a * y; b[i] = y; }
  return b;
}
function lowpassSweep(b, fn) { // fn(t) -> cutoff Hz
  let y = 0;
  for (let i = 0; i < b.length; i++) {
    const a = Math.exp(-2 * Math.PI * fn(i / SR) / SR);
    y = (1 - a) * b[i] + a * y; b[i] = y;
  }
  return b;
}
function highpass(b, cutoff) {
  const lp = lowpass(Float32Array.from(b), cutoff);
  for (let i = 0; i < b.length; i++) b[i] -= lp[i];
  return b;
}
function echo(b, delay, fb, mix) { // simple feedback delay, wraps for loops
  const d = Math.round(delay * SR), o = Float32Array.from(b);
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < b.length; i++) o[(i + d) % b.length] += o[i] * fb * (pass === 0 ? 1 : 0.0);
  }
  const wet = new Float32Array(b.length);
  let g = fb;
  for (let r = 1; r <= 4; r++, g *= fb) {
    for (let i = 0; i < b.length; i++) wet[(i + d * r) % b.length] += b[i] * g;
  }
  for (let i = 0; i < b.length; i++) b[i] += wet[i] * mix;
  return b;
}
function normalize(b, peak = 0.85) {
  let m = 0; for (const v of b) m = Math.max(m, Math.abs(v));
  if (m > 0) for (let i = 0; i < b.length; i++) b[i] *= peak / m;
  return b;
}
function fadeEdges(b, secIn, secOut) {
  const a = Math.round(secIn * SR), z = Math.round(secOut * SR);
  for (let i = 0; i < a && i < b.length; i++) b[i] *= i / a;
  for (let i = 0; i < z && i < b.length; i++) b[b.length - 1 - i] *= i / z;
  return b;
}

function writeWav(name, b) {
  const data = Buffer.alloc(b.length * 2);
  for (let i = 0; i < b.length; i++) {
    data.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(b[i] * 32767))), i * 2);
  }
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(data.length, 40);
  const wav = path.join(OUT, name + '.wav');
  fs.writeFileSync(wav, Buffer.concat([h, data]));
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-codec:a', 'libmp3lame', '-b:a', '56k', '-ac', '1', path.join(OUT, name + '.mp3')]);
  if (r.status === 0) { fs.unlinkSync(wav); console.log('wrote assets/audio/' + name + '.mp3'); }
  else console.log('ffmpeg missing - left assets/audio/' + name + '.wav');
}

// ---------- music ----------
// Calm (Zen + menus): slow Am-F-C-G pads with a sparse, echoing bell melody. 60 bpm, 16 bars.
function calm() {
  const bpm = 60, beat = 60 / bpm, bar = 4 * beat, bars = 16;
  const b = buf(bar * bars);
  const chords = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];
  const roots = [45, 41, 36, 43];
  const pent = [69, 72, 74, 76, 79, 81]; // A minor pentatonic-ish, plus C major friendly
  for (let k = 0; k < bars; k++) {
    const c = chords[k % 4], t0 = k * bar;
    for (const n of c) add(b, t0, tone(mtof(n), bar + 1.5, { amp: 0.11, attack: 0.9, decay: 3, harm: [1, 0.15], vib: 0.002 }), true);
    add(b, t0, tone(mtof(roots[k % 4]), bar + 0.5, { amp: 0.2, attack: 0.3, decay: 2.5, harm: [1, 0.2] }), true);
    // sparse bell notes
    for (let s = 0; s < 4; s++) {
      if (rnd() < 0.55) {
        const n = pent[Math.floor(rnd() * pent.length)];
        add(b, t0 + s * beat + (rnd() < 0.3 ? beat / 2 : 0), tone(mtof(n), 3, { amp: 0.13, attack: 0.005, decay: 0.9, harm: [1, 0.0, 0.25, 0, 0.1] }), true);
      }
    }
  }
  echo(b, beat * 0.75, 0.45, 0.5);
  lowpass(b, 5000);
  return normalize(b, 0.7);
}
// Upbeat: 112 bpm, C-G-Am-F, plucky arpeggio, bass, soft kick-ish pulse and shaker. 12 bars.
function upbeat() {
  const bpm = 112, beat = 60 / bpm, bar = 4 * beat, bars = 12;
  const b = buf(bar * bars);
  const prog = [[60, 64, 67, 72], [55, 59, 62, 67], [57, 60, 64, 69], [53, 57, 60, 65]];
  const roots = [36, 31, 33, 29];
  const melody = [[0, 76], [1.5, 79], [2, 76], [3, 74], [3.5, 72]];
  for (let k = 0; k < bars; k++) {
    const c = prog[k % 4], t0 = k * bar, r = roots[k % 4];
    for (let s = 0; s < 8; s++) { // eighth-note arpeggio
      add(b, t0 + s * beat / 2, tone(mtof(c[[0, 1, 2, 3, 2, 1, 2, 3][s]] ), 0.5, { amp: 0.16, attack: 0.004, decay: 0.16, harm: [1, 0.35, 0.12] }), true);
    }
    for (let s = 0; s < 4; s++) { // bass on beats
      add(b, t0 + s * beat, tone(mtof(r + (s === 2 ? 7 : 0)), beat * 0.9, { amp: 0.28, attack: 0.005, decay: 0.25, harm: [1, 0.2] }), true);
      // soft kick
      const kick = new Float32Array(Math.round(0.18 * SR));
      for (let i = 0; i < kick.length; i++) { const t = i / SR; kick[i] = Math.sin(2 * Math.PI * (45 + 90 * Math.exp(-t * 30)) * t) * Math.exp(-t * 18) * 0.35; }
      add(b, t0 + s * beat, kick, true);
      // shaker on offbeats
      const sh = highpass(Float32Array.from({ length: Math.round(0.05 * SR) }, (_, i) => noise() * Math.exp(-i / SR * 70) * 0.07), 5000);
      add(b, t0 + s * beat + beat / 2, sh, true);
    }
    if (k % 2 === 1) for (const [off, n] of melody) { // bell hook every other bar
      add(b, t0 + off * beat, tone(mtof(n + (k % 4 === 3 ? -2 : 0)), 1.2, { amp: 0.17, attack: 0.004, decay: 0.45, harm: [1, 0, 0.3, 0, 0.1] }), true);
    }
  }
  lowpass(b, 7000);
  return normalize(b, 0.7);
}

// ---------- water ----------
// Looping ambience: a calm, wavy wash of soft noise. Slow swells (6 s and 12 s, both
// dividing the loop length) rise and fall like gentle waves, and the brightness follows
// each swell. No bubbles or clicks. Uses its own noise source so it does not shift the
// other sounds, which share the global generator. Cross-faded for a seamless loop.
function ambience() {
  // Calm surf: soft, deep wash that swells slowly in and drifts back out, one
  // wave every 8 seconds. Mostly low rumble, with only a faint hush at the crest,
  // so it never sounds busy or hissy.
  const len = 16, tail = 2;
  let s = 987654321;
  const white = () => { s = (s * 1664525 + 1013904223) >>> 0; return (s / 4294967296) * 2 - 1; };
  const body = buf(len + tail), hush = buf(len + tail);
  let brown = 0;
  for (let i = 0; i < body.length; i++) {
    brown = brown * 0.995 + white() * 0.08; // brown noise: warm, no sharp edges
    body[i] = brown;
    hush[i] = white();
  }
  lowpass(body, 450); lowpass(body, 450);
  lowpass(hush, 1100); lowpass(hush, 1100); lowpass(hush, 1100);
  const smooth = (x) => x * x * (3 - 2 * x);
  // 0..1 over an 8 s wave: 3.5 s gentle rise, 4.5 s long, soft retreat.
  const wave = (t) => { const p = t % 8; return p < 3.5 ? smooth(p / 3.5) : 1 - smooth((p - 3.5) / 4.5); };
  const b = buf(len + tail);
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    const w = wave(t);
    b[i] = body[i] * (0.25 + 0.75 * w) + hush[i] * 0.16 * w * w;
  }
  const out = buf(len);
  for (let i = 0; i < out.length; i++) out[i] = b[i];
  const x = Math.round(tail * SR);
  for (let i = 0; i < x; i++) { const k = i / x; out[i] = out[i] * k + b[len * SR + i] * (1 - k); }
  return normalize(out, 0.4);
}
// Short rising gurgle: a stream of bubbles whose pitch climbs, over a gentle noise swell.
function rise() {
  const b = buf(1.2);
  for (let k = 0; k < 16; k++) {
    const t0 = k * 0.06 + rnd() * 0.03, f = 280 + k * 55 + rnd() * 120, d = 0.09 + rnd() * 0.05;
    const bub = new Float32Array(Math.round(d * SR));
    for (let i = 0; i < bub.length; i++) { const t = i / SR; bub[i] = Math.sin(2 * Math.PI * f * (1 + 4 * t) * t) * Math.sin(Math.PI * i / bub.length) * 0.3; }
    add(b, t0, bub, false);
  }
  const n = new Float32Array(b.length).map(() => noise());
  lowpassSweep(n, (t) => 300 + 900 * t);
  for (let i = 0; i < b.length; i++) b[i] += n[i] * 0.5 * Math.sin(Math.PI * Math.min(1, i / b.length)) ** 2;
  return fadeEdges(normalize(b, 0.7), 0.01, 0.15);
}
// Drain: whoosh (noise with a falling filter sweep) then a splash.
function drain() {
  const b = buf(1.5);
  const n = new Float32Array(b.length).map(() => noise());
  lowpassSweep(n, (t) => 3500 * Math.exp(-t * 2.2) + 250);
  for (let i = 0; i < b.length; i++) { const t = i / SR; b[i] += n[i] * Math.min(1, t / 0.05) * Math.exp(-t * 1.8) * 1.2; }
  for (let k = 0; k < 10; k++) {
    const t0 = 0.55 + rnd() * 0.5, f = 600 + rnd() * 900, d = 0.06 + rnd() * 0.05;
    const bub = new Float32Array(Math.round(d * SR));
    for (let i = 0; i < bub.length; i++) { const t = i / SR; bub[i] = Math.sin(2 * Math.PI * f * (1 + 3 * t) * t) * Math.sin(Math.PI * i / bub.length) * 0.25; }
    add(b, t0, bub, false);
  }
  return fadeEdges(normalize(b, 0.75), 0.005, 0.2);
}
// Last-chance alarm: two urgent two-tone beeps, designed to sit on top of music.
function alarm() {
  const b = buf(1.3);
  for (let k = 0; k < 4; k++) {
    add(b, k * 0.3, tone(k % 2 ? 740 : 988, 0.22, { amp: 0.5, attack: 0.005, decay: 0.5, harm: [1, 0.0, 0.3, 0, 0.12] }), false);
  }
  return fadeEdges(normalize(b, 0.7), 0.003, 0.05);
}

writeWav('music_calm', calm());
writeWav('music_upbeat', upbeat());
writeWav('water_ambience', ambience());
writeWav('water_rise', rise());
writeWav('water_drain', drain());
writeWav('water_alarm', alarm());
