// Музыка и звуки. Музыка — файлы snd/*.mp3: меню и судоку — джаз-лаунж по очереди,
// у каждой мини-игры свой трек. Эффекты — файлы snd/*.mp3, «Найди пару» — синтез Web Audio.
// Звук начинается после первого касания (так требует iOS).

export type Track = 'menu' | 'medium' | 'hard' | 'master' | 'match3' | 'koi' | 'memory';
type Sfx = 'tap' | 'note' | 'mistake' | 'hint' | 'win' | 'lose' | 'nope' | 'match' | 'catch' | 'dark' | 'flip' | 'pair' | 'round' | 'click' | 'gwin' | 'glose';

const store = {
  get: (k: string) => localStorage.getItem('sudoku2.' + k) !== '0',
  set: (k: string, v: boolean) => localStorage.setItem('sudoku2.' + k, v ? '1' : '0'),
};
const vol = (k: string) => { const v = parseFloat(localStorage.getItem('sudoku2.' + k) ?? ''); return isFinite(v) ? Math.min(1, Math.max(0, v)) : 1; };
export const prefs = { music: store.get('music'), sfx: store.get('sfx'), musicVol: vol('mvol'), sfxVol: vol('svol') };
let mbus: GainNode; // общая громкость музыки (ползунок в настройках)

let ctx: AudioContext | null = null;
let bus: GainNode, revIn: GainNode, noiseBuf: AudioBuffer;
let base: Track = 'menu', over: Track | null = null;

const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

function init() {
  if (ctx) return;
  const AC = window.AudioContext || (window as any).webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3;
  comp.connect(ctx.destination);
  bus = ctx.createGain(); bus.connect(comp);
  mbus = ctx.createGain(); mbus.gain.value = prefs.musicVol; mbus.connect(bus);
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

// ---------- музыка (файлы, Open Lo-Fi, CC0) ----------
type Game = 'match3' | 'koi' | 'memory';
const isGame = (t: Track): t is Game => t === 'match3' || t === 'koi' || t === 'memory';
function want(): Track { return over || base; }
// Плейлист: треки по кругу и громкость. Меню и все уровни судоку — один общий джаз-лаунж.
type List = 'jazz' | Game;
const LISTS: Record<List, { files: string[]; vol: number }> = {
  jazz: { files: ['jazz-1', 'jazz-2', 'jazz-3', 'jazz-4'], vol: .6 },
  match3: { files: ['m3-music'], vol: .35 },   // «Кассета в подвале», потише
  koi: { files: ['koi-music'], vol: .3 },      // «Луна сквозь бамбук», 30%
  memory: { files: ['mem-music'], vol: .25 },  // «Блинчики на солнце», 25%
};
const players: Partial<Record<List, { el: HTMLAudioElement; g: GainNode; i: number }>> = {};
function player(l: List) {
  if (players[l] || !ctx) return players[l];
  const L = LISTS[l], el = new Audio(); el.preload = 'auto';
  const p = { el, g: ctx.createGain(), i: l === 'jazz' ? Math.floor(Math.random() * L.files.length) : 0 };
  el.src = `snd/${L.files[p.i]}.mp3`;
  el.addEventListener('ended', () => {
    p.i = (p.i + 1) % L.files.length; el.src = `snd/${L.files[p.i]}.mp3`; el.play().catch(() => {});
  });
  p.g.gain.value = 0;
  ctx.createMediaElementSource(el).connect(p.g).connect(mbus);
  return (players[l] = p);
}
function fade(l: List, on: boolean) {
  const p = on ? player(l) : players[l]; if (!p || !ctx) return;
  const now = ctx.currentTime;
  p.g.gain.cancelScheduledValues(now); p.g.gain.setValueAtTime(p.g.gain.value, now);
  if (on) {
    p.g.gain.linearRampToValueAtTime(LISTS[l].vol, now + 1.2);
    if (p.el.paused) p.el.play().catch(() => {});
  } else if (!p.el.paused) {
    p.g.gain.setTargetAtTime(0, now, .25);
    setTimeout(() => { if (p.g.gain.value < .05) p.el.pause(); }, 1500);
    if (l !== 'jazz') setTimeout(() => { if (p.el.paused) p.el.currentTime = 0; }, 1600); // мини-игра каждый раз с начала
  }
}
const active = (): List | null => { const w = want(); return prefs.music ? (isGame(w) ? w : 'jazz') : null; };
function sync() {
  if (!ctx || ctx.state !== 'running') return;
  const a = active();
  (Object.keys(LISTS) as List[]).forEach(l => fade(l, l === a));
}

/** Фоновая музыка экрана */
export function music(t: Track) { base = t; sync(); }
/** Мелодия мини-игры поверх экрана; null — вернуть мелодию экрана */
export function gameMusic(t: Track | null) { over = t; sync(); }

/** Громкость 0..1 из настроек (через Web Audio: на iPhone у <audio> громкость не меняется) */
export function setVolume(k: 'music' | 'sfx', v: number) {
  v = Math.min(1, Math.max(0, v));
  if (k === 'music') { prefs.musicVol = v; localStorage.setItem('sudoku2.mvol', String(v)); if (ctx && mbus) mbus.gain.setTargetAtTime(v, ctx.currentTime, .05); }
  else { prefs.sfxVol = v; localStorage.setItem('sudoku2.svol', String(v)); if (ctx && fx) fx.gain.setTargetAtTime(.9 * v, ctx.currentTime, .02); }
}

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
  loadFx();
  // play() у <audio> на iOS разрешён только прямо в обработчике касания
  const a = active(); if (a) { const p = player(a); if (p?.el.paused) p.el.play().catch(() => {}); }
  if (ctx.state !== 'running') ctx.resume().then(sync, () => {}); else sync();
}
for (const ev of ['pointerdown', 'touchend', 'click']) document.addEventListener(ev, unlock, true);
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) { ctx.suspend(); Object.values(players).forEach(p => p!.el.pause()); } else ctx.resume().then(sync, () => {});
});

// ---------- эффекты ----------
// Эффекты из файлов (записи VCSL, CC0): «Арфа» в меню и судоку, «Калимба» в «Три в ряд»,
// «Капли и колокольчики» в «Поймай карпа». «Найди пару» — синтез ниже.
const FILES: Record<string, number> = { // файл → громкость
  'harp-tap': .55, 'harp-note': .5, 'harp-mistake': .7, 'harp-hint': .6, 'harp-win': .7, 'harp-lose': .7, 'harp-click': .4,
  'm3-match1': .6, 'm3-match2': .6, 'm3-match3': .6, 'm3-match4': .6, 'm3-nope': .6, 'm3-win': .6, 'm3-lose': .6,
  'koi-catch0': 1, 'koi-catch1': 1, 'koi-catch2': 1, 'koi-catch3': 1, 'koi-catch4': 1, 'koi-dark': 1, 'koi-win': 1, 'koi-lose': 1,
};
const bufs: Record<string, AudioBuffer> = {};
let fxLoading = false;
function loadFx() {
  if (fxLoading || !ctx) return; fxLoading = true;
  const c = ctx;
  Object.keys(FILES).forEach(k => fetch(`snd/${k}.mp3`).then(r => r.arrayBuffer())
    .then(b => new Promise<AudioBuffer>((ok, no) => c.decodeAudioData(b, ok, no))).then(buf => { bufs[k] = buf; }, () => {}));
}
function fileFor(name: Sfx, n: number): string | null {
  const g = over;
  if (g === 'match3') return ({ match: `m3-match${Math.max(1, Math.min(n, 4))}`, nope: 'm3-nope', gwin: 'm3-win', glose: 'm3-lose' } as Record<string, string>)[name] || null;
  if (g === 'koi') return ({ catch: `koi-catch${n % 5}`, dark: 'koi-dark', gwin: 'koi-win', glose: 'koi-lose' } as Record<string, string>)[name] || null;
  if (g === 'memory') return null;
  return ['tap', 'note', 'mistake', 'hint', 'win', 'lose', 'click'].includes(name) ? 'harp-' + name : null;
}

let fx: GainNode | null = null;
export function sfx(name: Sfx, n = 1, timbre: 'bell' | 'koto' = 'bell') {
  if (!prefs.sfx) return;
  init(); if (!ctx || ctx.state !== 'running') return;
  if (!fx) { fx = ctx.createGain(); fx.gain.value = .9 * prefs.sfxVol; fx.connect(bus); }
  const d = fx, t = ctx.currentTime + .01;
  const f = fileFor(name, n), fb = f && bufs[f];
  if (fb) {
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = fb; g.gain.value = FILES[f!]; src.connect(g).connect(d); src.start(t); return;
  }
  if (name === 'gwin') name = 'win'; if (name === 'glose') name = 'lose';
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
