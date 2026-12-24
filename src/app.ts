import { haptic } from './haptic';
import { initStats, recordGame, statsHtml } from './stats';
import { music, sfx, toggle, prefs, muteAll, setVolume } from './audio';
import { candidates, hint, ROW, COL, BOX, PEERS, Difficulty, Grid } from './sudoku';
import { GAMES, openGames } from './games';
import { currentPack, packStart, packEnd, packPuzzle, PACK_SIZE } from './packs';

type Snap = { grid: Grid; notes: number[] };
interface Game {
  key: string; pack: number; difficulty: Difficulty; index: number;
  puzzle: Grid; solution: Grid; grid: Grid; notes: number[];
  mistakes: number; hints: number; time: number; done: boolean; lost: boolean; history: Snap[];
  auto?: boolean; savedNotes?: number[]; // «Авто»: заметки считаются сами, выключение возвращает свои
}
interface Result { s: 'won' | 'lost'; t: number } // лучший результат по головоломке

const LEVELS: { id: Difficulty; name: string }[] = [
  { id: 'medium', name: 'Средний' }, { id: 'hard', name: 'Сложный' }, { id: 'master', name: 'Мастер' },
];
const MAX_MISTAKES = 3; // подсказки без лимита: каждая стоит мини-игры
const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

const $ = (s: string) => document.querySelector(s) as HTMLElement;
const store = {
  get<T>(k: string, d: T): T { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* нет хранилища */ } },
};

let game: Game | null = store.get<Game | null>('sudoku2.game', null);
const progress: Record<string, Result> = store.get('sudoku2.progress', {});
initStats(progress);
let level: Difficulty = store.get<Difficulty>('sudoku2.level', 'medium');
let viewPack = currentPack();
let sel = -1, notesMode = false;
let tick: number | undefined;
let archFrom: 'menu' | 'home' = 'menu';
let issuesTab = false; // вкладка «Выпуски» на экране уровней
let shownMistakes = '';

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const day = (d: Date) => `${d.getDate()} ${MONTHS[d.getMonth()]}`;
const levelName = (d: Difficulty) => LEVELS.find(l => l.id === d)!.name;
const keyOf = (n: number, d: Difficulty, k: number) => `${n}-${d}-${k}`;
const save = () => store.set('sudoku2.game', game);

// ---------- Экраны ----------

type Screen = 'menu' | 'home' | 'archive' | 'play' | 'stats';
function show(id: Screen) {
  for (const s of ['menu', 'home', 'archive', 'play', 'stats']) $('#' + s).hidden = s !== id;
  clearInterval(tick);
  if (id === 'play') tick = window.setInterval(() => {
    if (!game || game.done || document.hidden || !$('#mg').hidden) return;
    game.time++; $('#time').textContent = fmt(game.time);
    if (game.time % 5 === 0) save();
  }, 1000);
  document.body.dataset.lvl = id === 'play' && game ? game.difficulty : id === 'home' ? level : 'menu';
  music(id === 'play' && game ? game.difficulty : 'menu');
  if (id === 'menu') renderMenu();
  if (id === 'home') renderHome();
  if (id === 'archive') renderArchive();
  if (id === 'stats') $('#statbody').innerHTML = statsHtml(LEVELS);
  window.scrollTo(0, 0);
}

function renderMenu() {
  const cur = currentPack();
  $('#mcont').hidden = !game || game.done;
  $('#march').hidden = cur === 1;
  $('#mpack').textContent = `Набор №${cur} · новый ${day(packStart(cur + 1))}`;
}

function renderHome() {
  const cur = currentPack(), isCur = viewPack === cur;
  $('#packtitle').textContent = `Набор №${viewPack}`;
  $('#packsub').textContent = isCur
    ? `Новый набор появится ${day(packStart(cur + 1))}`
    : `${day(packStart(viewPack))} – ${day(packEnd(viewPack))}, из архива`;
  $('#toarchive').hidden = !isCur || cur === 1;
  $('#tocurrent').hidden = isCur;

  const cont = $('#continue');
  cont.hidden = !game || game.done;
  if (game && !game.done) cont.querySelector('span')!.textContent =
    `Набор №${game.pack} · ${levelName(game.difficulty)} №${game.index + 1} · ${fmt(game.time)}`;

  $('#tabs').innerHTML = LEVELS.map(l => {
    const won = [...Array(PACK_SIZE)].filter((_, k) => progress[keyOf(viewPack, l.id, k)]?.s === 'won').length;
    return `<button role="tab" aria-selected="${!issuesTab && l.id === level}" data-d="${l.id}">${l.name}<small>${won}/${PACK_SIZE}</small></button>`;
  }).join('') + `<button role="tab" aria-selected="${issuesTab}" data-d="issues">Выпуски<small>${daysLeft()}</small></button>`;
  $('#tiles').classList.toggle('issues', issuesTab);
  if (issuesTab) { $('#tiles').innerHTML = issuesHtml(); return; }
  $('#tiles').innerHTML = [...Array(PACK_SIZE)].map((_, k) => {
    const key = keyOf(viewPack, level, k), r = progress[key];
    const playing = game && !game.done && game.key === key;
    const cls = r?.s === 'won' ? 'won' : playing ? 'playing' : r?.s === 'lost' ? 'lost' : '';
    const sub = r?.s === 'won' ? fmt(r.t) : playing ? 'идёт' : r?.s === 'lost' ? 'ещё раз' : '';
    return `<button class="tile ${cls}" data-k="${k}"><b>${k + 1}</b><small>${sub}</small></button>`;
  }).join('');
}

const DAY = 864e5;
const daysTo = (n: number) => Math.max(1, Math.round((packStart(n).getTime() - new Date(new Date().toDateString()).getTime()) / DAY));
const dn = (n: number) => n % 10 === 1 && n % 100 !== 11 ? 'день' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'дня' : 'дней';
function daysLeft() { const d = daysTo(currentPack() + 1); return `${d} ${dn(d)}`; }

// Итоги одного выпуска (набора) по уровням: из прогресса, где по каждой головоломке хранится лучший результат
function packStats(n: number) {
  return LEVELS.map(l => {
    let won = 0, lost = 0, best = 0, sum = 0;
    for (let k = 0; k < PACK_SIZE; k++) {
      const r = progress[keyOf(n, l.id, k)];
      if (r?.s === 'won') { won++; sum += r.t; if (!best || r.t < best) best = r.t; } else if (r) lost++;
    }
    return { l, won, lost, best, avg: won ? Math.round(sum / won) : 0, sum };
  });
}

function issuesHtml() {
  const cur = currentPack();
  const card = (n: number) => {
    const ps = packStats(n), won = ps.reduce((a, p) => a + p.won, 0), time = ps.reduce((a, p) => a + p.sum, 0);
    const total = PACK_SIZE * LEVELS.length, isCur = n === cur;
    const hm = time >= 3600 ? `${Math.floor(time / 3600)} ч ${Math.floor(time / 60) % 60} м` : `${Math.floor(time / 60)} мин`;
    return `<div class="issue${isCur ? ' cur' : ''}${won === total ? ' full' : ''}" data-n="${n}">
      <div class="ihead"><b>Набор №${n}</b><span>${day(packStart(n))} – ${day(packEnd(n))}</span></div>
      ${isCur ? `<p class="inext">Сейчас идёт. Новый выпуск ${day(packStart(cur + 1))}, через ${daysLeft()}.</p>` : ''}
      ${ps.map(p => `<div class="ilvl" data-l="${p.l.id}"><span>${p.l.name}</span><i><em style="width:${p.won / PACK_SIZE * 100}%"></em></i><b>${p.won}/${PACK_SIZE}</b>
        <small>${p.best ? `лучшее ${fmt(p.best)} · среднее ${fmt(p.avg)}` : 'ещё ничего не решено'}${p.lost ? ` · не вышло ${p.lost}` : ''}</small></div>`).join('')}
      <div class="ifoot"><span>Решено ${won} из ${total}${won ? ` · в игре ${hm}` : ''}</span><button class="link" data-n="${n}">${isCur ? 'Играть' : 'Открыть'}</button></div>
    </div>`;
  };
  const past = [...Array(cur - 1)].map((_, i) => card(cur - 1 - i)).join('');
  return card(cur) + (past ? `<h2 class="shead">Прошедшие выпуски</h2>${past}` : '<p class="inote">Прошедшие выпуски появятся здесь после ' + day(packStart(cur + 1)) + '.</p>');
}

function renderArchive() {
  const cur = currentPack();
  const rows: string[] = [];
  for (let n = cur - 1; n >= 1; n--) {
    const won = LEVELS.reduce((a, l) => a + [...Array(PACK_SIZE)].filter((_, k) => progress[keyOf(n, l.id, k)]?.s === 'won').length, 0);
    rows.push(`<button class="lvl" data-n="${n}"><b>Набор №${n}</b><small>${day(packStart(n))} – ${day(packEnd(n))} · решено ${won}/${PACK_SIZE * LEVELS.length}</small></button>`);
  }
  $('#packs').innerHTML = rows.join('') || '<p>Пока архив пуст.</p>';
}

function openPuzzle(n: number, d: Difficulty, k: number, restart = false) {
  const key = keyOf(n, d, k);
  if (!restart && game && game.key === key && !game.done) { show('play'); render(); return; }
  const p = packPuzzle(n, d, k);
  game = { key, pack: n, difficulty: d, index: k, puzzle: p.puzzle, solution: p.solution, grid: p.puzzle.slice(),
    notes: Array(81).fill(0), mistakes: 0, hints: 0, time: 0, done: false, lost: false, history: [] };
  sel = -1; notesMode = false;
  save(); show('play'); render();
}

function record(won: boolean) {
  const g = game!, prev = progress[g.key];
  recordGame(g.difficulty, won, g.time, !g.mistakes && !g.hints);
  if (won) { if (!prev || prev.s !== 'won' || g.time < prev.t) progress[g.key] = { s: 'won', t: g.time }; }
  else if (!prev) progress[g.key] = { s: 'lost', t: g.time };
  store.set('sudoku2.progress', progress);
}

// ---------- Поле ----------

function buildBoard() {
  $('#board').innerHTML = [...Array(81)].map((_, i) =>
    `<button class="c r${ROW(i)} k${COL(i)}" data-i="${i}" aria-label="Строка ${ROW(i) + 1}, столбец ${COL(i) + 1}"></button>`).join('');
}

function render() {
  if (!game) return;
  const g = game;
  $('#lvlname').textContent = `${levelName(g.difficulty)} №${g.index + 1}`;
  $('#time').textContent = fmt(g.time);
  if (shownMistakes !== `${g.key}:${g.mistakes}`) {
    const fresh = shownMistakes.startsWith(g.key + ':');
    shownMistakes = `${g.key}:${g.mistakes}`;
    $('#mist').innerHTML = [...Array(MAX_MISTAKES)].map((_, i) => {
      const broken = i >= MAX_MISTAKES - g.mistakes, justNow = fresh && i === MAX_MISTAKES - g.mistakes;
      return `<i class="${broken ? 'x' : ''}${justNow ? ' new' : ''}"></i>`;
    }).join('');
  }
  $('#mist').setAttribute('aria-label', `Жизни: ${MAX_MISTAKES - g.mistakes} из ${MAX_MISTAKES}`);
  ($('#hint') as HTMLButtonElement).disabled = g.done;
  $('#notes').classList.toggle('on', notesMode);
  $('#notes').setAttribute('aria-pressed', String(notesMode));
  $('#auto').classList.toggle('on', !!g.auto);
  $('#auto').setAttribute('aria-pressed', String(!!g.auto));
  const selV = sel >= 0 ? g.grid[sel] : 0;
  const cells = $('#board').children;
  for (let i = 0; i < 81; i++) {
    const el = cells[i] as HTMLElement, v = g.grid[i], cl = el.classList;
    cl.toggle('given', !!g.puzzle[i]);
    cl.toggle('wrong', !!v && v !== g.solution[i]);
    cl.toggle('sel', i === sel);
    cl.toggle('area', sel >= 0 && i !== sel && (ROW(i) === ROW(sel) || COL(i) === COL(sel) || BOX(i) === BOX(sel)));
    cl.toggle('same', !!selV && v === selV && i !== sel);
    const nm = g.auto ? candidates(g.grid, i) : g.notes[i];
    if (v) el.textContent = String(v);
    else if (nm) el.innerHTML = `<i class="nt">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d =>
      `<i${selV === d ? ' class="hl"' : ''}>${nm & (1 << d) ? d : ''}</i>`).join('')}</i>`;
    else el.textContent = '';
  }
  for (let d = 1; d <= 9; d++) {
    const left = 9 - g.grid.filter((v, i) => v === d && v === g.solution[i]).length;
    const b = $(`#pad [data-n="${d}"]`) as HTMLButtonElement;
    b.querySelector('small')!.textContent = left ? String(left) : '';
    b.classList.toggle('full', !left);
  }
}

function pushHistory() {
  const g = game!;
  g.history.push({ grid: g.grid.slice(), notes: g.notes.slice() });
  if (g.history.length > 200) g.history.shift();
}

const locked = (g: Game, i: number) => !!g.puzzle[i] || (!!g.grid[i] && g.grid[i] === g.solution[i]);

function input(d: number) {
  const g = game;
  if (!g || g.done || sel < 0 || locked(g, sel)) return;
  if (notesMode) {
    if (g.grid[sel]) return;
    pushHistory();
    if (g.auto) { // правка заметки вручную: берём авто-заметки как свои и выключаем «Авто»
      for (let i = 0; i < 81; i++) g.notes[i] = g.grid[i] ? 0 : candidates(g.grid, i);
      g.auto = false; g.savedNotes = undefined;
    }
    g.notes[sel] ^= 1 << d;
    sfx('note');
  } else {
    pushHistory();
    if (g.grid[sel] === d) { g.grid[sel] = 0; sfx('click'); }
    else {
      g.grid[sel] = d; g.notes[sel] = 0;
      if (d !== g.solution[sel]) { g.mistakes++; flash(sel); sfx('mistake'); }
      else { sfx('tap'); for (const p of PEERS[sel]) g.notes[p] &= ~(1 << d); }
    }
  }
  afterMove();
}

function erase() {
  const g = game;
  if (!g || g.done || sel < 0 || locked(g, sel) || (!g.grid[sel] && !g.notes[sel])) return;
  pushHistory(); g.grid[sel] = 0; g.notes[sel] = 0; sfx('click'); afterMove();
}

function undo() { // отмена не возвращает потраченные ошибки и подсказки
  const g = game; if (!g || g.done) return;
  const s = g.history.pop(); if (!s) return;
  g.grid = s.grid; g.notes = s.notes; afterMove();
}

function askHint() {
  const g = game; if (!g || g.done) return;
  const keep = sel;
  openGames(GAMES, win => { if (win && game === g && !g.done) { sel = keep; useHint(); } });
}

function useHint() {
  const g = game; if (!g || g.done) return;
  const h = sel >= 0 && !locked(g, sel) ? { index: sel, value: g.solution[sel] } : hint(g.grid, g.solution);
  if (!h) return;
  pushHistory(); g.hints++;
  g.grid[h.index] = h.value; g.notes[h.index] = 0;
  for (const p of PEERS[h.index]) g.notes[p] &= ~(1 << h.value);
  sel = h.index; afterMove();
  anim(h.index, 'pop'); sfx('hint');
}

function autoNotes() {
  const g = game; if (!g || g.done) return;
  if (!g.auto) { g.savedNotes = g.notes.slice(); g.auto = true; }
  else {
    g.notes = (g.savedNotes || g.notes).map((m, i) => (g.grid[i] ? 0 : m));
    g.auto = false; g.savedNotes = undefined;
  }
  save(); render();
}

function anim(i: number, c: string) {
  const el = $('#board').children[i] as HTMLElement;
  el.classList.remove(c); void el.offsetWidth; el.classList.add(c);
}
const flash = (i: number) => anim(i, 'shake');

function modal(title: string, text: string, sub: string, primary: string) {
  $('#mtitle').textContent = title; $('#mtext').textContent = text; $('#msub').textContent = sub;
  $('#again').textContent = primary; $('#modal').hidden = false;
}

function afterMove() {
  const g = game!;
  if (g.grid.every((v, i) => v === g.solution[i])) {
    g.done = true; record(true); sfx('win');
    const best = progress[g.key].t;
    modal('Решено!', `${levelName(g.difficulty)} №${g.index + 1} за ${fmt(g.time)}. Ошибок: ${g.mistakes}, подсказок: ${g.hints}.`,
      best === g.time ? 'Это твой лучший результат.' : `Лучший результат: ${fmt(best)}`,
      g.index + 1 < PACK_SIZE ? 'Следующая' : 'В меню');
  } else if (g.mistakes >= MAX_MISTAKES) {
    g.done = true; g.lost = true; record(false); setTimeout(() => sfx('lose'), 450);
    modal('Три ошибки', 'Эта головоломка не засчитана. Можно начать её заново.', '', 'Начать заново');
  }
  save(); render();
}

// ---------- События ----------
{
  buildBoard();
  $('#pad').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => `<button data-n="${d}">${d}<small></small></button>`).join('');
  document.querySelectorAll<HTMLElement>('#pad button').forEach(haptic);

  const on = (s: string, f: (e: Event) => void) => $(s).addEventListener('click', f);
  const near = (e: Event, s: string) => (e.target as HTMLElement).closest(s) as HTMLElement | null;

  on('#board', e => { const c = near(e, '.c'); if (c) { sel = +c.dataset.i!; render(); } });
  on('#pad', e => { const b = near(e, 'button'); if (b) input(+b.dataset.n!); });
  on('#tabs', e => {
    const b = near(e, 'button'); if (!b) return;
    if (b.dataset.d === 'issues') { issuesTab = true; renderHome(); return; }
    issuesTab = false; level = b.dataset.d as Difficulty; store.set('sudoku2.level', level); document.body.dataset.lvl = level; renderHome();
  });
  on('#tiles', e => {
    const o = near(e, '.issue .link'); if (o) { viewPack = +o.dataset.n!; issuesTab = false; renderHome(); window.scrollTo(0, 0); return; }
    const b = near(e, '.tile'); if (b) openPuzzle(viewPack, level, +b.dataset.k!);
  });
  on('#packs', e => { const b = near(e, '.lvl'); if (b) { viewPack = +b.dataset.n!; show('home'); } });
  on('#toarchive', () => { archFrom = 'home'; show('archive'); });
  on('#mplay', () => { viewPack = currentPack(); show('home'); });
  on('#mcont', () => $('#continue').click());
  on('#march', () => { archFrom = 'menu'; show('archive'); });
  on('#tomenu', () => show('menu'));
  on('#mstat', () => show('stats'));
  on('#statback', () => show('menu'));
  on('#mgames', () => openGames(GAMES, () => {}, true));
  const ICON_ON = '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
  const ICON_OFF = '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9.5l5 5M22 9.5l-5 5"/></svg>';
  const snd = () => {
    for (const [b, r, k] of [['#smusic', '#smvol', 'music'], ['#ssfx', '#ssvol', 'sfx']] as const) {
      const v = prefs[k], el = $(b);
      el.classList.toggle('off', !v); el.innerHTML = v ? ICON_ON : ICON_OFF;
      el.setAttribute('aria-label', (k === 'music' ? 'Музыка: ' : 'Звуки: ') + (v ? 'вкл' : 'выкл'));
      ($(r) as HTMLInputElement).disabled = !v;
      ($(r) as HTMLInputElement).value = String(Math.round((k === 'music' ? prefs.musicVol : prefs.sfxVol) * 100));
    }
    const on = prefs.music || prefs.sfx;
    document.querySelectorAll<HTMLElement>('.mute').forEach(b => { b.innerHTML = on ? ICON_ON : ICON_OFF; b.setAttribute('aria-label', on ? 'Выключить звук' : 'Включить звук'); });
  };
  document.querySelectorAll<HTMLElement>('.mute').forEach(b => b.addEventListener('click', () => { muteAll(); snd(); }));
  on('#smusic', () => { toggle('music'); snd(); });
  on('#ssfx', () => { toggle('sfx'); snd(); if (prefs.sfx) sfx('tap'); });
  on('#mset', () => { snd(); $('#set').hidden = false; });
  on('#sdone', () => { $('#set').hidden = true; });
  on('#set', e => { if (e.target === $('#set')) $('#set').hidden = true; });
  $('#smvol').addEventListener('input', e => setVolume('music', +(e.target as HTMLInputElement).value / 100));
  $('#ssvol').addEventListener('input', e => setVolume('sfx', +(e.target as HTMLInputElement).value / 100));
  $('#ssvol').addEventListener('change', () => sfx('tap'));
  snd();
  on('#tocurrent', () => { viewPack = currentPack(); show('home'); });
  on('#archback', () => show(archFrom));
  on('#continue', () => { if (game) { viewPack = game.pack; level = game.difficulty; show('play'); render(); } });
  on('#back', () => { save(); show('home'); });
  on('#undo', undo);
  on('#erase', erase);
  on('#notes', () => { notesMode = !notesMode; render(); });
  on('#hint', askHint);
  on('#auto', autoNotes);
  on('#again', () => {
    $('#modal').hidden = true;
    const g = game!;
    if (g.lost) openPuzzle(g.pack, g.difficulty, g.index, true);
    else if (g.index + 1 < PACK_SIZE) openPuzzle(g.pack, g.difficulty, g.index + 1);
    else show('home');
  });
  on('#tohome', () => { $('#modal').hidden = true; show('home'); });

  document.addEventListener('keydown', e => {
    if ($('#play').hidden || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    if (k >= '1' && k <= '9') input(+k);
    else if (k === 'Backspace' || k === 'Delete' || k === '0') erase();
    else if ('nNтТ'.includes(k)) { notesMode = !notesMode; render(); }
    else if (k === 'z' || k === 'я') undo();
    else if (k.startsWith('Arrow')) {
      if (sel < 0) sel = 40;
      else if (k === 'ArrowUp') sel = (sel + 72) % 81;
      else if (k === 'ArrowDown') sel = (sel + 9) % 81;
      else if (k === 'ArrowLeft') sel = ROW(sel) * 9 + (COL(sel) + 8) % 9;
      else if (k === 'ArrowRight') sel = ROW(sel) * 9 + (COL(sel) + 1) % 9;
      render();
    } else return;
    e.preventDefault();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) save();
    else if (!$('#home').hidden) renderHome(); else if (!$('#menu').hidden) renderMenu(); // мог наступить новый набор
  });

  try {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost'))
      navigator.serviceWorker.register('sw.js').catch(() => { /* офлайн-режим недоступен */ });
  } catch { /* например, внутри песочницы */ }

  show('menu');
}
