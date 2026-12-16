// Логика судоку: генератор, решатель, проверка уникальности и оценка сложности.
// Без зависимостей, подходит и для веба, и для React Native / Expo.

export type Grid = number[]; // 81 клетка, 0 = пусто, 1..9 = цифра
export type Difficulty = 'medium' | 'hard' | 'master';

const ALL = 0x3fe; // биты 1..9

// Индексы строк, столбцов, блоков и «соседей» каждой клетки
export const ROW = (i: number) => Math.floor(i / 9);
export const COL = (i: number) => i % 9;
export const BOX = (i: number) => Math.floor(ROW(i) / 3) * 3 + Math.floor(COL(i) / 3);

const UNITS: number[][] = [];
for (let r = 0; r < 9; r++) UNITS.push([...Array(9)].map((_, c) => r * 9 + c));
for (let c = 0; c < 9; c++) UNITS.push([...Array(9)].map((_, r) => r * 9 + c));
for (let b = 0; b < 9; b++) {
  const r0 = Math.floor(b / 3) * 3, c0 = (b % 3) * 3;
  UNITS.push([...Array(9)].map((_, k) => (r0 + Math.floor(k / 3)) * 9 + c0 + (k % 3)));
}
export const PEERS: number[][] = [...Array(81)].map((_, i) => {
  const s = new Set<number>();
  for (let j = 0; j < 81; j++)
    if (j !== i && (ROW(j) === ROW(i) || COL(j) === COL(i) || BOX(j) === BOX(i))) s.add(j);
  return [...s];
});

const popcount = (m: number) => { let n = 0; while (m) { m &= m - 1; n++; } return n; };
const digitsOf = (m: number) => { const d: number[] = []; for (let v = 1; v <= 9; v++) if (m & (1 << v)) d.push(v); return d; };

/** Кандидаты для пустой клетки (битовая маска). */
export function candidates(grid: Grid, i: number): number {
  if (grid[i]) return 0;
  let m = ALL;
  for (const p of PEERS[i]) m &= ~(1 << grid[p]);
  return m;
}

/** Можно ли поставить цифру v в клетку i, не нарушив правил. */
export function isValidMove(grid: Grid, i: number, v: number): boolean {
  return PEERS[i].every(p => grid[p] !== v);
}

/** Конфликтующие клетки (для подсветки ошибок по правилам). */
export function conflicts(grid: Grid): Set<number> {
  const bad = new Set<number>();
  for (let i = 0; i < 81; i++)
    if (grid[i]) for (const p of PEERS[i]) if (grid[p] === grid[i]) { bad.add(i); bad.add(p); }
  return bad;
}

function shuffle<T>(a: T[], rnd: () => number): T[] {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/**
 * Перебор с выбором клетки с наименьшим числом кандидатов.
 * Возвращает количество решений (до limit) и первое найденное решение.
 */
export function solve(grid: Grid, limit = 1, rnd?: () => number): { count: number; solution: Grid | null } {
  const g = grid.slice();
  let count = 0; let solution: Grid | null = null;
  const rec = (): boolean => {
    let best = -1, bestMask = 0, bestN = 10;
    for (let i = 0; i < 81; i++) {
      if (g[i]) continue;
      const m = candidates(g, i); const n = popcount(m);
      if (n === 0) return false;
      if (n < bestN) { best = i; bestMask = m; bestN = n; if (n === 1) break; }
    }
    if (best === -1) { count++; if (!solution) solution = g.slice(); return count >= limit; }
    const ds = digitsOf(bestMask); if (rnd) shuffle(ds, rnd);
    for (const v of ds) { g[best] = v; if (rec()) return true; }
    g[best] = 0; return false;
  };
  rec();
  return { count, solution };
}

export const hasUniqueSolution = (grid: Grid) => solve(grid, 2).count === 1;

// ---------- Логическое решение для оценки сложности ----------
// Уровень техники: 1 = одиночки, 2 = пары/указывающие, 3 = нужен перебор

function logicalGrade(puzzle: Grid): number {
  const g = puzzle.slice();
  const cand: number[] = g.map((v, i) => (v ? 0 : candidates(g, i)));
  let level = 1;
  const place = (i: number, v: number) => {
    g[i] = v; cand[i] = 0;
    for (const p of PEERS[i]) cand[p] &= ~(1 << v);
  };
  for (;;) {
    if (g.every(v => v)) return level;
    let progress = false;
    // Голые одиночки
    for (let i = 0; i < 81; i++) if (!g[i] && popcount(cand[i]) === 1) { place(i, digitsOf(cand[i])[0]); progress = true; }
    if (progress) continue;
    // Скрытые одиночки
    for (const u of UNITS) for (let v = 1; v <= 9; v++) {
      const spots = u.filter(i => cand[i] & (1 << v));
      if (spots.length === 1) { place(spots[0], v); progress = true; }
    }
    if (progress) continue;
    // Техники уровня 2: голые пары и указывающие пары/тройки
    let elim = false;
    for (const u of UNITS) {
      const pairs = u.filter(i => popcount(cand[i]) === 2);
      for (let a = 0; a < pairs.length; a++) for (let b = a + 1; b < pairs.length; b++) {
        const m = cand[pairs[a]];
        if (m !== cand[pairs[b]]) continue;
        for (const i of u) if (i !== pairs[a] && i !== pairs[b] && cand[i] & m) { cand[i] &= ~m; elim = true; }
      }
    }
    for (let b = 0; b < 9; b++) {
      const box = UNITS[18 + b];
      for (let v = 1; v <= 9; v++) {
        const spots = box.filter(i => cand[i] & (1 << v));
        if (spots.length < 2) continue;
        const rows = new Set(spots.map(ROW)), cols = new Set(spots.map(COL));
        const line = rows.size === 1 ? UNITS[ROW(spots[0])] : cols.size === 1 ? UNITS[9 + COL(spots[0])] : null;
        if (line) for (const i of line) if (BOX(i) !== b && cand[i] & (1 << v)) { cand[i] &= ~(1 << v); elim = true; }
      }
    }
    if (elim) { level = 2; continue; }
    return 3;
  }
}

// ---------- Генератор ----------

/** Детерминированный ГСЧ по seed (чтобы можно было делиться «пазлом дня»). */
export function mulberry32(seed: number): () => number {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TARGET: Record<Difficulty, { clues: [number, number]; grade: number[] }> = {
  medium: { clues: [30, 34], grade: [1] },
  hard:   { clues: [26, 29], grade: [2] },
  master: { clues: [22, 26], grade: [3] },
};

export interface Puzzle { puzzle: Grid; solution: Grid; difficulty: Difficulty; clues: number }

function generateOnce(difficulty: Difficulty, rnd: () => number): Puzzle | null {
  const solution = solve(Array(81).fill(0), 1, rnd).solution!;
  const puzzle = solution.slice();
  const { clues: [minClues, maxClues], grade } = TARGET[difficulty];
  const goal = minClues + Math.floor(rnd() * (maxClues - minClues + 1));
  let clues = 81;
  // Убираем симметричными парами (центральная симметрия, как в классических журналах)
  for (const i of shuffle([...Array(41)].map((_, k) => k), rnd)) {
    if (clues <= goal) break;
    const j = 80 - i;
    const bi = puzzle[i], bj = puzzle[j];
    puzzle[i] = 0; puzzle[j] = 0;
    if (!hasUniqueSolution(puzzle)) { puzzle[i] = bi; puzzle[j] = bj; continue; }
    clues -= i === j ? 1 : 2;
  }
  if (clues > maxClues) return null;
  if (!grade.includes(logicalGrade(puzzle))) return null;
  return { puzzle, solution, difficulty, clues };
}

/** Сгенерировать судоку с единственным решением нужной сложности. */
export function generate(difficulty: Difficulty, seed = Date.now()): Puzzle {
  const rnd = mulberry32(seed);
  for (let attempt = 0; attempt < 500; attempt++) {
    const p = generateOnce(difficulty, rnd);
    if (p) return p;
  }
  throw new Error('Не удалось сгенерировать судоку');
}

/** Подсказка: клетка, которую логически проще всего заполнить, и её цифра. */
export function hint(grid: Grid, solution: Grid): { index: number; value: number } | null {
  // Сначала исправляем ошибку, если она есть
  for (let i = 0; i < 81; i++) if (grid[i] && grid[i] !== solution[i]) return { index: i, value: solution[i] };
  let best = -1, bestN = 10;
  for (let i = 0; i < 81; i++) if (!grid[i]) {
    const n = popcount(candidates(grid, i));
    if (n < bestN) { best = i; bestN = n; }
  }
  return best === -1 ? null : { index: best, value: solution[best] };
}

export const toString = (g: Grid) => g.map(v => v || '.').join('');
export const fromString = (s: string): Grid => [...s].map(c => (c >= '1' && c <= '9' ? +c : 0));
