// Наборы судоку: каждые 14 дней новый набор, вычисляется из даты на устройстве.
// Сервер не нужен: один и тот же номер набора всегда даёт одни и те же головоломки.
import { generate, Difficulty, Puzzle } from './sudoku';

export const PACK_SIZE = 20;
export const PERIOD_DAYS = 14;
// Понедельник, с которого начинается набор №1 (по местной дате)
const EPOCH = new Date(2026, 11, 14);
const DAY = 86400000;

const dayNumber = (d: Date) => Math.round(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / DAY);

/** Номер текущего набора, начиная с 1. */
export function currentPack(now = new Date()): number {
  return Math.max(1, Math.floor((dayNumber(now) - dayNumber(EPOCH)) / PERIOD_DAYS) + 1);
}

export function packStart(n: number): Date {
  const d = new Date(EPOCH); d.setDate(d.getDate() + (n - 1) * PERIOD_DAYS); return d;
}
export function packEnd(n: number): Date { // последний день набора
  const d = packStart(n + 1); d.setDate(d.getDate() - 1); return d;
}

const LEVEL_SALT: Record<Difficulty, number> = { medium: 1, hard: 2, master: 3 };

function hash(...xs: number[]): number {
  let h = 2166136261;
  for (const x of xs) { h ^= x; h = Math.imul(h, 16777619); h ^= h >>> 13; }
  return h >>> 0;
}

const cache = new Map<string, Puzzle>();
/** Головоломка k (0..19) уровня d из набора n. */
export function packPuzzle(n: number, d: Difficulty, k: number): Puzzle {
  const key = `${n}-${d}-${k}`;
  let p = cache.get(key);
  if (!p) { p = generate(d, hash(n, LEVEL_SALT[d], k, 0x5d0c)); cache.set(key, p); }
  return p;
}
