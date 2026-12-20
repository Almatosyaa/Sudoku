// Рекорды бесконечного режима мини-игр
export function best(id: string, score?: number): number {
  const k = 'sudoku2.best.' + id;
  let b = 0;
  try { b = +(localStorage.getItem(k) || 0); } catch { /* нет хранилища */ }
  if (score !== undefined && score > b) { b = score; try { localStorage.setItem(k, String(b)); } catch { /* нет хранилища */ } }
  return b;
}
