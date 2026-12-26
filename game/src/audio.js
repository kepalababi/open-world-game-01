// Tiny WebAudio synth: no audio files, everything is a few oscillators.
// Created lazily on the first key press so browsers allow it.

let ctx = null;
let master = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.16;
    master.connect(ctx.destination);
  } catch { ctx = null; }
}

function tone(freq, dur, type = 'sine', vol = 1, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  gather() { tone(660, 0.12, 'triangle', 0.7, 990); },
  coin() { tone(1180, 0.09, 'square', 0.35); tone(1560, 0.16, 'square', 0.3, null, 0.07); },
  shrine() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, 'sine', 0.8, null, i * 0.13)); },
  quest() { tone(587, 0.18, 'triangle', 0.8); tone(880, 0.3, 'triangle', 0.8, null, 0.12); },
  swing() { tone(320, 0.1, 'sawtooth', 0.25, 120); },
  hurt() { tone(180, 0.2, 'sawtooth', 0.6, 90); },
  wolfDown() { tone(420, 0.3, 'triangle', 0.7, 140); },
  mount() { tone(392, 0.14, 'triangle', 0.7); tone(523, 0.2, 'triangle', 0.7, null, 0.1); },
  splash() { tone(300, 0.25, 'sine', 0.5, 700); },
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.7, 'triangle', 0.85, null, i * 0.16)); },
};
