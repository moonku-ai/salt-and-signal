// audio.js — WebAudio-synthesised SFX and a slow sea-shanty arpeggio. No audio files.
let ctx = null, musicTimer = null, step = 0;
const NOTES = [220, 261.6, 329.6, 261.6, 196, 246.9, 293.7, 246.9];

export function ensureAudio() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  if (ctx && !musicTimer) {
    musicTimer = setInterval(() => {
      if (document.hidden) return;
      tone(NOTES[step++ % NOTES.length], 0.9, 'triangle', 0.035);
    }, 620);
  }
}

function tone(freq, dur, type = 'sine', vol = 0.12, slideTo = null) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  g.gain.setValueAtTime(vol, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + dur);
}

function noise(dur, vol = 0.15, freq = 900) {
  if (!ctx) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(ctx.destination); src.start();
}

export function sfx(name) {
  if (!ctx) return;
  if (name === 'move') tone(180, 0.12, 'sine', 0.05, 240);
  else if (name === 'hit') { noise(0.16, 0.22, 700); tone(120, 0.18, 'square', 0.08, 60); }
  else if (name === 'shoot') { noise(0.1, 0.18, 2400); tone(700, 0.14, 'sawtooth', 0.05, 220); }
  else if (name === 'ability') { tone(523, 0.25, 'triangle', 0.1); setTimeout(() => tone(784, 0.3, 'triangle', 0.1), 90); }
  else if (name === 'die') tone(300, 0.5, 'sawtooth', 0.09, 55);
  else if (name === 'turn') tone(440, 0.12, 'triangle', 0.06);
  else if (name === 'win') [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.12), i * 140));
  else if (name === 'lose') [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.45, 'triangle', 0.12), i * 170));
}
