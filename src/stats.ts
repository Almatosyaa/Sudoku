// Статистика: сколько решено, время по уровням, серия дней подряд.
// Хранится отдельно от прогресса (sudoku2.stats), чтобы считать каждую партию, а не только лучший результат.
import type { Difficulty } from './sudoku';
import { best } from './games/best';

interface Lvl { won: number; lost: number; time: number; best: number; clean: number }
interface Stats { lv: Record<Difficulty, Lvl>; days: string[] }

const KEY = 'sudoku2.stats';
const empty = (): Lvl => ({ won: 0, lost: 0, time: 0, best: 0, clean: 0 });
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

let st: Stats;

/** Загрузка; при первом запуске переносим то, что уже есть в прогрессе */
export function initStats(progress: Record<string, { s: 'won' | 'lost'; t: number }>) {
  try { const v = localStorage.getItem(KEY); if (v) { st = JSON.parse(v); return; } } catch { /* нет хранилища */ }
  st = { lv: { medium: empty(), hard: empty(), master: empty() }, days: [] };
  for (const [k, r] of Object.entries(progress)) {
    const d = k.split('-')[1] as Difficulty, l = st.lv[d];
    if (!l) continue;
    if (r.s === 'won') { l.won++; l.time += r.t; if (!l.best || r.t < l.best) l.best = r.t; } else l.lost++;
  }
  save();
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* нет хранилища */ } }

export function recordGame(d: Difficulty, won: boolean, time: number, clean: boolean) {
  const l = st.lv[d];
  if (won) {
    l.won++; l.time += time; if (!l.best || time < l.best) l.best = time; if (clean) l.clean++;
    const today = dayKey(new Date());
    if (!st.days.includes(today)) { st.days.push(today); st.days = st.days.slice(-400); }
  } else l.lost++;
  save();
}

function streaks() {
  const set = new Set(st.days), d = new Date();
  // Серия не рвётся, пока сегодняшний день не закончился
  if (!set.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let cur = 0;
  while (set.has(dayKey(d))) { cur++; d.setDate(d.getDate() - 1); }
  const sorted = st.days.map(s => { const [y, m, dd] = s.split('-').map(Number); return new Date(y, m - 1, dd).getTime(); }).sort((a, b) => a - b);
  let top = 0, run = 0, prev = 0;
  for (const t of sorted) { run = prev && Math.round((t - prev) / 864e5) === 1 ? run + 1 : 1; top = Math.max(top, run); prev = t; }
  return { cur, top: Math.max(top, cur) };
}

const fmt = (s: number) => s >= 3600 ? `${Math.floor(s / 3600)} ч ${Math.floor(s / 60) % 60} м` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const plural = (n: number, one: string, few: string, many: string) =>
  n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : many;
const WD = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

export function statsHtml(levels: { id: Difficulty; name: string }[]) {
  const { cur, top } = streaks(), set = new Set(st.days);
  const week = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return d; });
  const all = levels.reduce((a, l) => { const s = st.lv[l.id]; a.won += s.won; a.lost += s.lost; a.time += s.time; a.clean += s.clean; return a; }, empty());
  const rate = all.won + all.lost ? Math.round(all.won / (all.won + all.lost) * 100) + '%' : '—';
  const tile = (v: string | number, t: string) => `<div class="stile"><b>${v}</b><small>${t}</small></div>`;
  return `
  <div class="scard sstreak">
    <div class="sbig"><b>${cur}</b><span>${plural(cur, 'день', 'дня', 'дней')} подряд</span></div>
    <div class="sweek">${week.map((d, i) => `<span class="${set.has(dayKey(d)) ? 'on' : ''}${i === 6 ? ' today' : ''}"><i></i>${WD[d.getDay()]}</span>`).join('')}</div>
    <p class="ssub">${cur ? 'Реши хотя бы одну судоку завтра, чтобы не прервать серию.' : 'Реши судоку сегодня, чтобы начать серию.'} Лучшая серия: ${top} ${plural(top, 'день', 'дня', 'дней')}.</p>
  </div>
  <div class="sgrid">
    ${tile(all.won, 'решено')}${tile(rate, 'побед')}${tile(all.clean, 'без ошибок и подсказок')}${tile(all.time ? fmt(all.time) : '—', 'в игре')}
  </div>
  <h2 class="shead">По уровням</h2>
  ${levels.map(l => { const s = st.lv[l.id]; return `<div class="scard slvl" data-l="${l.id}"><b>${l.name}</b>
    <div class="sline"><span><b>${s.won}</b>решено</span><span><b>${s.best ? fmt(s.best) : '—'}</b>лучшее</span><span><b>${s.won ? fmt(Math.round(s.time / s.won)) : '—'}</b>среднее</span></div></div>`; }).join('')}
  <h2 class="shead">Рекорды мини-игр</h2>
  <div class="scard">
    <div class="sline"><span><b>${best('match3')}</b>Три в ряд</span><span><b>${best('koi')}</b>Карпы</span><span><b>${best('memory')}</b>Найди пару</span></div>
  </div>`;
}
