// Музыка и звуки: всё синтезируется Web Audio, файлов нет.
// Музыка зациклена, начинается после первого касания (так требует iOS).

export type Track = 'menu' | 'medium' | 'hard' | 'master' | 'match3' | 'koi' | 'memory';
type Sfx = 'tap' | 'note' | 'mistake' | 'hint' | 'win' | 'lose' | 'nope' | 'match' | 'catch' | 'dark' | 'flip' | 'pair' | 'round' | 'click';

const store = {
  get: (k: string) => localStorage.getItem('sudoku2.' + k) !== '0',
  set: (k: string, v: boolean) => localStorage.setItem('sudoku2.' + k, v ? '1' : '0'),
};
export const prefs = { music: store.get('music'), sfx: store.get('sfx') };

let ctx: AudioContext | null = null;
let bus: GainNode, revIn: GainNode, noiseBuf: AudioBuffer;
let base: Track = 'menu', over: Track | null = null;
let cur: { track: Track; gain: GainNode; timer: number } | null = null;

const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

function init() {
  if (ctx) return;
  const AC = window.AudioContext || (window as any).webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3;
  comp.connect(ctx.destination);
  bus = ctx.createGain(); bus.connect(comp);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ir = ctx.createBuffer(2, ctx.sampleRate * 2, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const b = ir.getChannelData(c); for (let i = 0; i < b.length; i++) b[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / b.length, 2.6); }
  const rev = ctx.createConvolver(); rev.buffer = ir;
  revIn = ctx.createGain(); revIn.gain.value = .35; revIn.connect(rev).connect(bus);
}

// ---------- инструменты (dst — куда подключать: музыка или эффекты) ----------
function out(dst: AudioNode, g: AudioNode, wet = .3) {
  g.connect(dst); const s = ctx!.createGain(); s.gain.value = wet; g.connect(s).connect(revIn);
}
function env(g: GainNode, t: number, a: number, peak: number, dec: number) {
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
}
function osc(type: OscillatorType, f: number, t: number, end: number) {
  const o = ctx!.createOscillator(); o.type = type; o.frequency.value = f; o.start(t); o.stop(end); return o;
}
function rhodes(dst: AudioNode, m: number, t: number, dur = 1.6, v = .18) {
  const c = ctx!, g = c.createGain(); env(g, t, .01, v, dur);
  const o1 = osc('sine', hz(m), t, t + dur + .1), o2 = osc('triangle', hz(m) * 2.001, t, t + dur + .1);
  const g2 = c.createGain(); g2.gain.setValueAtTime(.35, t); g2.gain.exponentialRampToValueAtTime(.01, t + .4);
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
  o1.connect(g); o2.connect(g2).connect(g); g.connect(lp); out(dst, lp, .25);
}
function koto(dst: AudioNode, m: number, t: number, v = .22) {
  const c = ctx!, o = osc('sawtooth', hz(m), t, t + 2);
  o.frequency.setValueAtTime(hz(m) * 1.012, t); o.frequency.exponentialRampToValueAtTime(hz(m), t + .08);
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 4;
  lp.frequency.setValueAtTime(hz(m) * 9, t); lp.frequency.exponentialRampToValueAtTime(hz(m) * 1.4, t + .6);
  const g = c.createGain(); env(g, t, .004, v, 1.8);
  o.connect(lp).connect(g); out(dst, g, .4);
}
function flute(dst: AudioNode, m: number, t: number, dur: number, v = .09) {
  const c = ctx!, o = osc('sine', hz(m), t, t + dur + .05);
  const vib = osc('sine', 5, t, t + dur + .05), vg = c.createGain();
  vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(hz(m) * .012, t + dur * .6); vib.connect(vg).connect(o.frequency);
  o.frequency.setValueAtTime(hz(m - 1), t); o.frequency.linearRampToValueAtTime(hz(m), t + .18);
  const g = c.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .25);
  g.gain.setValueAtTime(v, t + dur - .3); g.gain.linearRampToValueAtTime(.0001, t + dur);
  const n = c.createBufferSource(); n.buffer = noiseBuf; n.start(t); n.stop(t + dur);
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = hz(m) * 2; bp.Q.value = 2;
  const ng = c.createGain(); ng.gain.value = .25;
  o.connect(g); n.connect(bp).connect(ng).connect(g); out(dst, g, .55);
}
function bell(dst: AudioNode, m: number, t: number, v = .14, dec = 1.4) {
  [[1, 1], [2.76, .35], [5.4, .12], [8.9, .05]].forEach(([r, a], i) => {
    const o = osc('sine', hz(m) * r, t, t + dec + .1), g = ctx!.createGain();
    env(g, t, .002, v * a, dec / (1 + i * .9)); o.connect(g); out(dst, g, .35);
  });
}
function drone(dst: AudioNode, m: number, t: number, dur: number, v = .05) {
  const c = ctx!, o = osc('triangle', hz(m), t, t + dur);
  const g = c.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + 1);
  g.gain.setValueAtTime(v, t + dur - 1); g.gain.linearRampToValueAtTime(.0001, t + dur);
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500;
  o.connect(lp).connect(g); out(dst, g, .5);
}
function kick(dst: AudioNode, t: number, v = .4) {
  const o = osc('sine', 120, t, t + .4); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(42, t + .12);
  const g = ctx!.createGain(); env(g, t, .003, v, .3); o.connect(g).connect(dst);
}
function noise(dst: AudioNode, t: number, f: number, type: BiquadFilterType, dur: number, v: number, wet = 0) {
  const c = ctx!, n = c.createBufferSource(); n.buffer = noiseBuf;
  const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f;
  const g = c.createGain(); env(g, t, .002, v, dur);
  n.connect(fl).connect(g); wet ? out(dst, g, wet) : g.connect(dst);
  n.start(t, Math.random()); n.stop(t + dur + .05);
}

// ---------- мелодии ----------
type Song = { bpm: number; steps: number; play: (d: AudioNode, s: number, t: number, st: number) => void };

// Лоу-фай для судоку: свой ряд аккордов на каждый уровень
function lofi(bpm: number, ch: number[][], mel: (number | undefined)[]): Song {
  return { bpm, steps: 64, play(d, s, t, st) {
    const bar = s >> 4, b = s % 16, T = t + (b % 2 ? st * .18 : 0);
    if (b === 0) ch[bar].forEach((m, i) => rhodes(d, m, T + i * .012, 2.8, .09));
    if (b === 10) ch[bar].slice(1).forEach(m => rhodes(d, m + 12, T, .6, .045));
    if (b === 0 || b === 7 || b === 10) kick(d, T, .32);
    if (b === 4 || b === 12) noise(d, T, 1800, 'bandpass', .18, .13, .2);
    if (b % 2 === 0) noise(d, T, 8000, 'highpass', .04, b % 4 ? .03 : .055);
    if (bar % 2 === 1 && mel[b]) rhodes(d, mel[b]! + (bar === 3 ? -2 : 0), T, .7, .06);
    if (b === 0) for (let i = 0; i < 10; i++) noise(d, T + Math.random() * st * 16, 4000, 'highpass', .01, .02 + Math.random() * .04);
  } };
}
const _ = undefined;
const SONGS: Record<Track, Song> = {
  // Меню: музыкальная шкатулка, вальс
  menu: { bpm: 96, steps: 72, play(d, s, t) {
    const bar = Math.floor(s / 12), b = s % 12;
    const bass = [48, 45, 41, 43, 48, 43], ch = [[64, 67], [64, 69], [65, 69], [62, 67], [64, 67], [62, 65]];
    if (b === 0) bell(d, bass[bar] + 12, t, .11, 1.8);
    if (b === 4 || b === 8) ch[bar].forEach(m => bell(d, m + 12, t, .045, .9));
    const mel = [[79, _, _, _, 76, _, 77, _, 79, _, _, _], [81, _, _, _, 79, _, _, _, 76, _, _, _], [77, _, _, _, 76, _, 74, _, 72, _, 74, _],
      [71, _, _, _, _, _, 74, _, 79, _, _, _], [79, _, 84, _, 83, _, 81, _, 79, _, 76, _], [77, _, _, _, 74, _, 71, _, _, _, _, _]];
    const m = mel[bar][b]; if (m) bell(d, m, t, .12, 1.6);
  } },
  medium: lofi(74, [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]], [72, _, 69, _, 67, _, _, 64, _, 65, _, _, 64, _, 62, _]),
  hard: lofi(70, [[50, 53, 57, 60], [46, 50, 53, 57], [43, 46, 50, 53], [45, 49, 52, 55]], [69, _, _, 65, _, 67, _, _, 62, _, 64, _, _, 65, _, _]),
  master: lofi(66, [[45, 48, 52, 55], [41, 45, 48, 52], [38, 41, 45, 48], [40, 44, 47, 50]], [76, _, _, _, 72, _, 71, _, _, 69, _, _, 68, _, _, _]),
  // «Три в ряд»: бодрые колокольчики
  match3: { bpm: 112, steps: 64, play(d, s, t, st) {
    const bar = s >> 4, b = s % 16, T = t + (b % 2 ? st * .12 : 0);
    const root = [48, 53, 45, 50][bar];
    if (b === 0 || b === 8) bell(d, root, T, .1, .9);
    if (b === 0 || b === 6 || b === 8 || b === 14) kick(d, T, .28);
    if (b === 4 || b === 12) noise(d, T, 2200, 'bandpass', .12, .1, .15);
    if (b % 2 === 0) noise(d, T, 9000, 'highpass', .03, .03);
    const arp = [0, 7, 12, 16, 12, 7, 4, 7];
    if (b % 2 === 0) bell(d, root + 24 + arp[(b >> 1) % 8], T, .05, .5);
    const mel = [[84, _, _, 83, _, 79, _, _, 81, _, 79, _, 76, _, _, _], [77, _, 79, _, 81, _, _, 84, _, _, 81, _, 79, _, _, _],
      [76, _, _, 77, _, 79, _, _, 84, _, 83, _, 81, _, _, _], [79, _, 77, _, 76, _, 74, _, 72, _, _, _, _, _, _, _]][bar];
    if (mel[b]) bell(d, mel[b]!, T, .09, .8);
  } },
  // «Поймай карпа»: кото, флейта, лад мияко-буси
  koi: { bpm: 66, steps: 64, play(d, s, t, st) {
    const sc = [50, 51, 55, 57, 58, 62, 63, 67, 69, 70, 74];
    const bar = s >> 4, b = s % 16;
    if (s === 0 || s === 32) { drone(d, 38, t, st * 32, .06); drone(d, 45, t, st * 32, .035); }
    const k = [[5, _, _, 7, _, 8, _, _, 7, _, 6, _, 5, _, _, _], [4, _, _, _, 5, _, 3, _, 2, _, _, _, 3, _, _, _],
      [5, _, 7, _, 9, _, _, 8, _, 7, _, _, 6, _, 5, _], [3, _, _, 2, _, _, 1, _, _, _, 0, _, _, _, _, _]];
    const n = k[bar][b]; if (n !== undefined) koto(d, sc[n], t, b % 4 ? .15 : .2);
    if (b === 0 && bar % 2 === 0) koto(d, sc[0] - 12, t, .18);
    const fl: Record<number, [number, number]> = { 32: [74, 6], 40: [70, 3], 44: [69, 4], 52: [67, 4], 56: [69, 6] };
    if (fl[s]) flute(d, fl[s][0], t, st * fl[s][1], .08);
    if (b === 0 && bar % 2 === 0) noise(d, t, 400, 'lowpass', .25, .1, .4);
  } },
  // «Найди пару»: тихая шкатулка на 4/4
  memory: { bpm: 84, steps: 64, play(d, s, t) {
    const bar = s >> 4, b = s % 16;
    const ch = [[48, 55, 64], [45, 52, 60], [41, 48, 57], [43, 50, 59]][bar];
    if (b === 0) bell(d, ch[0] + 12, t, .1, 2);
    if (b % 4 === 2) bell(d, ch[1 + ((b >> 2) % 2)] + 12, t, .04, .8);
    const mel = [[76, _, _, _, 79, _, _, _, 77, _, 76, _, 74, _, _, _], [72, _, _, _, 76, _, _, _, 74, _, _, _, _, _, _, _],
      [72, _, _, _, 77, _, _, _, 76, _, 74, _, 72, _, _, _], [71, _, _, _, 74, _, _, _, 79, _, _, _, _, _, _, _]][bar];
    if (mel[b]) bell(d, mel[b]! + 12, t, .1, 1.5);
  } },
};

// ---------- проигрывание ----------
const VOL = .5;
function want(): Track { return over || base; }
function sync() {
  if (!ctx || ctx.state !== 'running') return;
  const tr = prefs.music ? want() : null;
  if (cur && cur.track === tr) return;
  if (cur) { // плавно гасим старую мелодию
    const old = cur; clearInterval(old.timer);
    old.gain.gain.cancelScheduledValues(ctx.currentTime);
    old.gain.gain.setTargetAtTime(0, ctx.currentTime, .25);
    setTimeout(() => old.gain.disconnect(), 2500);
    cur = null;
  }
  if (!tr) return;
  const c = ctx, g = c.createGain(); g.connect(bus);
  g.gain.setValueAtTime(0, c.currentTime); g.gain.linearRampToValueAtTime(VOL, c.currentTime + 1.2);
  const S = SONGS[tr], st = 60 / S.bpm / 4;
  let step = 0, next = c.currentTime + .1;
  const tick = () => { while (next < c.currentTime + .3) { S.play(g, step, next, st); next += st; step = (step + 1) % S.steps; } };
  tick();
  cur = { track: tr, gain: g, timer: window.setInterval(tick, 80) };
}

/** Фоновая музыка экрана */
export function music(t: Track) { base = t; sync(); }
/** Мелодия мини-игры поверх экрана; null — вернуть мелодию экрана */
export function gameMusic(t: Track | null) { over = t; sync(); }

export function toggle(k: 'music' | 'sfx') {
  prefs[k] = !prefs[k]; store.set(k, prefs[k]); unlock(); sync(); return prefs[k];
}

// Общий мьют: если хоть что-то звучит, выключаем всё; иначе включаем всё
export function muteAll() {
  const on = !(prefs.music || prefs.sfx);
  prefs.music = prefs.sfx = on; store.set('music', on); store.set('sfx', on);
  unlock(); sync(); return on;
}

function unlock() {
  init(); if (!ctx) return;
  if (ctx.state !== 'running') ctx.resume().then(sync, () => {}); else sync();
}
for (const ev of ['pointerdown', 'touchend', 'click']) document.addEventListener(ev, unlock, true);
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) ctx.suspend(); else ctx.resume().then(sync, () => {});
});

// ---------- эффекты ----------
let fx: GainNode | null = null;
export function sfx(name: Sfx, n = 1, timbre: 'bell' | 'koto' = 'bell') {
  if (!prefs.sfx) return;
  init(); if (!ctx || ctx.state !== 'running') return;
  if (!fx) { fx = ctx.createGain(); fx.gain.value = .9; fx.connect(bus); }
  const d = fx, t = ctx.currentTime + .01;
  const tone = (m: number, at: number, v = 1, dec = 1) => timbre === 'koto' ? koto(d, m, at, .2 * v) : bell(d, m, at, .14 * v, dec);
  switch (name) {
    case 'click': noise(d, t, 3000, 'bandpass', .03, .08); break;
    case 'tap': tone(79, t, .55, .5); break;
    case 'note': tone(91, t, .3, .3); break;
    case 'nope': tone(62, t, .5, .4); tone(61, t + .08, .5, .4); break;
    case 'mistake': // потеря жизни: нисходящий мотив и глухой удар
      [67, 63, 58].forEach((m, i) => tone(m, t + i * .12, .9, .8));
      noise(d, t, 300, 'lowpass', .2, .25); break;
    case 'dark': [64, 58].forEach((m, i) => koto(d, m, t + i * .1, .2)); noise(d, t, 300, 'lowpass', .2, .25); break;
    case 'hint': [72, 76, 79, 84].forEach((m, i) => bell(d, m + 7, t + i * .06, .08, .9)); break;
    case 'match': { // n — номер комбо: чем длиннее цепочка, тем выше и богаче
      const b = 72 + Math.min(n - 1, 5) * 2;
      [0, 4, 7, 12].slice(0, Math.min(4, n + 1)).forEach((x, i) => tone(b + x, t + i * .06, .75, .6));
      if (n > 1) noise(d, t, 6000, 'highpass', .25, .04, .5);
      break;
    }
    case 'catch': {
      const o = osc('sine', 300, t, t + .2); o.frequency.setValueAtTime(300, t); o.frequency.exponentialRampToValueAtTime(900, t + .09);
      const g = ctx.createGain(); env(g, t, .005, .22, .12); o.connect(g); out(d, g, .3);
      koto(d, 74 + (n % 5) * 2, t + .04, .14); break;
    }
    case 'flip': noise(d, t, 2500, 'bandpass', .06, .16); break;
    case 'pair': tone(76, t, .7, .6); tone(83, t + .08, .7, .8); break;
    case 'round': [72, 76, 79, 84, 88].forEach((m, i) => bell(d, m, t + i * .05, .07, .7)); break;
    case 'win':
      [72, 76, 79, 84, 88].forEach((m, i) => tone(m, t + i * .11, .9, 1.4));
      [60, 64, 67].forEach(m => tone(m, t + .55, .7, 2)); break;
    case 'lose': [64, 62, 59, 57, 55].forEach((m, i) => tone(m, t + i * .18, .8, 1)); break;
  }
}
