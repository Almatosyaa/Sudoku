import { sfx } from '../audio';
// Мини-игра «Три в ряд»: меняй соседние камни, собирай 3+ одного цвета.
// Победа: набрать GOAL очков за TIME секунд.
import type { MiniGame } from './types';
import { best } from './best';

const N = 7, KINDS = 5, GOAL = 300, TIME = 45, PTS = 10;
// Бесконечный режим: старт 30 с, каждое совпадение даёт +2 с, каждая ступень цепочки ещё +1 с, максимум 60 с
const E_START = 30, E_MAX = 60;

export const match3: MiniGame = {
  id: 'match3',
  name: 'Три в ряд',
  rules: `Меняй соседние звёздочки местами и собирай 3 и больше одного цвета. Набери ${GOAL} очков за ${TIME} секунд.`,
  endlessRules: 'На старте 30 секунд, каждое совпадение добавляет время, цепочки ещё больше. Но с каждым ходом бонус всё меньше. Бей свой рекорд очков.',
  start(root, done, endless = false) {
    let b: number[] = [];
    let made = 0, score = 0, left = endless ? E_START : TIME, busy = false, over = false, pick = -1;
    const rnd = () => Math.floor(Math.random() * KINDS);

    // Поле без готовых совпадений на старте
    for (let i = 0; i < N * N; i++) {
      let k: number;
      do k = rnd(); while (
        (i % N >= 2 && b[i - 1] === k && b[i - 2] === k) ||
        (i >= 2 * N && b[i - N] === k && b[i - 2 * N] === k));
      b.push(k);
    }

    root.innerHTML = endless
      ? `<div class="mg-bar"><span>Очки <b id="m3s">0</b> · рекорд <b id="m3b">${best('match3')}</b></span><span id="m3t">${E_START}</span></div>
      <div class="mg-prog"><i id="m3p" style="width:${E_START / E_MAX * 100}%"></i></div><div class="m3" id="m3"></div>`
      : `<div class="mg-bar"><span>Очки <b id="m3s">0</b> / ${GOAL}</span><span id="m3t">${TIME}</span></div>
      <div class="mg-prog"><i id="m3p"></i></div><div class="m3" id="m3"></div>`;
    const el = root.querySelector('#m3') as HTMLElement;
    el.innerHTML = b.map((_, i) => `<button class="st" data-i="${i}" aria-label="Звёздочка"></button>`).join('');
    const cells = [...el.children] as HTMLElement[];

    const draw = () => {
      cells.forEach((c, i) => {
        c.dataset.k = b[i] < 0 ? '' : String(b[i]);
        c.classList.toggle('pick', i === pick);
      });
      (root.querySelector('#m3s') as HTMLElement).textContent = String(score);
      if (endless) (root.querySelector('#m3b') as HTMLElement).textContent = String(Math.max(best('match3'), score));
      else (root.querySelector('#m3p') as HTMLElement).style.width = Math.min(100, score / GOAL * 100) + '%';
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

    
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const step = () => cells[1].offsetLeft - cells[0].offsetLeft; // размер клетки с зазором
    const anim = (e: HTMLElement, k: Keyframe[], o: KeyframeAnimationOptions) =>
      reduce ? Promise.resolve() : e.animate(k, o).finished.catch(() => {});

    // Всплывающие очки
    const pop = (i: number, txt: string) => {
      const p = document.createElement('b'); p.className = 'm3pop'; p.textContent = txt;
      p.style.left = cells[i].offsetLeft + cells[i].offsetWidth / 2 + 'px';
      p.style.top = cells[i].offsetTop + 'px';
      el.appendChild(p); setTimeout(() => p.remove(), 800);
    };

    async function resolve() {
      for (let m = matches(), combo = 1; m.size; m = matches(), combo++) {
        const gain = m.size * PTS * combo;
        score += gain;
        // Исчезновение: вспышка и сжатие
        await Promise.all([...m].map(i => anim(cells[i], [
          // Без filter: в Safari на iPhone анимированный filter иногда «залипает», и звёздочка остаётся выцветшей
          { transform: 'scale(1)', opacity: 1 },
          { transform: 'scale(1.3)', opacity: 1, offset: 0.4 },
          { transform: 'scale(0)', opacity: 0 }], { duration: 280, easing: 'ease-in', fill: 'forwards' })));
        sfx('match', combo);
        pop([...m][Math.floor(m.size / 2)], combo > 1 ? `+${gain} ×${combo}` : `+${gain}`);
        if (endless && !over) {
          // Бонус за совпадение тает с каждым ходом: игра постепенно становится сложнее
          const add = (2 + (combo - 1)) * Math.max(0.2, Math.pow(0.97, made++));
          left = Math.min(E_MAX, left + add); showTime();
          const t = root.querySelector('#m3t') as HTMLElement;
          t.animate([{ transform: 'scale(1.5)', color: '#3e8f2a' }, { transform: 'scale(1)' }], { duration: 450, easing: 'ease-out' });
        }
        m.forEach(i => (b[i] = -1));
        // Падение: для каждой клетки запоминаем, с какой высоты она прилетела
        const drop: number[] = Array(N * N).fill(0);
        for (let c = 0; c < N; c++) {
          const col: { k: number; r: number }[] = [];
          for (let r = N - 1; r >= 0; r--) if (b[r * N + c] >= 0) col.push({ k: b[r * N + c], r });
          let fresh = 0;
          for (let r = N - 1, k = 0; r >= 0; r--, k++) {
            if (k < col.length) { b[r * N + c] = col[k].k; drop[r * N + c] = r - col[k].r; }
            else { b[r * N + c] = rnd(); fresh++; drop[r * N + c] = r + fresh; }
          }
        }
        cells.forEach(c => c.getAnimations().forEach(a => a.cancel()));
        draw();
        const s = step();
        await Promise.all(cells.map((c, i) => drop[i] ? anim(c, [
          { transform: `translateY(${-drop[i] * s}px)` },
          { transform: 'translateY(0)', offset: 0.75 },
          { transform: 'translateY(-4px)', offset: 0.88 },
          { transform: 'translateY(0)' }], { duration: 260 + drop[i] * 45, easing: 'cubic-bezier(.45,0,.75,1)' }) : null));
        draw();
        if (!endless && score >= GOAL) return finish(true);
      }
      if (!hasMove()) {
        b = b.map(rnd); draw();
        await Promise.all(cells.map(c => anim(c, [{ transform: 'scale(0) rotate(-90deg)' }, { transform: 'scale(1)' }], { duration: 350, easing: 'ease-out' })));
        await resolve();
      }
    }

    // fx, fy — откуда стартует камень i (если его уже подтянули пальцем)
    async function trySwap(i: number, j: number, fx = 0, fy = 0) {
      busy = true; pick = -1; draw();
      const dx = cells[j].offsetLeft - cells[i].offsetLeft, dy = cells[j].offsetTop - cells[i].offsetTop;
      const at = (x: number, y: number) => `translate(${x}px,${y}px)`;
      const go = (back = false) => Promise.all([
        anim(cells[i], back ? [{ transform: at(fx, fy) }, { transform: at(dx, dy) }, { transform: 'none' }] : [{ transform: at(fx, fy) }, { transform: at(dx, dy) }], { duration: back ? 320 : 140, easing: 'ease-in-out' }),
        anim(cells[j], back ? [{ transform: at(-fx, -fy) }, { transform: at(-dx, -dy) }, { transform: 'none' }] : [{ transform: at(-fx, -fy) }, { transform: at(-dx, -dy) }], { duration: back ? 320 : 140, easing: 'ease-in-out' })]);
      [b[i], b[j]] = [b[j], b[i]];
      if (!matches().size) { [b[i], b[j]] = [b[j], b[i]]; sfx('nope'); await go(true); }
      else { await go(); draw(); await resolve(); }
      busy = false;
    }

    const adjacent = (i: number, j: number) => (Math.abs(i - j) === 1 && Math.floor(i / N) === Math.floor(j / N)) || Math.abs(i - j) === N;

    // Нажатие: выбрать камень, затем соседний.
    // Перетаскивание: камень едет за пальцем, сосед навстречу; отпустил дальше трети клетки — обмен.
    let sx = 0, sy = 0, si = -1, axis: 'x' | 'y' | null = null, nj = -1, off = 0;
    const pitch = () => (axis === 'x' ? cells[1].offsetLeft - cells[0].offsetLeft : cells[N].offsetTop - cells[0].offsetTop);
    const place = (c: HTMLElement | undefined, v: number, lift = false) => {
      if (!c) return;
      c.style.transform = v || lift ? `translate(${axis === 'x' ? v : 0}px,${axis === 'y' ? v : 0}px)${lift ? ' scale(1.12)' : ''}` : '';
      c.style.zIndex = lift ? '3' : '';
    };
    el.addEventListener('pointerdown', e => {
      const t = (e.target as HTMLElement).closest('.st') as HTMLElement | null;
      if (!t || busy || over) return;
      si = +t.dataset.i!; sx = e.clientX; sy = e.clientY; axis = null; nj = -1; off = 0;
      el.setPointerCapture?.(e.pointerId);
    });
    el.addEventListener('pointermove', e => {
      if (si < 0 || busy || over) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (!axis) { if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return; axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; pick = -1; draw(); el.classList.add('drag'); }
      const P = pitch(); let d = axis === 'x' ? dx : dy;
      const j = d === 0 ? -1 : axis === 'x' ? si + Math.sign(d) : si + Math.sign(d) * N;
      const ok = j >= 0 && j < N * N && adjacent(si, j);
      if (nj !== j) { place(cells[nj], 0); nj = ok ? j : -1; }
      d = ok ? Math.max(-P, Math.min(P, d)) : d * 0.15; // у края поля только чуть пружинит
      off = d; place(cells[si], d, true); if (nj >= 0) place(cells[nj], -d);
    });
    const up = (e: PointerEvent, cancel = false) => {
      if (si < 0 || busy || over) { si = -1; return; }
      const i = si; si = -1;
      if (axis) {
        const P = pitch(), j = nj, d = off, ax = axis;
        place(cells[i], 0); place(cells[j], 0); axis = null; nj = -1;
        setTimeout(() => el.classList.remove('drag'), 200);
        if (!cancel && j >= 0 && Math.abs(d) > P * 0.35) trySwap(i, j, ax === 'x' ? d : 0, ax === 'y' ? d : 0);
        else { // вернуть на место
          const at = (v: number) => `translate(${ax === 'x' ? v : 0}px,${ax === 'y' ? v : 0}px)`;
          anim(cells[i], [{ transform: at(d) }, { transform: 'none' }], { duration: 160, easing: 'ease-out' });
          if (j >= 0) anim(cells[j], [{ transform: at(-d) }, { transform: 'none' }], { duration: 160, easing: 'ease-out' });
        }
        return;
      }
      if (cancel) return;
      if (pick < 0) pick = i;
      else if (pick === i) pick = -1;
      else if (adjacent(pick, i)) { trySwap(pick, i); return; }
      else pick = i;
      draw();
    };
    el.addEventListener('pointerup', e => up(e));
    el.addEventListener('pointercancel', e => up(e, true));

    function showTime() {
      (root.querySelector('#m3t') as HTMLElement).textContent = String(Math.ceil(left));
      if (endless) (root.querySelector('#m3p') as HTMLElement).style.width = left / E_MAX * 100 + '%';
    }
    const timer = setInterval(() => {
      if (over) return;
      left--; showTime();
      if (left <= 0) finish(!endless && score >= GOAL);
    }, 1000);

    function finish(win: boolean) {
      if (over) return;
      over = true; clearInterval(timer);
      if (endless) {
        const old = best('match3'); best('match3', score);
        setTimeout(() => done(score > old, `Очки: ${score}. ${score > old ? 'Новый рекорд!' : `Рекорд: ${old}`}`), 350);
      } else setTimeout(() => done(win), 350);
    }

    draw();
    return () => { over = true; clearInterval(timer); };
  },
};
