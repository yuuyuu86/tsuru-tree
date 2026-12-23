let ctx, out, last = 0;
export const sound = { on: true };

export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    out = ctx.createDynamicsCompressor(); out.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
}
const ready = () => sound.on && ctx && ctx.state === 'running';

function ping(f, vol, dur, at = 0) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02);
}
function noise(vol, dur, freq, type = 'lowpass') {
  const t = ctx.currentTime, n = Math.ceil(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = b; f.type = type; f.frequency.value = freq; g.gain.value = vol;
  s.connect(f).connect(g).connect(out); s.start(t);
}
export function hit(kind, speed, size) {
  if (!ready()) return;
  const now = ctx.currentTime;
  if (now - last < 0.025) return;
  last = now;
  const v = Math.min(1, speed / 6) ** 1.4;
  if (kind === 'glass') {
    const f = (2500 - size * 3200) * (0.94 + Math.random() * 0.12);
    ping(f, 0.1 * v, 0.35); ping(f * 2.41, 0.05 * v, 0.2); ping(f * 3.87, 0.03 * v, 0.1);
  } else noise(0.3 * v, 0.09, 700 + Math.random() * 500);
}
export const puff = (k = 1) => { if (ready()) noise(0.4 * k, 0.16 * k, 1100); };
export const toss = () => { if (ready()) noise(0.12, 0.18, 900, 'bandpass'); };
export const hang = () => { if (ready()) { ping(1568, 0.05, 0.6); ping(2349, 0.04, 0.8, 0.07); } };
export const rustle = () => { if (ready()) noise(0.1, 0.22, 3200, 'highpass'); };
export const shutter = () => { if (ready()) { noise(0.3, 0.04, 4000, 'highpass'); setTimeout(() => noise(0.25, 0.05, 2500, 'highpass'), 90); } };
export const pop = () => { if (ready()) { noise(0.35, 0.08, 2400); [1047, 1319, 1568, 2093].forEach((f, i) => ping(f, 0.05, 0.35, 0.05 + i * 0.06)); } };
export const jingle = () => { if (ready()) [3520, 4435, 5274].forEach((f, i) => ping(f * (0.99 + Math.random() * 0.02), 0.012, 0.22, i * 0.012)); };
// 筝の音階(平調子)
export const koto = () => { if (ready()) [587, 622, 784, 880, 932, 1175].forEach((f, i) => { ping(f, 0.09, 1.1, i * 0.11); ping(f * 2, 0.03, 0.5, i * 0.11); }); };
function voice(points, dur, vol, type, cut, at = 0) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  o.type = type; f.type = 'bandpass'; f.Q.value = 1.4;
  points.forEach(([k, hz], i) => o.frequency[i ? 'linearRampToValueAtTime' : 'setValueAtTime'](hz, t + k * dur));
  f.frequency.setValueAtTime(cut * 0.7, t); f.frequency.linearRampToValueAtTime(cut * 1.5, t + dur * 0.4); f.frequency.linearRampToValueAtTime(cut * 0.6, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.2); g.gain.linearRampToValueAtTime(0.0001, t + dur);
  o.connect(f).connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02);
}
export const meow = (angry) => { if (ready()) angry ? voice([[0, 900], [0.3, 1250], [1, 700]], 0.32, 0.28, 'sawtooth', 1900) : voice([[0, 520], [0.35, 780], [1, 430]], 0.62, 0.22, 'sawtooth', 1300); };
export const hohoho = () => { if (ready()) for (let i = 0; i < 3; i++) voice([[0, 190], [1, 130]], 0.2, 0.4, 'sawtooth', 420, i * 0.25); };
