// Мини-игра «Три в ряд»: меняй соседние камни, собирай 3+ одного цвета.
// Победа: набрать GOAL очков за TIME секунд.
import type { MiniGame } from './types';

const N = 7, KINDS = 5, GOAL = 300, TIME = 45, PTS = 10;

export const match3: MiniGame = {
  id: 'match3',
  name: 'Три в ряд',
  rules: `Меняй соседние камни местами и собирай 3 и больше одного цвета. Набери ${GOAL} очков за ${TIME} секунд.`,
  start(root, done) {
    let b: number[] = [];
    let score = 0, left = TIME, busy = false, over = false, pick = -1;
    const rnd = () => Math.floor(Math.random() * KINDS);

    // Поле без готовых совпадений на старте
    for (let i = 0; i < N * N; i++) {
      let k: number;
      do k = rnd(); while (
        (i % N >= 2 && b[i - 1] === k && b[i - 2] === k) ||
        (i >= 2 * N && b[i - N] === k && b[i - 2 * N] === k));
      b.push(k);
    }

    root.innerHTML = `<div class="mg-bar"><span>Очки <b id="m3s">0</b> / ${GOAL}</span><span id="m3t">${TIME}</span></div>
      <div class="mg-prog"><i id="m3p"></i></div><div class="m3" id="m3"></div>`;
    const el = root.querySelector('#m3') as HTMLElement;
    el.innerHTML = b.map((_, i) => `<button class="st" data-i="${i}" aria-label="Камень"></button>`).join('');
    const cells = [...el.children] as HTMLElement[];

    const draw = (gone: Set<number> = new Set()) => {
      cells.forEach((c, i) => {
        c.dataset.k = b[i] < 0 ? '' : String(b[i]);
        c.classList.toggle('pick', i === pick);
        c.classList.toggle('gone', gone.has(i));
      });
      (root.querySelector('#m3s') as HTMLElement).textContent = String(score);
      (root.querySelector('#m3p') as HTMLElement).style.width = Math.min(100, score / GOAL * 100) + '%';
    };

    const matches = (): Set<number> => {
      const m = new Set<number>();
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        const i = r * N + c, k = b[i];
        if (k < 0) continue;
        if (c <= N - 3 && b[i + 1] === k && b[i + 2] === k) { let j = c; while (j < N && b[r * N + j] === k) m.add(r * N + j++); }
        if (r <= N - 3 && b[i + N] === k && b[i + 2 * N] === k) { let j = r; while (j < N && b[j * N + c] === k) m.add(j++ * N + c); }
      }
      return m;
    };

    const hasMove = () => {
      for (let i = 0; i < N * N; i++) for (const j of [i + 1, i + N]) {
        if ((j === i + 1 && i % N === N - 1) || j >= N * N) continue;
        [b[i], b[j]] = [b[j], b[i]];
        const ok = matches().size > 0;
        [b[i], b[j]] = [b[j], b[i]];
        if (ok) return true;
      }
      return false;
    };

    const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

    async function resolve() {
      for (let m = matches(); m.size; m = matches()) {
        score += m.size * PTS;
        draw(m); await wait(220);
        m.forEach(i => (b[i] = -1));
        // Падение и досыпка сверху
        for (let c = 0; c < N; c++) {
          const col = [];
          for (let r = N - 1; r >= 0; r--) if (b[r * N + c] >= 0) col.push(b[r * N + c]);
          for (let r = N - 1, k = 0; r >= 0; r--, k++) b[r * N + c] = k < col.length ? col[k] : rnd();
        }
        draw(); await wait(160);
        if (score >= GOAL) return finish(true);
      }
      if (!hasMove()) { b = b.map(rnd); draw(); await resolve(); }
    }

    async function trySwap(i: number, j: number) {
      busy = true; pick = -1;
      [b[i], b[j]] = [b[j], b[i]]; draw(); await wait(150);
      if (!matches().size) { [b[i], b[j]] = [b[j], b[i]]; cells[i].classList.add('no'); draw(); await wait(200); cells[i].classList.remove('no'); }
      else await resolve();
      busy = false;
    }

    const adjacent = (i: number, j: number) => (Math.abs(i - j) === 1 && Math.floor(i / N) === Math.floor(j / N)) || Math.abs(i - j) === N;

    // Нажатие: выбрать камень, затем соседний. Свайп: сразу меняем.
    let sx = 0, sy = 0, si = -1;
    el.addEventListener('pointerdown', e => {
      const t = (e.target as HTMLElement).closest('.st') as HTMLElement | null;
      if (!t || busy || over) return;
      si = +t.dataset.i!; sx = e.clientX; sy = e.clientY;
    });
    el.addEventListener('pointerup', e => {
      if (si < 0 || busy || over) return;
      const dx = e.clientX - sx, dy = e.clientY - sy, i = si; si = -1;
      if (Math.max(Math.abs(dx), Math.abs(dy)) > 18) {
        const j = Math.abs(dx) > Math.abs(dy) ? i + Math.sign(dx) : i + Math.sign(dy) * N;
        if (j >= 0 && j < N * N && adjacent(i, j)) trySwap(i, j);
        return;
      }
      if (pick < 0) pick = i;
      else if (pick === i) pick = -1;
      else if (adjacent(pick, i)) { trySwap(pick, i); return; }
      else pick = i;
      draw();
    });

    const timer = setInterval(() => {
      if (over) return;
      left--; (root.querySelector('#m3t') as HTMLElement).textContent = String(left);
      if (left <= 0) finish(score >= GOAL);
    }, 1000);

    function finish(win: boolean) {
      if (over) return;
      over = true; clearInterval(timer);
      setTimeout(() => done(win), 350);
    }

    draw();
    return () => { over = true; clearInterval(timer); };
  },
};
