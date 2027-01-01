// Bütün sesler WebAudio ile üretilir; dosya yok.
import { save } from './config.js';
let ac, out, noise, loops = {}, music;
export function initAudio() {
  if (ac) { ac.resume?.(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; out = ac.createGain(); out.gain.value = save.sound ? .8 : 0; out.connect(comp); comp.connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; ac.resume?.();
}
export const mute = on => { if (out) out.gain.value = on ? .8 : 0; };
export const suspend = s => { if (ac) s ? ac.suspend() : ac.resume(); };
const env = (v, t, a, d) => { const g = ac.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); g.connect(out); return g; };
function nz(v, d, type, f, f2 = f, q = .8, t = ac.currentTime) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(); s.buffer = noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + d); s.connect(b); b.connect(env(v, t, .002, d)); s.start(t, Math.random()); s.stop(t + d + .05); }
function tone(v, d, type, f, f2 = f, t = ac.currentTime, a = .003) { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(10, f2), t + d); o.connect(env(v, t, a, d)); o.start(t); o.stop(t + d + .05); }
const S = {
  shot() { nz(.55, .16, 'lowpass', 5200, 500); tone(.5, .1, 'triangle', 190, 45); nz(.12, .35, 'bandpass', 900, 300); },
  eshot(v = 1) { nz(.3 * v, .2, 'lowpass', 2600, 300); tone(.25 * v, .1, 'triangle', 150, 50); },
  hit() { tone(.16, .05, 'square', 1500, 1100); }, kill() { tone(.16, .07, 'square', 1200, 700); tone(.16, .1, 'square', 800, 500, ac.currentTime + .06); },
  hurt() { nz(.35, .16, 'lowpass', 700, 200); tone(.3, .14, 'sine', 120, 60); },
  empty() { nz(.1, .03, 'highpass', 3000); }, reload() { nz(.14, .05, 'bandpass', 2200); nz(.18, .06, 'bandpass', 1500, 1500, 2, ac.currentTime + .55); nz(.2, .05, 'bandpass', 2600, 2600, 2, ac.currentTime + 1.15); },
  hook() { nz(.35, .12, 'bandpass', 1800, 600); tone(.14, .5, 'sawtooth', 300, 900); }, clank() { tone(.2, .25, 'triangle', 1400, 900); nz(.25, .08, 'highpass', 2500); },
  glass() { nz(.6, .5, 'highpass', 2600, 5200); for (let i = 0; i < 12; i++) tone(.07, .22, 'sine', 2200 + Math.random() * 4200, 1800 + Math.random() * 3000, ac.currentTime + Math.random() * .6); },
  boom() { nz(1, 1.6, 'lowpass', 1400, 50); tone(1, .9, 'sine', 95, 22); nz(.5, .3, 'lowpass', 6000, 400); }, beep() { tone(.16, .09, 'square', 1250); }, place() { nz(.25, .08, 'lowpass', 900); tone(.1, .1, 'square', 700); },
  cash() { nz(.16, .12, 'highpass', 3500); tone(.12, .1, 'triangle', 880); tone(.12, .22, 'triangle', 1320, 1320, ac.currentTime + .08); }, diamond() { [660, 880, 1108, 1318, 1760].forEach((f, i) => tone(.13, .5, 'triangle', f, f, ac.currentTime + i * .08)); },
  land() { nz(.5, .22, 'lowpass', 500, 90); tone(.5, .2, 'sine', 90, 35); }, step() { nz(.05, .06, 'lowpass', 700 + Math.random() * 400, 200); }, jump() { nz(.07, .12, 'bandpass', 500, 900); }, pick() { tone(.14, .1, 'triangle', 520, 780); },
  door() { nz(.9, .5, 'lowpass', 2500, 120); tone(.7, .4, 'sine', 110, 30); }, ui() { tone(.07, .05, 'triangle', 620, 760); }, win() { [392, 494, 587, 784, 988].forEach((f, i) => tone(.16, .7, 'triangle', f, f, ac.currentTime + i * .13)); }, lose() { [330, 262, 196].forEach((f, i) => tone(.2, .6, 'sawtooth', f, f * .98, ac.currentTime + i * .22)); },
  chute() { nz(.6, .5, 'bandpass', 500, 1600); }, radio() { nz(.05, .1, 'bandpass', 2000); tone(.04, .08, 'square', 900); },
};
export const sfx = (n, ...a) => { if (ac && save.sound) try { S[n](...a); } catch { } };
// Sürekli sesler: rüzgâr, alarm, pervane, siren
export function loop(n, v, p = 1) {
  if (!ac) return;
  if (!loops[n]) {
    const g = ac.createGain(); g.gain.value = 0; g.connect(out); const L = loops[n] = { g };
    if (n === 'wind' || n === 'rotor') { const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = noise; s.loop = true; f.type = n === 'wind' ? 'bandpass' : 'lowpass'; f.Q.value = .6; f.frequency.value = 600; L.f = f; s.connect(f); if (n === 'rotor') { const m = ac.createGain(), o = ac.createOscillator(), og = ac.createGain(); m.gain.value = .5; og.gain.value = .5; o.type = 'sawtooth'; o.frequency.value = 13; o.connect(og); og.connect(m.gain); o.start(); f.frequency.value = 260; f.connect(m); m.connect(g); } else f.connect(g); s.start(); }
    else { const o = ac.createOscillator(), l = ac.createOscillator(), lg = ac.createGain(), f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = n === 'alarm' ? 1600 : 1100; o.type = n === 'alarm' ? 'square' : 'sawtooth'; o.frequency.value = n === 'alarm' ? 620 : 800; l.type = n === 'alarm' ? 'square' : 'triangle'; l.frequency.value = n === 'alarm' ? 1.5 : .4; lg.gain.value = n === 'alarm' ? 130 : 300; l.connect(lg); lg.connect(o.frequency); o.connect(f); f.connect(g); o.start(); l.start(); }
  }
  const L = loops[n]; L.g.gain.setTargetAtTime(v, ac.currentTime, .08); if (L.f && n === 'wind') L.f.frequency.setTargetAtTime(380 + 900 * p, ac.currentTime, .1);
}
export const quiet = () => Object.keys(loops).forEach(n => loop(n, 0));
// Basit tempolu altyapı: mode 0 kapalı, 1 gergin, 2 çatışma
let mode = 0, step = 0, next = 0;
export function setMusic(m) { mode = m; if (!music) music = setInterval(tick, 60); }
function tick() {
  if (!ac || !mode || !save.sound || ac.state !== 'running') return; if (next < ac.currentTime) next = ac.currentTime + .05;
  while (next < ac.currentTime + .15) {
    const t = next, s = step % 16, bar = (step / 16 | 0) % 4, root = [55, 55, 65.4, 49][bar];
    if (s % 2 === 0) { const o = ac.createOscillator(), f = ac.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = root * (s % 8 === 6 ? 1.5 : 1); f.type = 'lowpass'; f.frequency.setValueAtTime(mode > 1 ? 900 : 380, t); f.frequency.exponentialRampToValueAtTime(120, t + .16); o.connect(f); f.connect(env(.15, t, .004, .17)); o.start(t); o.stop(t + .25); }
    if (mode > 1) { if (s % 4 === 0) tone(.42, .16, 'sine', 130, 40, t); if (s % 8 === 4) nz(.16, .12, 'bandpass', 1900, 1200, .8, t); if (s % 2) nz(.035, .03, 'highpass', 8000, 8000, .8, t); if ([0, 3, 6, 10, 13].includes(s) && bar % 2) tone(.045, .16, 'square', root * [4, 4.76, 6, 4.76, 7.13][s % 5], undefined, t); }
    else if (s === 0) tone(.2, .3, 'sine', 90, 38, t);
    next += 60 / (mode > 1 ? 124 : 96) / 4; step++;
  }
}
