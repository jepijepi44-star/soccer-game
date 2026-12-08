// audio.js — synthesized WebAudio sounds for Senja Derby.
// No audio files: every sound is built from oscillators and noise.

let ctx = null;
let muted = false;

export function unlockAudio() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') void ctx.resume();
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, gain, slideTo) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(dur, gain, filterFreq) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  filter.Q.value = 0.8;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start(t);
}

export function playKick(hard) {
  tone(hard ? 150 : 110, 0.09, 'sine', hard ? 0.5 : 0.3, 55);
  noise(0.05, 0.12, 900);
}

export function playWhistle(times) {
  for (let i = 0; i < times; i++) {
    setTimeout(() => tone(2350, 0.22, 'square', 0.08), i * 280);
  }
}

export function playGoal() {
  tone(523, 0.16, 'triangle', 0.25);
  setTimeout(() => tone(659, 0.16, 'triangle', 0.25), 130);
  setTimeout(() => tone(784, 0.34, 'triangle', 0.3), 260);
  noise(1.4, 0.22, 1400);
}

export function playClick() {
  tone(660, 0.06, 'sine', 0.15);
}

export function playFullTime() {
  playWhistle(3);
  setTimeout(() => noise(1.2, 0.15, 1200), 700);
}
